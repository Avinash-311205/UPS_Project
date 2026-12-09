namespace Backend.Modules.OperationalData.DTOs
{
    public class AttackSimulationResultResponseDTO
    {
        public string TestCode { get; set; } = string.Empty;

        public string Scenario { get; set; } = string.Empty;

        public string TargetSystemCode { get; set; } = string.Empty;

        public string DetectionResult { get; set; } = string.Empty;

        public string ContinuityResult { get; set; } = string.Empty;
    }
}
