using System.ComponentModel.DataAnnotations;
using Backend.Common.Interfaces;
using Backend.Modules.Identity.Models;
using Backend.Modules.Tenants.Models;

namespace Backend.Modules.Incidents.Models
{
    public class IncidentAuditLog : ITenantEntity
    {
        [Key]
        public long Id { get; set; }

        [Required]
        public Guid TenantId { get; set; }

        public Tenant? Tenant { get; set; }

        [Required]
        public Guid IncidentId { get; set; }

        public Incident? Incident { get; set; }

        [Required]
        public int ActorUserId { get; set; }

        public User? ActorUser { get; set; }

        [Required]
        [MaxLength(50)]
        public string ActionType { get; set; } = string.Empty;

        [MaxLength(50)]
        public string? OldStatus { get; set; }

        [MaxLength(50)]
        public string? NewStatus { get; set; }

        [MaxLength(50)]
        public string? OldSeverity { get; set; }

        [MaxLength(50)]
        public string? NewSeverity { get; set; }

        [MaxLength(2000)]
        public string? Notes { get; set; }

        public DateTime TimestampUtc { get; set; } = DateTime.UtcNow;
    }
}
