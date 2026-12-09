using System.ComponentModel.DataAnnotations;
using Backend.Common.Interfaces;
using Backend.Modules.Tenants.Models;

namespace Backend.Modules.OperationalData.Models
{
    public class TemporaryShipmentRecord : ITenantEntity
    {
        public Guid Id { get; set; } = Guid.NewGuid();

        public Guid TenantId { get; set; }

        public Tenant? Tenant { get; set; }

        [Required]
        [MaxLength(20)]
        public string RecordCode { get; set; } = string.Empty;

        [Required]
        [MaxLength(20)]
        public string ShipmentCode { get; set; } = string.Empty;

        [Required]
        [MaxLength(100)]
        public string Activity { get; set; } = string.Empty;

        [Required]
        [MaxLength(20)]
        public string OperatorCode { get; set; } = string.Empty;

        [Required]
        [MaxLength(20)]
        public string SyncStatus { get; set; } = "Pending";

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
