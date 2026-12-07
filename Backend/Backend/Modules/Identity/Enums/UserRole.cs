namespace Backend.Modules.Identity.Enums
{
    public enum UserRole
    {
        OperationsManager = 1,
        SecurityAdmin = 2,
        HubOperator = 3
    }

    public static class UserRoleExtensions
    {
        public static string ToApiValue(this UserRole role) => role switch
        {
            UserRole.OperationsManager => "operations-manager",
            UserRole.SecurityAdmin => "security-admin",
            UserRole.HubOperator => "hub-operator",
            _ => throw new ArgumentOutOfRangeException(nameof(role), role, "Unknown application role.")
        };

        public static UserRole ParseApiValue(string role) => role switch
        {
            "operations-manager" => UserRole.OperationsManager,
            "security-admin" => UserRole.SecurityAdmin,
            "hub-operator" => UserRole.HubOperator,
            _ => throw new ArgumentException("Select a valid ResilienceX role.", nameof(role))
        };
    }
}
