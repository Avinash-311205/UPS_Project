using System.Security.Claims;
using Backend.Modules.Identity.Constants;
using Backend.Modules.Identity.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;

namespace Backend.Modules.Identity.Authorization
{
    public class PermissionAuthorizationHandler : AuthorizationHandler<PermissionRequirement>
    {
        private readonly IHttpContextAccessor _httpContextAccessor;

        public PermissionAuthorizationHandler(IHttpContextAccessor httpContextAccessor)
        {
            _httpContextAccessor = httpContextAccessor;
        }

        protected override Task HandleRequirementAsync(
            AuthorizationHandlerContext context,
            PermissionRequirement requirement)
        {
            // Unauthenticated callers fail immediately
            if (context.User?.Identity?.IsAuthenticated != true)
            {
                return Task.CompletedTask;
            }

            var httpContext = _httpContextAccessor.HttpContext;

            // Retrieve trusted identity state stored by OnTokenValidated
            var trustedAccountTypeObj = httpContext?.Items["TrustedAccountType"];
            var trustedRoleCode = httpContext?.Items["TrustedRoleCode"] as string;

            AccountType accountType;
            if (trustedAccountTypeObj is AccountType at)
            {
                accountType = at;
            }
            else
            {
                // Fallback check against verified claims if HttpContext.Items is not set (e.g. testing)
                var accountTypeClaim = context.User.FindFirst("account_type")?.Value;
                if (!Enum.TryParse(accountTypeClaim, out accountType))
                {
                    // Fail closed
                    return Task.CompletedTask;
                }
            }

            // 1. Root account receives all operational permissions within its tenant partition
            if (accountType == AccountType.Root)
            {
                context.Succeed(requirement);
                return Task.CompletedTask;
            }

            // 2. IAM accounts must be evaluated against their trusted operational role
            if (accountType == AccountType.IAM)
            {
                // If IAM user has no operational role assigned (or Unassigned), zero permissions
                if (string.IsNullOrWhiteSpace(trustedRoleCode) || trustedRoleCode == RoleCodes.Unassigned)
                {
                    // Fail closed
                    return Task.CompletedTask;
                }

                // IAM users NEVER receive IAM management permissions (RootOnly)
                if (requirement.Permission == Permissions.Iam.Manage)
                {
                    return Task.CompletedTask;
                }

                // Check in-memory catalog
                if (RolePermissionCatalog.HasPermission(trustedRoleCode, requirement.Permission))
                {
                    context.Succeed(requirement);
                }

                return Task.CompletedTask;
            }

            // Unknown account type fails closed
            return Task.CompletedTask;
        }
    }
}
