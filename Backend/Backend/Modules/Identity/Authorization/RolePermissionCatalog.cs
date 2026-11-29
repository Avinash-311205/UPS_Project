using System.Collections.Immutable;
using Backend.Modules.Identity.Constants;

namespace Backend.Modules.Identity.Authorization
{
    public static class RolePermissionCatalog
    {
        private static readonly IReadOnlyDictionary<string, IReadOnlySet<string>> PermissionsByRole =
            new Dictionary<string, IReadOnlySet<string>>(StringComparer.OrdinalIgnoreCase)
            {
                [RoleCodes.Admin] = new HashSet<string>
                {
                    Permissions.Systems.View,
                    Permissions.Systems.Manage,
                    Permissions.Dependencies.View,
                    Permissions.Dependencies.Manage,
                    Permissions.Operations.View,
                    Permissions.Operations.Manage,
                    Permissions.Incidents.View,
                    Permissions.Incidents.Report,
                    Permissions.Incidents.Manage,
                    Permissions.Incidents.Respond,
                    Permissions.Incidents.AddNote,
                    Permissions.ImpactAnalysis.View,
                    Permissions.Graph.View
                },
                [RoleCodes.HubOperator] = new HashSet<string>
                {
                    Permissions.Systems.View,
                    Permissions.Dependencies.View,
                    Permissions.Operations.View,
                    Permissions.Incidents.View,
                    Permissions.Incidents.Report,
                    Permissions.Incidents.Respond,
                    Permissions.ImpactAnalysis.View,
                    Permissions.Graph.View
                },
                [RoleCodes.SecurityManager] = new HashSet<string>
                {
                    Permissions.Systems.View,
                    Permissions.Dependencies.View,
                    Permissions.Operations.View,
                    Permissions.Incidents.View,
                    Permissions.Incidents.Report,
                    Permissions.Incidents.Respond,
                    Permissions.Incidents.AddNote,
                    Permissions.ImpactAnalysis.View,
                    Permissions.Graph.View
                },
                [RoleCodes.Unassigned] = ImmutableHashSet<string>.Empty
            };

        public static bool HasPermission(string? roleCode, string permission)
        {
            if (string.IsNullOrWhiteSpace(roleCode) || string.IsNullOrWhiteSpace(permission))
            {
                return false;
            }

            if (PermissionsByRole.TryGetValue(roleCode.Trim(), out var permissions))
            {
                return permissions.Contains(permission);
            }

            // Unknown or unmapped role codes fail closed
            return false;
        }

        public static IReadOnlySet<string> GetPermissions(string? roleCode)
        {
            if (!string.IsNullOrWhiteSpace(roleCode) && PermissionsByRole.TryGetValue(roleCode.Trim(), out var perms))
            {
                return perms;
            }

            return ImmutableHashSet<string>.Empty;
        }
    }
}
