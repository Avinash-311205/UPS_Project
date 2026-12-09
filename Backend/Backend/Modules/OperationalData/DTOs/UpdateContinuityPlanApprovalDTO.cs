using System.ComponentModel.DataAnnotations;

namespace Backend.Modules.OperationalData.DTOs
{
    public class UpdateContinuityPlanApprovalDTO
    {
        [Required]
        public string Approval { get; set; } = string.Empty;
    }
}
