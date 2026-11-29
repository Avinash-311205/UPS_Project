using System.ComponentModel.DataAnnotations;

namespace Backend.Modules.Incidents.DTOs
{
    public class AddIncidentNoteDTO
    {
        [Required(ErrorMessage = "Note content is required.")]
        [MaxLength(2000, ErrorMessage = "Note cannot exceed 2000 characters.")]
        public string Note { get; set; } = string.Empty;

        public int? ExpectedVersion { get; set; }
    }
}
