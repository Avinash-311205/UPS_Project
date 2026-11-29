namespace Backend.Modules.Incidents.DTOs
{
    public class IncidentAuditLogResponseDTO
    {
        public long Id { get; set; }
        public Guid TenantId { get; set; }
        public Guid IncidentId { get; set; }
        public int ActorUserId { get; set; }
        public string ActorEmail { get; set; } = string.Empty;
        public string ActionType { get; set; } = string.Empty;
        public string? OldStatus { get; set; }
        public string? NewStatus { get; set; }
        public string? OldSeverity { get; set; }
        public string? NewSeverity { get; set; }
        public string? Notes { get; set; }
        public DateTime TimestampUtc { get; set; }
    }
}
