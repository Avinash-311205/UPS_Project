namespace Backend.Modules.OperationalData.DTOs
{
    public class ContinuityPlanResponseDTO
    {
        public string PlanCode { get; set; } = string.Empty;

        public string IncidentCode { get; set; } = string.Empty;

        public string AffectedSystemCode { get; set; } = string.Empty;

        public string RecommendedAction { get; set; } = string.Empty;

        public string Approval { get; set; } = string.Empty;

        public DateTime CreatedAt { get; set; }

        public DateTime? UpdatedAt { get; set; }
    }
}
