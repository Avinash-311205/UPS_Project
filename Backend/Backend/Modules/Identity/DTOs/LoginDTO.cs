using System.ComponentModel.DataAnnotations;

namespace Backend.Modules.Identity.DTOs
{
    public class LoginDTO
    {
        [Required]
        [MaxLength(254)]
        public string Email { get; set; } = string.Empty;

        [Required]
        public string Password { get; set; } = string.Empty;
    }
}
