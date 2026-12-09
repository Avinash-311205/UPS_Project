namespace Backend.Modules.OperationalData.DTOs
{
    public class ShipmentRecordResponseDTO
    {
        public string ShipmentCode { get; set; } = string.Empty;

        public string Origin { get; set; } = string.Empty;

        public string Destination { get; set; } = string.Empty;

        public string Vehicle { get; set; } = string.Empty;

        public string Status { get; set; } = string.Empty;

        public string Priority { get; set; } = string.Empty;
    }
}
