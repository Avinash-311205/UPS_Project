namespace Backend.Modules.IAM.DTOs
{
    public class RoleResponseDTO
    {
        public int Id { get; set; }

        public string Name { get; set; } = string.Empty;

        public string NormalizedName { get; set; } = string.Empty;

        public string RoleCode => NormalizedName;

        public string? Description { get; set; }
    }
}
