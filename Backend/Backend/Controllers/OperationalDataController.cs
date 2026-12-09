using System.Data;
using System.Security.Claims;
using Backend.Common.Responses;
using Backend.Infrastructure.Persistence;
using Backend.Modules.OperationalData.DTOs;
using Backend.Modules.OperationalData.Models;
using Backend.Modules.OperationalData.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers
{
    [ApiController]
    [Route("api/operational-data")]
    [Authorize]
    public class OperationalDataController : ControllerBase
    {
        private readonly AppDbContext _database;
        private readonly TenantDataSeeder _seeder;

        public OperationalDataController(AppDbContext database, TenantDataSeeder seeder)
        {
            _database = database;
            _seeder = seeder;
        }

        [HttpPost("seed")]
        public async Task<IActionResult> Seed(CancellationToken cancellationToken)
        {
            await _seeder.SeedAsync(cancellationToken);
            return Ok(new ResponseDTO<bool>
            {
                Success = true,
                Message = "Tenant operational data is ready.",
                Data = true
            });
        }

        [HttpGet("shipments")]
        public async Task<IActionResult> GetShipments(CancellationToken cancellationToken)
        {
            var shipments = await _database.Shipments
                .OrderBy(shipment => shipment.ShipmentCode)
                .Select(shipment => new ShipmentRecordResponseDTO
                {
                    ShipmentCode = shipment.ShipmentCode,
                    Origin = shipment.Origin,
                    Destination = shipment.Destination,
                    Vehicle = shipment.Vehicle,
                    Status = shipment.Status,
                    Priority = shipment.Priority
                })
                .ToListAsync(cancellationToken);

            return Ok(new ResponseDTO<IEnumerable<ShipmentRecordResponseDTO>>
            {
                Success = true,
                Message = "Shipment records retrieved successfully.",
                Data = shipments
            });
        }

        [HttpGet("continuity-plans")]
        public async Task<IActionResult> GetContinuityPlans(CancellationToken cancellationToken)
        {
            var plans = await _database.ContinuityPlans
                .OrderBy(plan => plan.PlanCode)
                .Select(plan => new ContinuityPlanResponseDTO
                {
                    PlanCode = plan.PlanCode,
                    IncidentCode = plan.IncidentCode,
                    AffectedSystemCode = plan.AffectedSystemCode,
                    RecommendedAction = plan.RecommendedAction,
                    Approval = plan.Approval,
                    CreatedAt = plan.CreatedAt,
                    UpdatedAt = plan.UpdatedAt
                })
                .ToListAsync(cancellationToken);

            return Ok(new ResponseDTO<IEnumerable<ContinuityPlanResponseDTO>>
            {
                Success = true,
                Message = "Continuity plans retrieved successfully.",
                Data = plans
            });
        }

        [HttpPatch("continuity-plans/{planCode}/approval")]
        public async Task<IActionResult> UpdatePlanApproval(
            string planCode,
            [FromBody] UpdateContinuityPlanApprovalDTO updateDto,
            CancellationToken cancellationToken)
        {
            if (User.FindFirst("application_role")?.Value != "operations-manager")
            {
                return Forbid();
            }

            if (updateDto.Approval is not ("Approved" or "Rejected"))
            {
                return BadRequest(new ResponseDTO<ContinuityPlanResponseDTO>
                {
                    Success = false,
                    Message = "Approval must be Approved or Rejected.",
                    Data = null
                });
            }

            var plan = await _database.ContinuityPlans
                .FirstOrDefaultAsync(item => item.PlanCode == planCode, cancellationToken);
            if (plan == null)
            {
                return NotFound(new ResponseDTO<ContinuityPlanResponseDTO>
                {
                    Success = false,
                    Message = $"Continuity plan '{planCode}' was not found.",
                    Data = null
                });
            }

            plan.Approval = updateDto.Approval;
            plan.UpdatedAt = DateTime.UtcNow;
            await _database.SaveChangesAsync(cancellationToken);

            return Ok(new ResponseDTO<ContinuityPlanResponseDTO>
            {
                Success = true,
                Message = "Continuity plan decision saved.",
                Data = new ContinuityPlanResponseDTO
                {
                    PlanCode = plan.PlanCode,
                    IncidentCode = plan.IncidentCode,
                    AffectedSystemCode = plan.AffectedSystemCode,
                    RecommendedAction = plan.RecommendedAction,
                    Approval = plan.Approval,
                    CreatedAt = plan.CreatedAt,
                    UpdatedAt = plan.UpdatedAt
                }
            });
        }

        [HttpGet("temporary-shipment-records")]
        public async Task<IActionResult> GetTemporaryShipmentRecords(CancellationToken cancellationToken)
        {
            var records = await _database.TemporaryShipmentRecords
                .OrderBy(record => record.RecordCode)
                .Select(record => new TemporaryShipmentRecordResponseDTO
                {
                    RecordCode = record.RecordCode,
                    ShipmentCode = record.ShipmentCode,
                    Activity = record.Activity,
                    OperatorCode = record.OperatorCode,
                    SyncStatus = record.SyncStatus,
                    CreatedAt = record.CreatedAt
                })
                .ToListAsync(cancellationToken);

            return Ok(new ResponseDTO<IEnumerable<TemporaryShipmentRecordResponseDTO>>
            {
                Success = true,
                Message = "Temporary shipment records retrieved successfully.",
                Data = records
            });
        }

        [HttpPost("temporary-shipment-records")]
        public async Task<IActionResult> CreateTemporaryShipmentRecord(
            [FromBody] CreateTemporaryShipmentRecordDTO createDto,
            CancellationToken cancellationToken)
        {
            if (User.FindFirst("application_role")?.Value != "hub-operator")
            {
                return Forbid();
            }

            var shipmentExists = await _database.Shipments
                .AnyAsync(shipment => shipment.ShipmentCode == createDto.ShipmentCode, cancellationToken);
            if (!shipmentExists)
            {
                return BadRequest(new ResponseDTO<TemporaryShipmentRecordResponseDTO>
                {
                    Success = false,
                    Message = $"Shipment '{createDto.ShipmentCode}' was not found.",
                    Data = null
                });
            }

            var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (!int.TryParse(userId, out var numericUserId))
            {
                return Unauthorized(new ResponseDTO<TemporaryShipmentRecordResponseDTO>
                {
                    Success = false,
                    Message = "Authenticated user ID is unavailable.",
                    Data = null
                });
            }

            await using var transaction = await _database.Database.BeginTransactionAsync(
                IsolationLevel.RepeatableRead,
                cancellationToken);
            var codes = await _database.TemporaryShipmentRecords
                .Select(record => record.RecordCode)
                .ToListAsync(cancellationToken);
            var nextNumber = codes
                .Select(code => code.StartsWith("TMP", StringComparison.OrdinalIgnoreCase)
                    && int.TryParse(code.Substring(3), out var number) ? number : 0)
                .DefaultIfEmpty(0)
                .Max() + 1;
            var record = new TemporaryShipmentRecord
            {
                RecordCode = $"TMP{nextNumber:000}",
                ShipmentCode = createDto.ShipmentCode,
                Activity = createDto.Activity.Trim(),
                OperatorCode = $"OP{numericUserId:000}",
                SyncStatus = "Pending"
            };
            await _database.TemporaryShipmentRecords.AddAsync(record, cancellationToken);
            await _database.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            return CreatedAtAction(
                nameof(GetTemporaryShipmentRecords),
                routeValues: null,
                value: new ResponseDTO<TemporaryShipmentRecordResponseDTO>
                {
                    Success = true,
                    Message = "Temporary shipment activity recorded.",
                    Data = new TemporaryShipmentRecordResponseDTO
                    {
                        RecordCode = record.RecordCode,
                        ShipmentCode = record.ShipmentCode,
                        Activity = record.Activity,
                        OperatorCode = record.OperatorCode,
                        SyncStatus = record.SyncStatus,
                        CreatedAt = record.CreatedAt
                    }
                });
        }

        [HttpGet("attack-simulation-results")]
        public async Task<IActionResult> GetAttackSimulationResults(CancellationToken cancellationToken)
        {
            if (User.FindFirst("application_role")?.Value != "security-admin")
            {
                return Forbid();
            }

            var results = await _database.AttackSimulationResults
                .OrderBy(result => result.TestCode)
                .Select(result => new AttackSimulationResultResponseDTO
                {
                    TestCode = result.TestCode,
                    Scenario = result.Scenario,
                    TargetSystemCode = result.TargetSystemCode,
                    DetectionResult = result.DetectionResult,
                    ContinuityResult = result.ContinuityResult
                })
                .ToListAsync(cancellationToken);

            return Ok(new ResponseDTO<IEnumerable<AttackSimulationResultResponseDTO>>
            {
                Success = true,
                Message = "Attack simulation results retrieved successfully.",
                Data = results
            });
        }
    }
}
