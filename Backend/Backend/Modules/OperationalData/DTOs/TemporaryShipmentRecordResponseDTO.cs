namespace Backend.Modules.OperationalData.DTOs
{
    public class TemporaryShipmentRecordResponseDTO
    {
        public string RecordCode { get; set; } = string.Empty;

        public string ShipmentCode { get; set; } = string.Empty;

        public string Activity { get; set; } = string.Empty;

        public string OperatorCode { get; set; } = string.Empty;

        public string SyncStatus { get; set; } = string.Empty;

        public DateTime CreatedAt { get; set; }
    }
}
