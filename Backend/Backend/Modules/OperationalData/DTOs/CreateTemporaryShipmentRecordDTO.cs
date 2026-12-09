using System.ComponentModel.DataAnnotations;

namespace Backend.Modules.OperationalData.DTOs
{
    public class CreateTemporaryShipmentRecordDTO
    {
        [Required]
        [MaxLength(20)]
        public string ShipmentCode { get; set; } = string.Empty;

        [Required]
        [MaxLength(100)]
        public string Activity { get; set; } = string.Empty;
    }
}
