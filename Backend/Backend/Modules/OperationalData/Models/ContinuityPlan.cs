using System.ComponentModel.DataAnnotations;
using Backend.Common.Interfaces;
using Backend.Modules.Tenants.Models;

namespace Backend.Modules.OperationalData.Models
{
    public class ContinuityPlan : ITenantEntity
    {
        public Guid Id { get; set; } = Guid.NewGuid();

        public Guid TenantId { get; set; }

        public Tenant? Tenant { get; set; }

        [Required]
        [MaxLength(20)]
        public string PlanCode { get; set; } = string.Empty;

        [Required]
        [MaxLength(20)]
        public string IncidentCode { get; set; } = string.Empty;

        [Required]
        [MaxLength(20)]
        public string AffectedSystemCode { get; set; } = string.Empty;

        [Required]
        [MaxLength(300)]
        public string RecommendedAction { get; set; } = string.Empty;

        [Required]
        [MaxLength(20)]
        public string Approval { get; set; } = "Pending";

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public DateTime? UpdatedAt { get; set; }
    }
}
