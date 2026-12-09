using System.ComponentModel.DataAnnotations;
using Backend.Common.Interfaces;
using Backend.Modules.Tenants.Models;

namespace Backend.Modules.OperationalData.Models
{
    public class AttackSimulationResult : ITenantEntity
    {
        public Guid Id { get; set; } = Guid.NewGuid();

        public Guid TenantId { get; set; }

        public Tenant? Tenant { get; set; }

        [Required]
        [MaxLength(20)]
        public string TestCode { get; set; } = string.Empty;

        [Required]
        [MaxLength(100)]
        public string Scenario { get; set; } = string.Empty;

        [Required]
        [MaxLength(20)]
        public string TargetSystemCode { get; set; } = string.Empty;

        [Required]
        [MaxLength(30)]
        public string DetectionResult { get; set; } = string.Empty;

        [Required]
        [MaxLength(30)]
        public string ContinuityResult { get; set; } = string.Empty;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
