namespace Backend.Modules.Identity.Constants
{
    public static class RoleCodes
    {
        public const string Admin = "ADMIN";
        public const string HubOperator = "HUB_OPERATOR";
        public const string SecurityManager = "SECURITY_MANAGER";
        public const string Unassigned = "UNASSIGNED";

        public static readonly IReadOnlySet<string> AllOperationalRoleCodes = new HashSet<string>
        {
            Admin,
            HubOperator,
            SecurityManager
        };

        public static bool IsValidOperationalRole(string? roleCode)
        {
            return !string.IsNullOrWhiteSpace(roleCode) && AllOperationalRoleCodes.Contains(roleCode.Trim().ToUpperInvariant());
        }
    }
}
