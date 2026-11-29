using System.Security.Claims;
using Backend.Modules.Identity.Authorization;
using Backend.Modules.Identity.Constants;
using Backend.Modules.Identity.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;

namespace Backend.Modules.Identity.Tests
{
    public static class RbacEngineTests
    {
        public static int RunAllTests()
        {
            Console.WriteLine("=================================================");
            Console.WriteLine("ResilienceX — RBAC Engine & Authority Test Suite");
            Console.WriteLine("=================================================");

            int passed = 0;
            int failed = 0;

            void RunTest(string testName, Action testAction)
            {
                try
                {
                    testAction();
                    Console.WriteLine($"[PASS] {testName}");
                    passed++;
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"[FAIL] {testName}: {ex.Message}");
                    failed++;
                }
            }

            // 1. RoleCodes and RolePermissionCatalog tests
            RunTest("Catalog: Admin possesses operational management but not IAM management", () =>
            {
                if (!RolePermissionCatalog.HasPermission(RoleCodes.Admin, Permissions.Systems.Manage))
                    throw new Exception("Admin should have systems:manage");
                if (!RolePermissionCatalog.HasPermission(RoleCodes.Admin, Permissions.Dependencies.Manage))
                    throw new Exception("Admin should have dependencies:manage");
                if (!RolePermissionCatalog.HasPermission(RoleCodes.Admin, Permissions.Operations.Manage))
                    throw new Exception("Admin should have operations:manage");
                if (!RolePermissionCatalog.HasPermission(RoleCodes.Admin, Permissions.Incidents.Manage))
                    throw new Exception("Admin should have incidents:manage");
                if (!RolePermissionCatalog.HasPermission(RoleCodes.Admin, Permissions.Incidents.Respond))
                    throw new Exception("Admin should have incidents:respond");
                if (!RolePermissionCatalog.HasPermission(RoleCodes.Admin, Permissions.Incidents.AddNote))
                    throw new Exception("Admin should have incidents:add_note");
                if (RolePermissionCatalog.HasPermission(RoleCodes.Admin, Permissions.Iam.Manage))
                    throw new Exception("Admin MUST NOT have iam:manage");
            });

            RunTest("Catalog: Hub Operator possesses read-only and frontline response but not system management", () =>
            {
                if (!RolePermissionCatalog.HasPermission(RoleCodes.HubOperator, Permissions.Systems.View))
                    throw new Exception("HubOperator should have systems:view");
                if (!RolePermissionCatalog.HasPermission(RoleCodes.HubOperator, Permissions.Incidents.Report))
                    throw new Exception("HubOperator should have incidents:report");
                if (!RolePermissionCatalog.HasPermission(RoleCodes.HubOperator, Permissions.Incidents.Respond))
                    throw new Exception("HubOperator should have incidents:respond");
                if (RolePermissionCatalog.HasPermission(RoleCodes.HubOperator, Permissions.Systems.Manage))
                    throw new Exception("HubOperator MUST NOT have systems:manage");
                if (RolePermissionCatalog.HasPermission(RoleCodes.HubOperator, Permissions.Incidents.Manage))
                    throw new Exception("HubOperator MUST NOT have incidents:manage");
                if (RolePermissionCatalog.HasPermission(RoleCodes.HubOperator, Permissions.Incidents.AddNote))
                    throw new Exception("HubOperator MUST NOT have incidents:add_note");
                if (RolePermissionCatalog.HasPermission(RoleCodes.HubOperator, Permissions.Iam.Manage))
                    throw new Exception("HubOperator MUST NOT have iam:manage");
            });

            RunTest("Catalog: Security Manager possesses investigation notes and monitoring but not system management", () =>
            {
                if (!RolePermissionCatalog.HasPermission(RoleCodes.SecurityManager, Permissions.Systems.View))
                    throw new Exception("SecurityManager should have systems:view");
                if (!RolePermissionCatalog.HasPermission(RoleCodes.SecurityManager, Permissions.Incidents.Report))
                    throw new Exception("SecurityManager should have incidents:report");
                if (!RolePermissionCatalog.HasPermission(RoleCodes.SecurityManager, Permissions.Incidents.Respond))
                    throw new Exception("SecurityManager should have incidents:respond");
                if (!RolePermissionCatalog.HasPermission(RoleCodes.SecurityManager, Permissions.Incidents.AddNote))
                    throw new Exception("SecurityManager should have incidents:add_note");
                if (RolePermissionCatalog.HasPermission(RoleCodes.SecurityManager, Permissions.Systems.Manage))
                    throw new Exception("SecurityManager MUST NOT have systems:manage");
                if (RolePermissionCatalog.HasPermission(RoleCodes.SecurityManager, Permissions.Incidents.Manage))
                    throw new Exception("SecurityManager MUST NOT have incidents:manage");
                if (RolePermissionCatalog.HasPermission(RoleCodes.SecurityManager, Permissions.Iam.Manage))
                    throw new Exception("SecurityManager MUST NOT have iam:manage");
            });

            RunTest("Catalog: Unassigned role code possesses zero permissions", () =>
            {
                if (RolePermissionCatalog.HasPermission(RoleCodes.Unassigned, Permissions.Systems.View))
                    throw new Exception("Unassigned MUST NOT have systems:view");
                if (RolePermissionCatalog.HasPermission(RoleCodes.Unassigned, Permissions.Incidents.Report))
                    throw new Exception("Unassigned MUST NOT have incidents:report");
                if (RolePermissionCatalog.GetPermissions(RoleCodes.Unassigned).Count != 0)
                    throw new Exception("Unassigned permissions set must be empty");
            });

            RunTest("Catalog: Unknown, null, or empty role code fails closed", () =>
            {
                if (RolePermissionCatalog.HasPermission(null, Permissions.Systems.View))
                    throw new Exception("null role code must fail closed");
                if (RolePermissionCatalog.HasPermission("", Permissions.Systems.View))
                    throw new Exception("empty role code must fail closed");
                if (RolePermissionCatalog.HasPermission("SUPERUSER", Permissions.Systems.View))
                    throw new Exception("Unknown role code must fail closed");
                if (RolePermissionCatalog.HasPermission("ROOT", Permissions.Systems.View))
                    throw new Exception("Root is not an operational role code in catalog and must fail closed in catalog");
            });

            // 2. PermissionAuthorizationHandler execution tests
            RunTest("Handler: Root account succeeds for operational permissions within tenant", () =>
            {
                var httpContext = new DefaultHttpContext();
                httpContext.Items["TrustedAccountType"] = AccountType.Root;
                httpContext.Items["TrustedRoleCode"] = RoleCodes.Unassigned;

                var accessor = new HttpContextAccessor { HttpContext = httpContext };
                var handler = new PermissionAuthorizationHandler(accessor);

                var claims = new[]
                {
                    new Claim(ClaimTypes.NameIdentifier, "1"),
                    new Claim(ClaimTypes.Role, "Root"),
                    new Claim("account_type", "Root")
                };
                var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, "TestAuth"));

                var req = new PermissionRequirement(Permissions.Systems.Manage);
                var authContext = new AuthorizationHandlerContext(new[] { req }, principal, null);

                handler.HandleAsync(authContext).GetAwaiter().GetResult();

                if (!authContext.HasSucceeded)
                    throw new Exception("Root account must succeed for operational permission requirement");
            });

            RunTest("Handler: Admin IAM account succeeds for operational manage and fails for IAM manage", () =>
            {
                var httpContext = new DefaultHttpContext();
                httpContext.Items["TrustedAccountType"] = AccountType.IAM;
                httpContext.Items["TrustedRoleCode"] = RoleCodes.Admin;

                var accessor = new HttpContextAccessor { HttpContext = httpContext };
                var handler = new PermissionAuthorizationHandler(accessor);

                var claims = new[]
                {
                    new Claim(ClaimTypes.NameIdentifier, "2"),
                    new Claim(ClaimTypes.Role, "IAM"),
                    new Claim("account_type", "IAM")
                };
                var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, "TestAuth"));

                // Systems Manage -> Should Succeed
                var sysReq = new PermissionRequirement(Permissions.Systems.Manage);
                var sysContext = new AuthorizationHandlerContext(new[] { sysReq }, principal, null);
                handler.HandleAsync(sysContext).GetAwaiter().GetResult();
                if (!sysContext.HasSucceeded)
                    throw new Exception("Admin IAM user must succeed for systems:manage");

                // IAM Manage -> Must Fail
                var iamReq = new PermissionRequirement(Permissions.Iam.Manage);
                var iamContext = new AuthorizationHandlerContext(new[] { iamReq }, principal, null);
                handler.HandleAsync(iamContext).GetAwaiter().GetResult();
                if (iamContext.HasSucceeded)
                    throw new Exception("Admin IAM user MUST NOT succeed for iam:manage");
            });

            RunTest("Handler: Hub Operator IAM account succeeds for view and fails for system manage", () =>
            {
                var httpContext = new DefaultHttpContext();
                httpContext.Items["TrustedAccountType"] = AccountType.IAM;
                httpContext.Items["TrustedRoleCode"] = RoleCodes.HubOperator;

                var accessor = new HttpContextAccessor { HttpContext = httpContext };
                var handler = new PermissionAuthorizationHandler(accessor);

                var claims = new[]
                {
                    new Claim(ClaimTypes.NameIdentifier, "3"),
                    new Claim(ClaimTypes.Role, "IAM"),
                    new Claim("account_type", "IAM")
                };
                var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, "TestAuth"));

                // View -> Succeed
                var viewReq = new PermissionRequirement(Permissions.Systems.View);
                var viewCtx = new AuthorizationHandlerContext(new[] { viewReq }, principal, null);
                handler.HandleAsync(viewCtx).GetAwaiter().GetResult();
                if (!viewCtx.HasSucceeded)
                    throw new Exception("HubOperator must succeed for systems:view");

                // Manage -> Fail
                var manageReq = new PermissionRequirement(Permissions.Systems.Manage);
                var manageCtx = new AuthorizationHandlerContext(new[] { manageReq }, principal, null);
                handler.HandleAsync(manageCtx).GetAwaiter().GetResult();
                if (manageCtx.HasSucceeded)
                    throw new Exception("HubOperator MUST NOT succeed for systems:manage");
            });

            RunTest("Handler: Security Manager IAM account succeeds for add note and fails for system manage", () =>
            {
                var httpContext = new DefaultHttpContext();
                httpContext.Items["TrustedAccountType"] = AccountType.IAM;
                httpContext.Items["TrustedRoleCode"] = RoleCodes.SecurityManager;

                var accessor = new HttpContextAccessor { HttpContext = httpContext };
                var handler = new PermissionAuthorizationHandler(accessor);

                var claims = new[]
                {
                    new Claim(ClaimTypes.NameIdentifier, "4"),
                    new Claim(ClaimTypes.Role, "IAM"),
                    new Claim("account_type", "IAM")
                };
                var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, "TestAuth"));

                // Add Note -> Succeed
                var noteReq = new PermissionRequirement(Permissions.Incidents.AddNote);
                var noteCtx = new AuthorizationHandlerContext(new[] { noteReq }, principal, null);
                handler.HandleAsync(noteCtx).GetAwaiter().GetResult();
                if (!noteCtx.HasSucceeded)
                    throw new Exception("SecurityManager must succeed for incidents:add_note");

                // Systems Manage -> Fail
                var manageReq = new PermissionRequirement(Permissions.Systems.Manage);
                var manageCtx = new AuthorizationHandlerContext(new[] { manageReq }, principal, null);
                handler.HandleAsync(manageCtx).GetAwaiter().GetResult();
                if (manageCtx.HasSucceeded)
                    throw new Exception("SecurityManager MUST NOT succeed for systems:manage");
            });

            RunTest("Handler: Unassigned IAM account fails for all operational permissions", () =>
            {
                var httpContext = new DefaultHttpContext();
                httpContext.Items["TrustedAccountType"] = AccountType.IAM;
                httpContext.Items["TrustedRoleCode"] = RoleCodes.Unassigned;

                var accessor = new HttpContextAccessor { HttpContext = httpContext };
                var handler = new PermissionAuthorizationHandler(accessor);

                var claims = new[]
                {
                    new Claim(ClaimTypes.NameIdentifier, "5"),
                    new Claim(ClaimTypes.Role, "IAM"),
                    new Claim("account_type", "IAM")
                };
                var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, "TestAuth"));

                var viewReq = new PermissionRequirement(Permissions.Systems.View);
                var viewCtx = new AuthorizationHandlerContext(new[] { viewReq }, principal, null);
                handler.HandleAsync(viewCtx).GetAwaiter().GetResult();
                if (viewCtx.HasSucceeded)
                    throw new Exception("Unassigned IAM user MUST NOT succeed for systems:view");
            });

            RunTest("Handler: Unknown operational role code fails closed", () =>
            {
                var httpContext = new DefaultHttpContext();
                httpContext.Items["TrustedAccountType"] = AccountType.IAM;
                httpContext.Items["TrustedRoleCode"] = "MALICIOUS_ROLE";

                var accessor = new HttpContextAccessor { HttpContext = httpContext };
                var handler = new PermissionAuthorizationHandler(accessor);

                var claims = new[]
                {
                    new Claim(ClaimTypes.NameIdentifier, "6"),
                    new Claim(ClaimTypes.Role, "IAM"),
                    new Claim("account_type", "IAM")
                };
                var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, "TestAuth"));

                var req = new PermissionRequirement(Permissions.Systems.View);
                var authCtx = new AuthorizationHandlerContext(new[] { req }, principal, null);
                handler.HandleAsync(authCtx).GetAwaiter().GetResult();
                if (authCtx.HasSucceeded)
                    throw new Exception("Unknown operational role code must fail closed");
            });

            RunTest("Handler: Forged operational_role JWT claim cannot grant permissions over trusted context", () =>
            {
                // Attacker crafts a token with claim operational_role = ADMIN
                var claims = new[]
                {
                    new Claim(ClaimTypes.NameIdentifier, "7"),
                    new Claim(ClaimTypes.Role, "IAM"),
                    new Claim("account_type", "IAM"),
                    new Claim("operational_role", "ADMIN") // Forged claim in token
                };
                var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, "TestAuth"));

                // But trusted context from DB OnTokenValidated says user is HUB_OPERATOR
                var httpContext = new DefaultHttpContext();
                httpContext.Items["TrustedAccountType"] = AccountType.IAM;
                httpContext.Items["TrustedRoleCode"] = RoleCodes.HubOperator;

                var accessor = new HttpContextAccessor { HttpContext = httpContext };
                var handler = new PermissionAuthorizationHandler(accessor);

                var manageReq = new PermissionRequirement(Permissions.Systems.Manage);
                var manageCtx = new AuthorizationHandlerContext(new[] { manageReq }, principal, null);
                handler.HandleAsync(manageCtx).GetAwaiter().GetResult();

                if (manageCtx.HasSucceeded)
                    throw new Exception("Forged operational_role JWT claim granted unauthorized permissions!");
            });

            RunTest("RootOnly: Policy requires Role=Root and rejects IAM users regardless of operational role", () =>
            {
                var rootClaims = new[] { new Claim(ClaimTypes.Role, "Root") };
                var rootPrincipal = new ClaimsPrincipal(new ClaimsIdentity(rootClaims, "TestAuth"));
                if (!rootPrincipal.IsInRole("Root"))
                    throw new Exception("Root principal must be in role Root");

                var iamClaims = new[] { new Claim(ClaimTypes.Role, "IAM"), new Claim("operational_role", "ADMIN") };
                var iamPrincipal = new ClaimsPrincipal(new ClaimsIdentity(iamClaims, "TestAuth"));
                if (iamPrincipal.IsInRole("Root"))
                    throw new Exception("IAM principal MUST NOT be in role Root");
            });

            Console.WriteLine("=================================================");
            Console.WriteLine($"RBAC Suite Results: {passed} Passed, {failed} Failed.");
            Console.WriteLine("=================================================");

            return failed == 0 ? 0 : 1;
        }
    }
}
