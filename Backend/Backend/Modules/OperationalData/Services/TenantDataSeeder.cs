using System.Data;
using Backend.Infrastructure.Persistence;
using Backend.Modules.Dependencies.Enums;
using Backend.Modules.Dependencies.Models;
using Backend.Modules.Incidents.Enums;
using Backend.Modules.Incidents.Models;
using Backend.Modules.OperationalData.Models;
using Backend.Modules.Systems.Enums;
using Backend.Modules.Systems.Models;
using Backend.Modules.Tenants.Interfaces;
using MySql.Data.MySqlClient;
using Microsoft.EntityFrameworkCore;

namespace Backend.Modules.OperationalData.Services
{
    public class TenantDataSeeder
    {
        private readonly AppDbContext _database;
        private readonly ITenantContext _tenantContext;

        public TenantDataSeeder(AppDbContext database, ITenantContext tenantContext)
        {
            _database = database;
            _tenantContext = tenantContext;
        }

        public async Task SeedAsync(CancellationToken cancellationToken = default)
        {
            if (!_tenantContext.HasTenant || !_tenantContext.TenantId.HasValue)
            {
                throw new InvalidOperationException("An authenticated tenant context is required to seed operational data.");
            }

            var tenantId = _tenantContext.TenantId.Value;
            for (var attempt = 0; ; attempt++)
            {
                try
                {
                    await SeedTenantAsync(tenantId, cancellationToken);
                    return;
                }
                catch (Exception exception) when (attempt < 2 && IsRetryableSeedConflict(exception))
                {
                    _database.ChangeTracker.Clear();
                    await Task.Delay(TimeSpan.FromMilliseconds(50 * (attempt + 1)), cancellationToken);
                }
            }
        }

        private async Task SeedTenantAsync(Guid tenantId, CancellationToken cancellationToken)
        {
            await using var transaction = await _database.Database.BeginTransactionAsync(
                IsolationLevel.RepeatableRead,
                cancellationToken);

            var systems = await _database.Systems.IgnoreQueryFilters()
                .Where(system => system.TenantId == tenantId)
                .ToListAsync(cancellationToken);
            var systemsByCode = systems
                .Where(system => !string.IsNullOrEmpty(system.SystemCode))
                .ToDictionary(system => system.SystemCode!, StringComparer.OrdinalIgnoreCase);
            var systemsByName = new Dictionary<string, LogisticsSystem>(StringComparer.OrdinalIgnoreCase);

            foreach (var seed in SystemSeeds)
            {
                if (systemsByCode.TryGetValue(seed.Code, out var existingSystem))
                {
                    systemsByName.Add(seed.Name, existingSystem);
                    continue;
                }

                var system = new LogisticsSystem
                {
                    TenantId = tenantId,
                    SystemCode = seed.Code,
                    Name = seed.Name,
                    SystemType = seed.Type,
                    HealthStatus = seed.Health,
                    CpuUsagePercent = seed.Cpu,
                    MemoryUsagePercent = seed.Memory,
                    UptimePercent = seed.Uptime,
                    Description = seed.Name,
                    BusinessPurpose = $"{seed.Name} logistics operations",
                    Criticality = seed.Criticality,
                    Environment = SystemEnvironment.Production,
                    LifecycleStatus = SystemLifecycleStatus.Active
                };
                systems.Add(system);
                systemsByCode.Add(seed.Code, system);
                systemsByName.Add(seed.Name, system);
                await _database.Systems.AddAsync(system, cancellationToken);
            }

            var existingIncidentCodes = await _database.Incidents.IgnoreQueryFilters()
                .Where(incident => incident.TenantId == tenantId && incident.IncidentCode != null)
                .Select(incident => incident.IncidentCode!)
                .ToListAsync(cancellationToken);
            var incidentCodes = new HashSet<string>(existingIncidentCodes, StringComparer.OrdinalIgnoreCase);
            var now = DateTime.UtcNow;
            foreach (var seed in IncidentSeeds)
            {
                if (incidentCodes.Contains(seed.Code))
                {
                    continue;
                }

                var system = systemsByName[seed.SystemCode];
                var detectedAt = now.AddMinutes(-seed.Sequence);
                var incident = new Incident
                {
                    TenantId = tenantId,
                    FailedSystemId = system.Id,
                    IncidentCode = seed.Code,
                    Title = seed.TypeLabel,
                    Description = $"Detected by {seed.DetectionSource}.",
                    IncidentType = seed.Type,
                    Severity = seed.Severity,
                    Status = seed.Status,
                    DetectionSource = seed.DetectionSource,
                    DetectedAt = detectedAt,
                    CreatedAt = detectedAt,
                    ResolvedAt = seed.Status == IncidentStatus.Resolved ? detectedAt : null
                };
                await _database.Incidents.AddAsync(incident, cancellationToken);
                incidentCodes.Add(seed.Code);
            }

            var dependencies = await _database.Dependencies.IgnoreQueryFilters()
                .Where(dependency => dependency.TenantId == tenantId)
                .ToListAsync(cancellationToken);
            foreach (var seed in DependencySeeds)
            {
                var source = systemsByName[seed.SourceCode];
                var dependent = systemsByName[seed.DependentCode];
                var existing = dependencies.FirstOrDefault(dependency =>
                    dependency.DependencySystemId == source.Id && dependency.DependentSystemId == dependent.Id);
                if (existing != null)
                {
                    if (string.IsNullOrWhiteSpace(existing.Description))
                    {
                        existing.Description = seed.Description;
                    }
                    continue;
                }

                var dependency = new SystemDependency
                {
                    TenantId = tenantId,
                    DependencySystemId = source.Id,
                    DependentSystemId = dependent.Id,
                    DependencyType = DependencyType.Mandatory,
                    Description = seed.Description
                };
                dependencies.Add(dependency);
                await _database.Dependencies.AddAsync(dependency, cancellationToken);
            }

            await AddMissingAsync(
                _database.Shipments,
                tenantId,
                seed => seed.ShipmentCode,
                ShipmentSeeds.Select(seed => new ShipmentRecord
                {
                    TenantId = tenantId,
                    ShipmentCode = seed.Code,
                    Origin = seed.Origin,
                    Destination = seed.Destination,
                    Vehicle = seed.Vehicle,
                    Status = seed.Status,
                    Priority = seed.Priority
                }),
                cancellationToken);

            await AddMissingAsync(
                _database.ContinuityPlans,
                tenantId,
                seed => seed.PlanCode,
                ContinuityPlanSeeds.Select(seed => new ContinuityPlan
                {
                    TenantId = tenantId,
                    PlanCode = seed.Code,
                    IncidentCode = seed.IncidentCode,
                    AffectedSystemCode = seed.SystemCode,
                    RecommendedAction = seed.Action,
                    Approval = seed.Approval
                }),
                cancellationToken);

            await AddMissingAsync(
                _database.TemporaryShipmentRecords,
                tenantId,
                seed => seed.RecordCode,
                TemporaryRecordSeeds.Select(seed => new TemporaryShipmentRecord
                {
                    TenantId = tenantId,
                    RecordCode = seed.Code,
                    ShipmentCode = seed.ShipmentCode,
                    Activity = seed.Activity,
                    OperatorCode = seed.OperatorCode,
                    SyncStatus = seed.SyncStatus
                }),
                cancellationToken);

            await AddMissingAsync(
                _database.AttackSimulationResults,
                tenantId,
                seed => seed.TestCode,
                AttackSimulationSeeds.Select(seed => new AttackSimulationResult
                {
                    TenantId = tenantId,
                    TestCode = seed.Code,
                    Scenario = seed.Scenario,
                    TargetSystemCode = seed.TargetSystemCode,
                    DetectionResult = seed.DetectionResult,
                    ContinuityResult = seed.ContinuityResult
                }),
                cancellationToken);

            await _database.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        }

        private static bool IsRetryableSeedConflict(Exception exception)
        {
            for (var current = exception; current != null; current = current.InnerException)
            {
                if (current is MySqlException mysqlException
                    && mysqlException.Number is 1062 or 1205 or 1213)
                {
                    return true;
                }
            }

            return false;
        }

        private async Task AddMissingAsync<TEntity>(
            DbSet<TEntity> set,
            Guid tenantId,
            Func<TEntity, string> codeSelector,
            IEnumerable<TEntity> seeds,
            CancellationToken cancellationToken)
            where TEntity : class, Backend.Common.Interfaces.ITenantEntity
        {
            var existing = await set.IgnoreQueryFilters()
                .Where(entity => entity.TenantId == tenantId)
                .ToListAsync(cancellationToken);
            var codes = new HashSet<string>(existing.Select(codeSelector), StringComparer.OrdinalIgnoreCase);
            foreach (var seed in seeds)
            {
                if (codes.Add(codeSelector(seed)))
                {
                    await set.AddAsync(seed, cancellationToken);
                }
            }
        }

        private static readonly SystemSeed[] SystemSeeds =
        {
            new("SYS001", "TMS", SystemType.TMS, SystemHealthStatus.Online, 45, 62, 99.8m, SystemCriticality.Critical),
            new("SYS002", "WMS", SystemType.WMS, SystemHealthStatus.Online, 67, 74, 99.5m, SystemCriticality.High),
            new("SYS003", "EDI", SystemType.EDI, SystemHealthStatus.Warning, 82, 86, 97.2m, SystemCriticality.High),
            new("SYS004", "Telematics", SystemType.Telematics, SystemHealthStatus.Online, 38, 55, 99.9m, SystemCriticality.Medium),
            new("SYS005", "YMS", SystemType.YMS, SystemHealthStatus.Offline, 95, 92, 85.4m, SystemCriticality.High)
        };

        private static readonly IncidentSeed[] IncidentSeeds =
        {
            new("INC001", 1, "TMS", "DDoS", IncidentType.CyberAttack, IncidentSeverity.Critical, IncidentStatus.Investigating, "Suricata IDS"),
            new("INC002", 2, "WMS", "Unauthorized Access", IncidentType.CyberAttack, IncidentSeverity.High, IncidentStatus.Contained, "Suricata IDS"),
            new("INC003", 3, "EDI", "Suspicious Traffic", IncidentType.NetworkDisruption, IncidentSeverity.Medium, IncidentStatus.Investigating, "Suricata IDS"),
            new("INC004", 4, "Telematics", "System Outage", IncidentType.SystemOutage, IncidentSeverity.High, IncidentStatus.Resolved, "Health Monitor"),
            new("INC005", 5, "YMS", "Service Failure", IncidentType.SystemOutage, IncidentSeverity.Critical, IncidentStatus.Active, "Health Monitor"),
            new("INC006", 6, "TMS", "Failed Login Attempts", IncidentType.CyberAttack, IncidentSeverity.Medium, IncidentStatus.Resolved, "Authentication Logs"),
            new("INC007", 7, "WMS", "Abnormal CPU Usage", IncidentType.HardwareFailure, IncidentSeverity.High, IncidentStatus.Investigating, "Health Monitor"),
            new("INC008", 8, "EDI", "Connection Failure", IncidentType.NetworkDisruption, IncidentSeverity.Medium, IncidentStatus.Resolved, "Health Monitor"),
            new("INC009", 9, "TMS", "Suspicious Data Transfer", IncidentType.CyberAttack, IncidentSeverity.High, IncidentStatus.Contained, "Suricata IDS"),
            new("INC010", 10, "YMS", "Database Failure", IncidentType.HardwareFailure, IncidentSeverity.Critical, IncidentStatus.Active, "Database Monitor"),
            new("INC011", 11, "WMS", "Ransomware Indicator", IncidentType.Ransomware, IncidentSeverity.Critical, IncidentStatus.Investigating, "Security Monitor"),
            new("INC012", 12, "Telematics", "API Failure", IncidentType.SystemOutage, IncidentSeverity.Medium, IncidentStatus.Resolved, "API Monitor"),
            new("INC013", 13, "EDI", "Unauthorized Access", IncidentType.CyberAttack, IncidentSeverity.High, IncidentStatus.Contained, "Suricata IDS"),
            new("INC014", 14, "TMS", "Service Outage", IncidentType.SystemOutage, IncidentSeverity.High, IncidentStatus.Resolved, "Health Monitor"),
            new("INC015", 15, "WMS", "Suspicious Login", IncidentType.CyberAttack, IncidentSeverity.Medium, IncidentStatus.Investigating, "Authentication Logs"),
            new("INC016", 16, "YMS", "High Network Latency", IncidentType.NetworkDisruption, IncidentSeverity.Medium, IncidentStatus.Active, "Network Monitor"),
            new("INC017", 17, "TMS", "Abnormal Network Traffic", IncidentType.NetworkDisruption, IncidentSeverity.High, IncidentStatus.Investigating, "Suricata IDS"),
            new("INC018", 18, "EDI", "Service Outage", IncidentType.SystemOutage, IncidentSeverity.High, IncidentStatus.Resolved, "Health Monitor"),
            new("INC019", 19, "Telematics", "Suspicious Connection", IncidentType.NetworkDisruption, IncidentSeverity.Medium, IncidentStatus.Investigating, "Suricata IDS"),
            new("INC020", 20, "WMS", "Database Connectivity Failure", IncidentType.SystemOutage, IncidentSeverity.High, IncidentStatus.Resolved, "Database Monitor")
        };

        private static readonly DependencySeed[] DependencySeeds =
        {
            new("TMS", "Telematics", "Vehicle tracking updates"),
            new("TMS", "EDI", "Shipment information exchange"),
            new("TMS", "WMS", "Dispatch instructions"),
            new("WMS", "YMS", "Loading and staging information"),
            new("YMS", "TMS", "Vehicle gate and dispatch status"),
            new("EDI", "TMS", "Customer shipment updates"),
            new("EDI", "WMS", "Order information"),
            new("Telematics", "TMS", "Vehicle location updates")
        };

        private static readonly ShipmentSeed[] ShipmentSeeds =
        {
            new("SHP001", "Chennai", "Bangalore", "TN01AB1234", "In Transit", "High"),
            new("SHP002", "Chennai", "Hyderabad", "TN01AB1235", "Dispatched", "Medium"),
            new("SHP003", "Chennai", "Coimbatore", "TN01AB1236", "Processing", "High"),
            new("SHP004", "Bangalore", "Chennai", "KA01CD2345", "In Transit", "Medium"),
            new("SHP005", "Chennai", "Mumbai", "TN01AB1237", "Pending", "High"),
            new("SHP006", "Chennai", "Kochi", "TN01AB1238", "Dispatched", "Low"),
            new("SHP007", "Hyderabad", "Chennai", "TS09EF3456", "In Transit", "High"),
            new("SHP008", "Chennai", "Delhi", "TN01AB1239", "Processing", "Medium"),
            new("SHP009", "Chennai", "Madurai", "TN01AB1240", "Delivered", "Low"),
            new("SHP010", "Chennai", "Trichy", "TN01AB1241", "Pending", "Medium"),
            new("SHP011", "Bangalore", "Hyderabad", "KA01CD2346", "In Transit", "High"),
            new("SHP012", "Chennai", "Pune", "TN01AB1242", "Dispatched", "Medium"),
            new("SHP013", "Kochi", "Chennai", "KL07GH4567", "Processing", "Low"),
            new("SHP014", "Chennai", "Salem", "TN01AB1243", "In Transit", "High"),
            new("SHP015", "Mumbai", "Chennai", "MH12IJ5678", "Pending", "Medium"),
            new("SHP016", "Chennai", "Tirunelveli", "TN01AB1244", "Dispatched", "Low"),
            new("SHP017", "Chennai", "Kolkata", "TN01AB1245", "Processing", "High"),
            new("SHP018", "Delhi", "Chennai", "DL01KL6789", "In Transit", "Medium"),
            new("SHP019", "Chennai", "Vellore", "TN01AB1246", "Delivered", "Low"),
            new("SHP020", "Chennai", "Mysore", "TN01AB1247", "Pending", "High")
        };

        private static readonly ContinuityPlanSeed[] ContinuityPlanSeeds =
        {
            new("CP001", "INC001", "TMS", "Offline dispatch workflow", "Approved"),
            new("CP002", "INC002", "WMS", "Restricted warehouse workflow", "Approved"),
            new("CP003", "INC003", "EDI", "Temporary manual data exchange", "Pending"),
            new("CP004", "INC005", "YMS", "Manual gate-entry recording", "Pending"),
            new("CP005", "INC007", "WMS", "Temporary warehouse processing", "Approved"),
            new("CP006", "INC009", "TMS", "Temporary shipment update workflow", "Rejected"),
            new("CP007", "INC010", "YMS", "Manual vehicle movement records", "Pending"),
            new("CP008", "INC011", "WMS", "Isolated recovery workflow", "Pending")
        };

        private static readonly TemporaryRecordSeed[] TemporaryRecordSeeds =
        {
            new("TMP001", "SHP001", "Dispatch Confirmed", "OP001", "Pending"),
            new("TMP002", "SHP002", "Vehicle Assigned", "OP002", "Synced"),
            new("TMP003", "SHP003", "Parcel Scanned", "OP001", "Pending"),
            new("TMP004", "SHP004", "Gate Exit Recorded", "OP003", "Synced"),
            new("TMP005", "SHP005", "Shipment Received", "OP002", "Pending"),
            new("TMP006", "SHP006", "Dispatch Confirmed", "OP001", "Synced"),
            new("TMP007", "SHP007", "Vehicle Location Updated", "OP003", "Pending"),
            new("TMP008", "SHP008", "Parcel Sorted", "OP002", "Pending"),
            new("TMP009", "SHP009", "Delivery Confirmed", "OP001", "Synced"),
            new("TMP010", "SHP010", "Loading Started", "OP003", "Pending"),
            new("TMP011", "SHP011", "Vehicle Assigned", "OP002", "Synced"),
            new("TMP012", "SHP012", "Dispatch Confirmed", "OP001", "Pending"),
            new("TMP013", "SHP013", "Parcel Received", "OP003", "Synced"),
            new("TMP014", "SHP014", "Gate Exit Recorded", "OP002", "Pending"),
            new("TMP015", "SHP015", "Shipment Received", "OP001", "Pending"),
            new("TMP016", "SHP016", "Delivery Confirmed", "OP003", "Synced"),
            new("TMP017", "SHP017", "Parcel Scanned", "OP002", "Pending"),
            new("TMP018", "SHP018", "Vehicle Location Updated", "OP001", "Synced"),
            new("TMP019", "SHP019", "Delivery Confirmed", "OP003", "Synced"),
            new("TMP020", "SHP020", "Loading Started", "OP002", "Pending")
        };

        private static readonly AttackSimulationSeed[] AttackSimulationSeeds =
        {
            new("ATK001", "DDoS", "TMS", "Detected", "Successful"),
            new("ATK002", "Ransomware Indicator", "WMS", "Detected", "Successful"),
            new("ATK003", "Unauthorized Access", "EDI", "Detected", "Successful"),
            new("ATK004", "Service Outage", "YMS", "Detected", "Successful"),
            new("ATK005", "Suspicious Traffic", "Telematics", "Detected", "Successful"),
            new("ATK006", "DDoS", "WMS", "Detected", "Successful"),
            new("ATK007", "Unauthorized Access", "TMS", "Detected", "Successful"),
            new("ATK008", "Database Failure", "YMS", "Detected", "Partial"),
            new("ATK009", "Ransomware Indicator", "TMS", "Detected", "Successful"),
            new("ATK010", "Service Outage", "EDI", "Detected", "Successful"),
            new("ATK011", "Suspicious Data Transfer", "WMS", "Detected", "Successful"),
            new("ATK012", "DDoS", "Telematics", "Detected", "Partial"),
            new("ATK013", "Unauthorized Access", "YMS", "Detected", "Successful"),
            new("ATK014", "API Failure", "TMS", "Detected", "Successful"),
            new("ATK015", "Database Failure", "WMS", "Detected", "Partial"),
            new("ATK016", "Suspicious Traffic", "EDI", "Detected", "Successful"),
            new("ATK017", "DDoS", "YMS", "Detected", "Successful"),
            new("ATK018", "Service Outage", "Telematics", "Detected", "Successful"),
            new("ATK019", "Ransomware Indicator", "EDI", "Detected", "Partial"),
            new("ATK020", "Unauthorized Access", "WMS", "Detected", "Successful")
        };

        private sealed record SystemSeed(string Code, string Name, SystemType Type, SystemHealthStatus Health, int Cpu, int Memory, decimal Uptime, SystemCriticality Criticality);
        private sealed record IncidentSeed(string Code, int Sequence, string SystemCode, string TypeLabel, IncidentType Type, IncidentSeverity Severity, IncidentStatus Status, string DetectionSource);
        private sealed record DependencySeed(string SourceCode, string DependentCode, string Description);
        private sealed record ShipmentSeed(string Code, string Origin, string Destination, string Vehicle, string Status, string Priority);
        private sealed record ContinuityPlanSeed(string Code, string IncidentCode, string SystemCode, string Action, string Approval);
        private sealed record TemporaryRecordSeed(string Code, string ShipmentCode, string Activity, string OperatorCode, string SyncStatus);
        private sealed record AttackSimulationSeed(string Code, string Scenario, string TargetSystemCode, string DetectionResult, string ContinuityResult);
    }
}
