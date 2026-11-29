using System.Security.Claims;
using Backend.Modules.Identity.Authorization;
using Backend.Modules.Identity.Constants;
using Backend.Modules.Identity.Enums;
using Backend.Modules.ImpactAnalysis.DTOs;
using Backend.Modules.ImpactAnalysis.Interfaces;
using Backend.Modules.Incidents.DTOs;
using Backend.Modules.Incidents.Enums;
using Backend.Modules.Incidents.Interfaces;
using Backend.Modules.Incidents.Models;
using Backend.Modules.Systems.Enums;
using Backend.Modules.Systems.Interfaces;
using Backend.Modules.Tenants.Interfaces;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace Backend.Modules.Incidents.Services
{
    public class IncidentService : IIncidentService
    {
        private readonly IIncidentRepository _incidentRepository;
        private readonly ILogisticsSystemRepository _systemRepository;
        private readonly IImpactAnalysisService _impactAnalysisService;
        private readonly ITenantContext _tenantContext;
        private readonly IHttpContextAccessor? _httpContextAccessor;

        public IncidentService(
            IIncidentRepository incidentRepository,
            ILogisticsSystemRepository systemRepository,
            IImpactAnalysisService impactAnalysisService,
            ITenantContext tenantContext,
            IHttpContextAccessor? httpContextAccessor = null)
        {
            _incidentRepository = incidentRepository;
            _systemRepository = systemRepository;
            _impactAnalysisService = impactAnalysisService;
            _tenantContext = tenantContext;
            _httpContextAccessor = httpContextAccessor;
        }

        public async Task<IEnumerable<IncidentResponseDTO>> GetAllAsync(
            IncidentStatus? status = null,
            IncidentSeverity? severity = null,
            IncidentType? type = null,
            Guid? failedSystemId = null,
            CancellationToken cancellationToken = default)
        {
            if (!_tenantContext.HasTenant || !_tenantContext.TenantId.HasValue)
            {
                return Enumerable.Empty<IncidentResponseDTO>();
            }

            var currentTenantId = _tenantContext.TenantId.Value;
            var incidents = await _incidentRepository.GetAllAsync(status, severity, type, failedSystemId, cancellationToken);
            return incidents
                .Where(i => i.TenantId == currentTenantId)
                .Select(MapToResponse);
        }

        public async Task<IncidentResponseDTO?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
        {
            if (!_tenantContext.HasTenant || !_tenantContext.TenantId.HasValue)
            {
                return null;
            }

            var incident = await _incidentRepository.GetByIdAsync(id, cancellationToken);
            if (incident == null || incident.TenantId != _tenantContext.TenantId.Value)
            {
                return null;
            }

            return MapToResponse(incident);
        }

        public async Task<IncidentOperationResult> CreateAsync(
            CreateIncidentDTO dto,
            CancellationToken cancellationToken = default)
        {
            if (!_tenantContext.HasTenant || !_tenantContext.TenantId.HasValue)
            {
                return IncidentOperationResult.Fail("An authenticated tenant context is required to create an incident.");
            }

            var currentTenantId = _tenantContext.TenantId.Value;

            if (string.IsNullOrWhiteSpace(dto.Title))
            {
                return IncidentOperationResult.Fail("Incident title is required.");
            }

            var trimmedTitle = dto.Title.Trim();
            if (trimmedTitle.Length > 200)
            {
                return IncidentOperationResult.Fail("Incident title cannot exceed 200 characters.");
            }

            if (!Enum.IsDefined(typeof(IncidentType), dto.IncidentType))
            {
                return IncidentOperationResult.Fail("Invalid IncidentType value.");
            }

            if (!Enum.IsDefined(typeof(IncidentSeverity), dto.Severity))
            {
                return IncidentOperationResult.Fail("Invalid Severity value.");
            }

            // Verify failed system exists and belongs to the authenticated tenant
            var system = await _systemRepository.GetByIdAsync(dto.FailedSystemId, cancellationToken);
            if (system == null || system.TenantId != currentTenantId)
            {
                return IncidentOperationResult.Fail($"Logistics system with ID '{dto.FailedSystemId}' was not found.", notFound: true);
            }

            // Inactive systems cannot have new incidents created
            if (system.LifecycleStatus != SystemLifecycleStatus.Active)
            {
                return IncidentOperationResult.Fail($"Cannot report incident for inactive system '{system.Name}'.");
            }

            var incident = new Incident
            {
                Id = Guid.NewGuid(),
                TenantId = currentTenantId,
                FailedSystemId = system.Id,
                FailedSystem = system,
                Title = trimmedTitle,
                Description = dto.Description?.Trim(),
                IncidentType = dto.IncidentType,
                Severity = dto.Severity,
                Status = IncidentStatus.Open,
                DetectedAt = dto.DetectedAt ?? DateTime.UtcNow,
                CreatedAt = DateTime.UtcNow,
                ConcurrencyVersion = 1
            };

            var (actorUserId, _, _) = ResolveActorContext();

            var auditLog = new IncidentAuditLog
            {
                TenantId = currentTenantId,
                IncidentId = incident.Id,
                ActorUserId = actorUserId,
                ActionType = "CREATED",
                NewStatus = incident.Status.ToString(),
                NewSeverity = incident.Severity.ToString(),
                Notes = "Incident reported",
                TimestampUtc = DateTime.UtcNow
            };

            var created = await _incidentRepository.AddAsync(incident, auditLog, cancellationToken);
            return IncidentOperationResult.Ok(MapToResponse(created));
        }

        public async Task<IncidentOperationResult> UpdateAsync(
            Guid id,
            UpdateIncidentDTO dto,
            CancellationToken cancellationToken = default)
        {
            if (!_tenantContext.HasTenant || !_tenantContext.TenantId.HasValue)
            {
                return IncidentOperationResult.Fail("An authenticated tenant context is required to update an incident.", notFound: true);
            }

            var currentTenantId = _tenantContext.TenantId.Value;
            var incident = await _incidentRepository.GetByIdAsync(id, cancellationToken);
            if (incident == null || incident.TenantId != currentTenantId)
            {
                return IncidentOperationResult.Fail($"Incident with ID '{id}' was not found.", notFound: true);
            }

            if (incident.Status == IncidentStatus.Closed)
            {
                return IncidentOperationResult.Fail("Cannot modify an incident that is already Closed.");
            }

            // Concurrency check against client expected version
            if (dto.ExpectedVersion.HasValue && incident.ConcurrencyVersion != dto.ExpectedVersion.Value)
            {
                return IncidentOperationResult.Fail(
                    $"Incident concurrency conflict. Current version is '{incident.ConcurrencyVersion}', but expected version was '{dto.ExpectedVersion.Value}'.",
                    conflict: true);
            }

            if (string.IsNullOrWhiteSpace(dto.Title))
            {
                return IncidentOperationResult.Fail("Incident title is required.");
            }

            var trimmedTitle = dto.Title.Trim();
            if (trimmedTitle.Length > 200)
            {
                return IncidentOperationResult.Fail("Incident title cannot exceed 200 characters.");
            }

            if (!Enum.IsDefined(typeof(IncidentType), dto.IncidentType))
            {
                return IncidentOperationResult.Fail("Invalid IncidentType value.");
            }

            if (!Enum.IsDefined(typeof(IncidentSeverity), dto.Severity))
            {
                return IncidentOperationResult.Fail("Invalid Severity value.");
            }

            var oldSeverity = incident.Severity;

            incident.Title = trimmedTitle;
            incident.Description = dto.Description?.Trim();
            incident.IncidentType = dto.IncidentType;
            incident.Severity = dto.Severity;
            incident.UpdatedAt = DateTime.UtcNow;
            incident.ConcurrencyVersion++;

            var (actorUserId, _, _) = ResolveActorContext();

            var auditLog = new IncidentAuditLog
            {
                TenantId = currentTenantId,
                IncidentId = incident.Id,
                ActorUserId = actorUserId,
                ActionType = "METADATA_UPDATED",
                OldSeverity = oldSeverity.ToString(),
                NewSeverity = incident.Severity.ToString(),
                Notes = $"Metadata updated. Title: {incident.Title}",
                TimestampUtc = DateTime.UtcNow
            };

            try
            {
                var updated = await _incidentRepository.UpdateAsync(incident, auditLog, cancellationToken);
                return IncidentOperationResult.Ok(MapToResponse(updated));
            }
            catch (DbUpdateConcurrencyException)
            {
                return IncidentOperationResult.Fail(
                    "Incident was concurrently modified by another process. Concurrency conflict detected.",
                    conflict: true);
            }
        }

        public async Task<IncidentOperationResult> UpdateStatusAsync(
            Guid id,
            UpdateIncidentStatusDTO dto,
            CancellationToken cancellationToken = default)
        {
            if (!_tenantContext.HasTenant || !_tenantContext.TenantId.HasValue)
            {
                return IncidentOperationResult.Fail("An authenticated tenant context is required to update incident status.", notFound: true);
            }

            var currentTenantId = _tenantContext.TenantId.Value;
            var incident = await _incidentRepository.GetByIdAsync(id, cancellationToken);
            if (incident == null || incident.TenantId != currentTenantId)
            {
                return IncidentOperationResult.Fail($"Incident with ID '{id}' was not found.", notFound: true);
            }

            if (!Enum.IsDefined(typeof(IncidentStatus), dto.Status))
            {
                return IncidentOperationResult.Fail("Invalid Status value.");
            }

            // Concurrency check against client expected version
            if (dto.ExpectedVersion.HasValue && incident.ConcurrencyVersion != dto.ExpectedVersion.Value)
            {
                return IncidentOperationResult.Fail(
                    $"Incident concurrency conflict. Current version is '{incident.ConcurrencyVersion}', but expected version was '{dto.ExpectedVersion.Value}'.",
                    conflict: true);
            }

            // 1. Terminal Closed state rule: once closed, status cannot be transitioned
            if (incident.Status == IncidentStatus.Closed)
            {
                return IncidentOperationResult.Fail("Incident is Closed and cannot transition to any other status.");
            }

            // 2. Lifecycle state machine validation independently of role
            var isValidTransition = IsValidTransition(incident.Status, dto.Status);
            if (!isValidTransition)
            {
                return IncidentOperationResult.Fail($"Invalid status transition from '{incident.Status}' to '{dto.Status}'.");
            }

            // 3. Service-level transition authorization validation
            var (actorUserId, accountType, roleCode) = ResolveActorContext();
            var transitionAuthError = ValidateTransitionAuthorization(incident.Status, dto.Status, accountType, roleCode);
            if (transitionAuthError != null)
            {
                return IncidentOperationResult.Fail(transitionAuthError, forbidden: true);
            }

            var oldStatus = incident.Status;

            // Status transition actions
            if (dto.Status == IncidentStatus.Resolved || dto.Status == IncidentStatus.Closed)
            {
                incident.ResolvedAt ??= DateTime.UtcNow;
            }
            else if (oldStatus == IncidentStatus.Resolved && (dto.Status == IncidentStatus.Investigating || dto.Status == IncidentStatus.Mitigating || dto.Status == IncidentStatus.Open))
            {
                // Reopened
                incident.ResolvedAt = null;
            }

            incident.Status = dto.Status;
            incident.UpdatedAt = DateTime.UtcNow;
            incident.ConcurrencyVersion++;

            if (!string.IsNullOrWhiteSpace(dto.ResolutionNotes))
            {
                var note = $"[{DateTime.UtcNow:u}] Status changed to {dto.Status}: {dto.ResolutionNotes.Trim()}";
                incident.Description = string.IsNullOrWhiteSpace(incident.Description)
                    ? note
                    : $"{incident.Description}\n{note}";
            }

            var auditLog = new IncidentAuditLog
            {
                TenantId = currentTenantId,
                IncidentId = incident.Id,
                ActorUserId = actorUserId,
                ActionType = "STATUS_TRANSITION",
                OldStatus = oldStatus.ToString(),
                NewStatus = incident.Status.ToString(),
                Notes = dto.ResolutionNotes?.Trim(),
                TimestampUtc = DateTime.UtcNow
            };

            try
            {
                var updated = await _incidentRepository.UpdateAsync(incident, auditLog, cancellationToken);
                return IncidentOperationResult.Ok(MapToResponse(updated));
            }
            catch (DbUpdateConcurrencyException)
            {
                return IncidentOperationResult.Fail(
                    "Incident was concurrently modified by another process. Concurrency conflict detected.",
                    conflict: true);
            }
        }

        public async Task<IncidentOperationResult> AddNoteAsync(
            Guid id,
            AddIncidentNoteDTO dto,
            CancellationToken cancellationToken = default)
        {
            if (!_tenantContext.HasTenant || !_tenantContext.TenantId.HasValue)
            {
                return IncidentOperationResult.Fail("An authenticated tenant context is required to add investigation notes.", notFound: true);
            }

            var currentTenantId = _tenantContext.TenantId.Value;
            var incident = await _incidentRepository.GetByIdAsync(id, cancellationToken);
            if (incident == null || incident.TenantId != currentTenantId)
            {
                return IncidentOperationResult.Fail($"Incident with ID '{id}' was not found.", notFound: true);
            }

            if (incident.Status == IncidentStatus.Closed)
            {
                return IncidentOperationResult.Fail("Cannot add investigation notes to a Closed incident.");
            }

            if (string.IsNullOrWhiteSpace(dto.Note))
            {
                return IncidentOperationResult.Fail("Note content is required.");
            }

            var trimmedNote = dto.Note.Trim();
            if (trimmedNote.Length > 2000)
            {
                return IncidentOperationResult.Fail("Note cannot exceed 2000 characters.");
            }

            // Service-level authorization check for adding notes
            var (actorUserId, accountType, roleCode) = ResolveActorContext();
            if (accountType != AccountType.Root)
            {
                if (accountType == AccountType.IAM)
                {
                    if (!RolePermissionCatalog.HasPermission(roleCode, Permissions.Incidents.AddNote))
                    {
                        return IncidentOperationResult.Fail(
                            $"Role '{roleCode}' is not authorized to add investigation notes.",
                            forbidden: true);
                    }
                }
                else
                {
                    return IncidentOperationResult.Fail("Unauthorized account type.", forbidden: true);
                }
            }

            // Concurrency check against client expected version
            if (dto.ExpectedVersion.HasValue && incident.ConcurrencyVersion != dto.ExpectedVersion.Value)
            {
                return IncidentOperationResult.Fail(
                    $"Incident concurrency conflict. Current version is '{incident.ConcurrencyVersion}', but expected version was '{dto.ExpectedVersion.Value}'.",
                    conflict: true);
            }

            incident.UpdatedAt = DateTime.UtcNow;
            incident.ConcurrencyVersion++;

            var formattedNote = $"[{DateTime.UtcNow:u}] Investigation Note: {trimmedNote}";
            incident.Description = string.IsNullOrWhiteSpace(incident.Description)
                ? formattedNote
                : $"{incident.Description}\n{formattedNote}";

            var auditLog = new IncidentAuditLog
            {
                TenantId = currentTenantId,
                IncidentId = incident.Id,
                ActorUserId = actorUserId,
                ActionType = "NOTE_ADDED",
                Notes = trimmedNote,
                TimestampUtc = DateTime.UtcNow
            };

            try
            {
                var updated = await _incidentRepository.UpdateAsync(incident, auditLog, cancellationToken);
                return IncidentOperationResult.Ok(MapToResponse(updated));
            }
            catch (DbUpdateConcurrencyException)
            {
                return IncidentOperationResult.Fail(
                    "Incident was concurrently modified by another process. Concurrency conflict detected.",
                    conflict: true);
            }
        }

        public async Task<IEnumerable<IncidentAuditLogResponseDTO>> GetAuditLogsAsync(
            Guid id,
            CancellationToken cancellationToken = default)
        {
            if (!_tenantContext.HasTenant || !_tenantContext.TenantId.HasValue)
            {
                return Enumerable.Empty<IncidentAuditLogResponseDTO>();
            }

            var currentTenantId = _tenantContext.TenantId.Value;
            var incident = await _incidentRepository.GetByIdAsync(id, cancellationToken);
            if (incident == null || incident.TenantId != currentTenantId)
            {
                return Enumerable.Empty<IncidentAuditLogResponseDTO>();
            }

            var logs = await _incidentRepository.GetAuditLogsAsync(id, cancellationToken);
            return logs
                .Where(l => l.TenantId == currentTenantId)
                .Select(l => new IncidentAuditLogResponseDTO
                {
                    Id = l.Id,
                    TenantId = l.TenantId,
                    IncidentId = l.IncidentId,
                    ActorUserId = l.ActorUserId,
                    ActorEmail = l.ActorUser?.Email ?? string.Empty,
                    ActionType = l.ActionType,
                    OldStatus = l.OldStatus,
                    NewStatus = l.NewStatus,
                    OldSeverity = l.OldSeverity,
                    NewSeverity = l.NewSeverity,
                    Notes = l.Notes,
                    TimestampUtc = l.TimestampUtc
                });
        }

        public async Task<(bool Success, string? Error, bool NotFound, ImpactAnalysisResponseDTO? Data)> GetImpactAnalysisAsync(
            Guid id,
            CancellationToken cancellationToken = default)
        {
            if (!_tenantContext.HasTenant || !_tenantContext.TenantId.HasValue)
            {
                return (false, "An authenticated tenant context is required to retrieve impact analysis.", true, null);
            }

            var currentTenantId = _tenantContext.TenantId.Value;
            var incident = await _incidentRepository.GetByIdAsync(id, cancellationToken);
            if (incident == null || incident.TenantId != currentTenantId)
            {
                return (false, $"Incident with ID '{id}' was not found.", true, null);
            }

            return await _impactAnalysisService.AnalyzeImpactAsync(incident.FailedSystemId, cancellationToken);
        }

        private static bool IsValidTransition(IncidentStatus current, IncidentStatus target)
        {
            if (current == target)
            {
                return true; // No-op transition
            }

            return current switch
            {
                IncidentStatus.Open => target is IncidentStatus.Investigating or IncidentStatus.Mitigating or IncidentStatus.Resolved or IncidentStatus.Closed,
                IncidentStatus.Investigating => target is IncidentStatus.Open or IncidentStatus.Mitigating or IncidentStatus.Resolved or IncidentStatus.Closed,
                IncidentStatus.Mitigating => target is IncidentStatus.Investigating or IncidentStatus.Resolved or IncidentStatus.Closed,
                IncidentStatus.Resolved => target is IncidentStatus.Closed or IncidentStatus.Investigating or IncidentStatus.Mitigating or IncidentStatus.Open,
                IncidentStatus.Closed => false, // Closed is terminal
                _ => false
            };
        }

        private static string? ValidateTransitionAuthorization(
            IncidentStatus currentStatus,
            IncidentStatus targetStatus,
            AccountType accountType,
            string roleCode)
        {
            if (accountType == AccountType.Root)
            {
                // Root receives all operational permissions within its own tenant
                return null;
            }

            if (accountType == AccountType.IAM)
            {
                if (roleCode == RoleCodes.Admin)
                {
                    // Admin possesses full operational management authority for incidents
                    return null;
                }

                if (roleCode == RoleCodes.HubOperator)
                {
                    // Hub Operator CANNOT close incidents
                    if (targetStatus == IncidentStatus.Closed)
                    {
                        return "Hub Operators are not authorized to close incidents.";
                    }

                    // Hub Operator CANNOT reopen resolved incidents
                    if (currentStatus == IncidentStatus.Resolved && targetStatus != IncidentStatus.Closed)
                    {
                        return "Hub Operators are not authorized to reopen resolved incidents.";
                    }

                    // Allowed to transition between Open, Investigating, Mitigating, and Resolved
                    return null;
                }

                if (roleCode == RoleCodes.SecurityManager)
                {
                    // Security Manager CANNOT close incidents
                    if (targetStatus == IncidentStatus.Closed)
                    {
                        return "Security Managers are not authorized to close incidents.";
                    }

                    // Security Manager CANNOT reopen resolved incidents
                    if (currentStatus == IncidentStatus.Resolved && targetStatus != IncidentStatus.Closed)
                    {
                        return "Security Managers are not authorized to reopen resolved incidents.";
                    }

                    // Allowed to transition between Open, Investigating, Mitigating, and Resolved
                    return null;
                }

                if (roleCode == RoleCodes.Unassigned)
                {
                    return "Unassigned IAM users are not authorized to transition incident status.";
                }

                return $"Role '{roleCode}' is not authorized to transition incident status.";
            }

            return "Unknown account type cannot transition incident status.";
        }

        private (int ActorUserId, AccountType AccountType, string RoleCode) ResolveActorContext()
        {
            var httpContext = _httpContextAccessor?.HttpContext;
            if (httpContext == null)
            {
                // Fallback for non-HTTP contexts (e.g., initial seed, internal test runs)
                return (1, AccountType.Root, RoleCodes.Admin);
            }

            var user = httpContext.User;
            var userIdStr = user.FindFirst(ClaimTypes.NameIdentifier)?.Value
                ?? user.FindFirst("sub")?.Value;
            int.TryParse(userIdStr, out var actorUserId);
            if (actorUserId <= 0)
            {
                actorUserId = 1;
            }

            var trustedAccountTypeObj = httpContext.Items["TrustedAccountType"];
            AccountType accountType;
            if (trustedAccountTypeObj is AccountType at)
            {
                accountType = at;
            }
            else
            {
                var claim = user.FindFirst("account_type")?.Value;
                if (!Enum.TryParse(claim, out accountType))
                {
                    accountType = AccountType.IAM;
                }
            }

            var trustedRoleCode = httpContext.Items["TrustedRoleCode"] as string;
            if (string.IsNullOrWhiteSpace(trustedRoleCode))
            {
                trustedRoleCode = RoleCodes.Unassigned;
            }

            return (actorUserId, accountType, trustedRoleCode);
        }

        private static IncidentResponseDTO MapToResponse(Incident incident)
        {
            return new IncidentResponseDTO
            {
                Id = incident.Id,
                TenantId = incident.TenantId,
                FailedSystemId = incident.FailedSystemId,
                FailedSystemName = incident.FailedSystem?.Name ?? string.Empty,
                FailedSystemCriticality = incident.FailedSystem?.Criticality ?? SystemCriticality.Medium,
                Title = incident.Title,
                Description = incident.Description,
                IncidentType = incident.IncidentType,
                Severity = incident.Severity,
                Status = incident.Status,
                DetectedAt = incident.DetectedAt,
                CreatedAt = incident.CreatedAt,
                UpdatedAt = incident.UpdatedAt,
                ResolvedAt = incident.ResolvedAt,
                ConcurrencyVersion = incident.ConcurrencyVersion
            };
        }
    }
}
