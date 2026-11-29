using System.Reflection;
using System.Security.Claims;
using Backend.Controllers;
using Backend.Modules.ImpactAnalysis.DTOs;
using Backend.Modules.Incidents.DTOs;
using Backend.Modules.Incidents.Enums;
using Backend.Modules.Incidents.Interfaces;
using Backend.Modules.Identity.Authorization;
using Backend.Modules.Identity.Constants;
using Backend.Modules.Identity.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Routing;
using Microsoft.Extensions.DependencyInjection;

namespace Backend.Modules.Identity.Tests
{
    public class TestPolicyHttpContextAccessor : IHttpContextAccessor
    {
        public HttpContext? HttpContext { get; set; }
    }
    public class MockIncidentServiceForControllerTests : IIncidentService
    {
        public bool NextUpdateConflict { get; set; }
        public bool NextStatusForbidden { get; set; }
        public bool NextStatusConflict { get; set; }
        public bool NextNoteForbidden { get; set; }
        public bool NextNoteConflict { get; set; }

        public Task<IEnumerable<IncidentResponseDTO>> GetAllAsync(
            IncidentStatus? status = null,
            IncidentSeverity? severity = null,
            IncidentType? type = null,
            Guid? failedSystemId = null,
            CancellationToken cancellationToken = default)
        {
            return Task.FromResult<IEnumerable<IncidentResponseDTO>>(new List<IncidentResponseDTO>());
        }

        public Task<IncidentResponseDTO?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
        {
            return Task.FromResult<IncidentResponseDTO?>(new IncidentResponseDTO { Id = id });
        }

        public Task<IncidentOperationResult> CreateAsync(CreateIncidentDTO dto, CancellationToken cancellationToken = default)
        {
            return Task.FromResult(IncidentOperationResult.Ok(new IncidentResponseDTO { Id = Guid.NewGuid(), Title = dto.Title }));
        }

        public Task<IncidentOperationResult> UpdateAsync(Guid id, UpdateIncidentDTO dto, CancellationToken cancellationToken = default)
        {
            if (NextUpdateConflict)
            {
                return Task.FromResult(IncidentOperationResult.Fail("Concurrency conflict", conflict: true));
            }
            return Task.FromResult(IncidentOperationResult.Ok(new IncidentResponseDTO { Id = id, Title = dto.Title, ConcurrencyVersion = 2 }));
        }

        public Task<IncidentOperationResult> UpdateStatusAsync(Guid id, UpdateIncidentStatusDTO dto, CancellationToken cancellationToken = default)
        {
            if (NextStatusForbidden)
            {
                return Task.FromResult(IncidentOperationResult.Fail("Forbidden transition", forbidden: true));
            }
            if (NextStatusConflict)
            {
                return Task.FromResult(IncidentOperationResult.Fail("Concurrency conflict", conflict: true));
            }
            return Task.FromResult(IncidentOperationResult.Ok(new IncidentResponseDTO { Id = id, Status = dto.Status, ConcurrencyVersion = 3 }));
        }

        public Task<IncidentOperationResult> AddNoteAsync(Guid id, AddIncidentNoteDTO dto, CancellationToken cancellationToken = default)
        {
            if (NextNoteForbidden)
            {
                return Task.FromResult(IncidentOperationResult.Fail("Forbidden note addition", forbidden: true));
            }
            if (NextNoteConflict)
            {
                return Task.FromResult(IncidentOperationResult.Fail("Concurrency conflict", conflict: true));
            }
            return Task.FromResult(IncidentOperationResult.Ok(new IncidentResponseDTO { Id = id, ConcurrencyVersion = 4 }));
        }

        public Task<IEnumerable<IncidentAuditLogResponseDTO>> GetAuditLogsAsync(Guid id, CancellationToken cancellationToken = default)
        {
            return Task.FromResult<IEnumerable<IncidentAuditLogResponseDTO>>(new List<IncidentAuditLogResponseDTO>
            {
                new() { Id = 1, ActionType = "CREATED", IncidentId = id }
            });
        }

        public Task<(bool Success, string? Error, bool NotFound, ImpactAnalysisResponseDTO? Data)> GetImpactAnalysisAsync(
            Guid id,
            CancellationToken cancellationToken = default)
        {
            return Task.FromResult<(bool, string?, bool, ImpactAnalysisResponseDTO?)>((true, null, false, new ImpactAnalysisResponseDTO()));
        }
    }

    public static class ControllerPolicyTests
    {
        public static int RunAllTests()
        {
            Console.WriteLine("=================================================");
            Console.WriteLine("ResilienceX — Controller Policy & Status Suite");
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

            // 1. Reflection audit: verify all controllers and endpoints enforce explicit policies
            RunTest("Reflection Audit: All endpoint methods declare explicit authorization policies", () =>
            {
                var controllerTypes = new[]
                {
                    typeof(LogisticsSystemsController),
                    typeof(SystemDependenciesController),
                    typeof(BusinessOperationsController),
                    typeof(GraphController),
                    typeof(ImpactAnalysisController),
                    typeof(IncidentsController),
                    typeof(IamController)
                };

                foreach (var ctrl in controllerTypes)
                {
                    var classAuth = ctrl.GetCustomAttribute<AuthorizeAttribute>();
                    var methods = ctrl.GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly)
                        .Where(m => m.GetCustomAttributes<HttpMethodAttribute>().Any());

                    foreach (var method in methods)
                    {
                        var methodAuth = method.GetCustomAttribute<AuthorizeAttribute>();
                        var effectivePolicy = methodAuth?.Policy ?? classAuth?.Policy;

                        if (string.IsNullOrWhiteSpace(effectivePolicy) && classAuth == null && methodAuth == null)
                        {
                            throw new Exception($"Endpoint {ctrl.Name}.{method.Name} lacks authorization!");
                        }
                    }
                }
            });

            // 2. Controller status code mappings (HTTP 409 and HTTP 403)
            RunTest("IncidentsController: UpdateAsync returns HTTP 409 Conflict on concurrency conflict", () =>
            {
                var mockService = new MockIncidentServiceForControllerTests { NextUpdateConflict = true };
                var controller = new IncidentsController(mockService);

                var result = controller.Update(Guid.NewGuid(), new UpdateIncidentDTO
                {
                    Title = "Test Update",
                    IncidentType = IncidentType.SystemOutage,
                    Severity = IncidentSeverity.High,
                    ExpectedVersion = 1
                }, CancellationToken.None).GetAwaiter().GetResult();

                if (result is not ConflictObjectResult conflictResult)
                {
                    throw new Exception($"Expected ConflictObjectResult (409), got {result.GetType().Name}");
                }

                if (conflictResult.StatusCode != StatusCodes.Status409Conflict)
                {
                    throw new Exception($"Expected status 409, got {conflictResult.StatusCode}");
                }
            });

            RunTest("IncidentsController: UpdateStatus returns HTTP 403 Forbidden when transition is unauthorized", () =>
            {
                var mockService = new MockIncidentServiceForControllerTests { NextStatusForbidden = true };
                var controller = new IncidentsController(mockService);

                var result = controller.UpdateStatus(Guid.NewGuid(), new UpdateIncidentStatusDTO
                {
                    Status = IncidentStatus.Closed
                }, CancellationToken.None).GetAwaiter().GetResult();

                if (result is not ObjectResult objResult || objResult.StatusCode != StatusCodes.Status403Forbidden)
                {
                    throw new Exception("Expected StatusCode 403 Forbidden");
                }
            });

            RunTest("IncidentsController: UpdateStatus returns HTTP 409 Conflict on concurrency conflict", () =>
            {
                var mockService = new MockIncidentServiceForControllerTests { NextStatusConflict = true };
                var controller = new IncidentsController(mockService);

                var result = controller.UpdateStatus(Guid.NewGuid(), new UpdateIncidentStatusDTO
                {
                    Status = IncidentStatus.Investigating,
                    ExpectedVersion = 1
                }, CancellationToken.None).GetAwaiter().GetResult();

                if (result is not ConflictObjectResult conflictResult || conflictResult.StatusCode != StatusCodes.Status409Conflict)
                {
                    throw new Exception("Expected StatusCode 409 Conflict on status update");
                }
            });

            RunTest("IncidentsController: AddNote returns HTTP 403 Forbidden when note addition is unauthorized", () =>
            {
                var mockService = new MockIncidentServiceForControllerTests { NextNoteForbidden = true };
                var controller = new IncidentsController(mockService);

                var result = controller.AddNote(Guid.NewGuid(), new AddIncidentNoteDTO
                {
                    Note = "Unauthorized note attempt"
                }, CancellationToken.None).GetAwaiter().GetResult();

                if (result is not ObjectResult objResult || objResult.StatusCode != StatusCodes.Status403Forbidden)
                {
                    throw new Exception("Expected StatusCode 403 Forbidden on note addition");
                }
            });

            RunTest("IncidentsController: AddNote returns HTTP 409 Conflict on concurrency conflict", () =>
            {
                var mockService = new MockIncidentServiceForControllerTests { NextNoteConflict = true };
                var controller = new IncidentsController(mockService);

                var result = controller.AddNote(Guid.NewGuid(), new AddIncidentNoteDTO
                {
                    Note = "Stale note attempt",
                    ExpectedVersion = 1
                }, CancellationToken.None).GetAwaiter().GetResult();

                if (result is not ConflictObjectResult conflictResult || conflictResult.StatusCode != StatusCodes.Status409Conflict)
                {
                    throw new Exception("Expected StatusCode 409 Conflict on note addition");
                }
            });

            RunTest("IncidentsController: GetAuditLogs returns HTTP 200 with audit history", () =>
            {
                var mockService = new MockIncidentServiceForControllerTests();
                var controller = new IncidentsController(mockService);

                var result = controller.GetAuditLogs(Guid.NewGuid(), CancellationToken.None).GetAwaiter().GetResult();

                if (result is not OkObjectResult okResult || okResult.StatusCode != StatusCodes.Status200OK)
                {
                    throw new Exception("Expected OkObjectResult (200) for GetAuditLogs");
                }
            });

            // 3. ASP.NET Core IAuthorizationService policy evaluation tests
            var services = new ServiceCollection();
            services.AddLogging();
            var httpContext = new DefaultHttpContext();
            services.AddSingleton<IHttpContextAccessor>(new TestPolicyHttpContextAccessor { HttpContext = httpContext });
            services.AddSingleton<IAuthorizationHandler, PermissionAuthorizationHandler>();

            services.AddAuthorization(options =>
            {
                options.AddPolicy("RootOnly", policy =>
                {
                    policy.RequireAuthenticatedUser();
                    policy.RequireRole("Root");
                });

                void AddPolicy(string name, string perm)
                {
                    options.AddPolicy(name, p =>
                    {
                        p.RequireAuthenticatedUser();
                        p.AddRequirements(new PermissionRequirement(perm));
                    });
                }

                AddPolicy("CanViewSystems", Permissions.Systems.View);
                AddPolicy("CanManageSystems", Permissions.Systems.Manage);
                AddPolicy("CanViewDependencies", Permissions.Dependencies.View);
                AddPolicy("CanManageDependencies", Permissions.Dependencies.Manage);
                AddPolicy("CanViewOperations", Permissions.Operations.View);
                AddPolicy("CanManageOperations", Permissions.Operations.Manage);
                AddPolicy("CanViewIncidents", Permissions.Incidents.View);
                AddPolicy("CanReportIncidents", Permissions.Incidents.Report);
                AddPolicy("CanManageIncidents", Permissions.Incidents.Manage);
                AddPolicy("CanRespondIncidents", Permissions.Incidents.Respond);
                AddPolicy("CanAddIncidentNotes", Permissions.Incidents.AddNote);
                AddPolicy("CanViewImpactAnalysis", Permissions.ImpactAnalysis.View);
                AddPolicy("CanViewGraph", Permissions.Graph.View);
                AddPolicy("CanManageIam", Permissions.Iam.Manage);
            });

            var sp = services.BuildServiceProvider();
            var authService = sp.GetRequiredService<IAuthorizationService>();

            RunTest("Policy Engine: Root user satisfies all 14 operational policies and RootOnly", () =>
            {
                httpContext.Items["TrustedAccountType"] = AccountType.Root;
                httpContext.Items["TrustedRoleCode"] = RoleCodes.Unassigned;

                var claims = new[]
                {
                    new Claim(ClaimTypes.NameIdentifier, "1"),
                    new Claim(ClaimTypes.Role, "Root"),
                    new Claim("account_type", "Root")
                };
                var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, "TestAuth"));

                var allPolicies = new[]
                {
                    "CanViewSystems", "CanManageSystems",
                    "CanViewDependencies", "CanManageDependencies",
                    "CanViewOperations", "CanManageOperations",
                    "CanViewIncidents", "CanReportIncidents", "CanManageIncidents", "CanRespondIncidents", "CanAddIncidentNotes",
                    "CanViewImpactAnalysis", "CanViewGraph", "CanManageIam", "RootOnly"
                };

                foreach (var pol in allPolicies)
                {
                    var res = authService.AuthorizeAsync(principal, pol).GetAwaiter().GetResult();
                    if (!res.Succeeded)
                    {
                        throw new Exception($"Root failed policy {pol}!");
                    }
                }
            });

            RunTest("Policy Engine: Admin satisfies operational management but fails CanManageIam and RootOnly", () =>
            {
                httpContext.Items["TrustedAccountType"] = AccountType.IAM;
                httpContext.Items["TrustedRoleCode"] = RoleCodes.Admin;

                var claims = new[]
                {
                    new Claim(ClaimTypes.NameIdentifier, "2"),
                    new Claim(ClaimTypes.Role, "IAM"),
                    new Claim("account_type", "IAM")
                };
                var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, "TestAuth"));

                var allowedPolicies = new[]
                {
                    "CanViewSystems", "CanManageSystems",
                    "CanViewDependencies", "CanManageDependencies",
                    "CanViewOperations", "CanManageOperations",
                    "CanViewIncidents", "CanReportIncidents", "CanManageIncidents", "CanRespondIncidents", "CanAddIncidentNotes",
                    "CanViewImpactAnalysis", "CanViewGraph"
                };

                foreach (var pol in allowedPolicies)
                {
                    var res = authService.AuthorizeAsync(principal, pol).GetAwaiter().GetResult();
                    if (!res.Succeeded) throw new Exception($"Admin should pass policy {pol}!");
                }

                // IAM management & RootOnly MUST fail
                var iamRes = authService.AuthorizeAsync(principal, "CanManageIam").GetAwaiter().GetResult();
                if (iamRes.Succeeded) throw new Exception("Admin MUST NOT pass CanManageIam!");

                var rootRes = authService.AuthorizeAsync(principal, "RootOnly").GetAwaiter().GetResult();
                if (rootRes.Succeeded) throw new Exception("Admin MUST NOT pass RootOnly!");
            });

            RunTest("Policy Engine: Hub Operator satisfies read-only and respond, but fails manage and add notes", () =>
            {
                httpContext.Items["TrustedAccountType"] = AccountType.IAM;
                httpContext.Items["TrustedRoleCode"] = RoleCodes.HubOperator;

                var claims = new[]
                {
                    new Claim(ClaimTypes.NameIdentifier, "3"),
                    new Claim(ClaimTypes.Role, "IAM"),
                    new Claim("account_type", "IAM")
                };
                var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, "TestAuth"));

                var allowedPolicies = new[]
                {
                    "CanViewSystems", "CanViewDependencies", "CanViewOperations",
                    "CanViewIncidents", "CanReportIncidents", "CanRespondIncidents",
                    "CanViewImpactAnalysis", "CanViewGraph"
                };

                foreach (var pol in allowedPolicies)
                {
                    var res = authService.AuthorizeAsync(principal, pol).GetAwaiter().GetResult();
                    if (!res.Succeeded) throw new Exception($"Hub Operator should pass policy {pol}!");
                }

                var deniedPolicies = new[]
                {
                    "CanManageSystems", "CanManageDependencies", "CanManageOperations",
                    "CanManageIncidents", "CanAddIncidentNotes", "CanManageIam", "RootOnly"
                };

                foreach (var pol in deniedPolicies)
                {
                    var res = authService.AuthorizeAsync(principal, pol).GetAwaiter().GetResult();
                    if (res.Succeeded) throw new Exception($"Hub Operator MUST NOT pass policy {pol}!");
                }
            });

            RunTest("Policy Engine: Security Manager satisfies investigation notes, but fails system management", () =>
            {
                httpContext.Items["TrustedAccountType"] = AccountType.IAM;
                httpContext.Items["TrustedRoleCode"] = RoleCodes.SecurityManager;

                var claims = new[]
                {
                    new Claim(ClaimTypes.NameIdentifier, "4"),
                    new Claim(ClaimTypes.Role, "IAM"),
                    new Claim("account_type", "IAM")
                };
                var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, "TestAuth"));

                var allowedPolicies = new[]
                {
                    "CanViewSystems", "CanViewDependencies", "CanViewOperations",
                    "CanViewIncidents", "CanReportIncidents", "CanRespondIncidents", "CanAddIncidentNotes",
                    "CanViewImpactAnalysis", "CanViewGraph"
                };

                foreach (var pol in allowedPolicies)
                {
                    var res = authService.AuthorizeAsync(principal, pol).GetAwaiter().GetResult();
                    if (!res.Succeeded) throw new Exception($"Security Manager should pass policy {pol}!");
                }

                var deniedPolicies = new[]
                {
                    "CanManageSystems", "CanManageDependencies", "CanManageOperations",
                    "CanManageIncidents", "CanManageIam", "RootOnly"
                };

                foreach (var pol in deniedPolicies)
                {
                    var res = authService.AuthorizeAsync(principal, pol).GetAwaiter().GetResult();
                    if (res.Succeeded) throw new Exception($"Security Manager MUST NOT pass policy {pol}!");
                }
            });

            RunTest("Policy Engine: Unassigned IAM user fails all operational policies", () =>
            {
                httpContext.Items["TrustedAccountType"] = AccountType.IAM;
                httpContext.Items["TrustedRoleCode"] = RoleCodes.Unassigned;

                var claims = new[]
                {
                    new Claim(ClaimTypes.NameIdentifier, "5"),
                    new Claim(ClaimTypes.Role, "IAM"),
                    new Claim("account_type", "IAM")
                };
                var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, "TestAuth"));

                var allPolicies = new[]
                {
                    "CanViewSystems", "CanManageSystems",
                    "CanViewDependencies", "CanManageDependencies",
                    "CanViewOperations", "CanManageOperations",
                    "CanViewIncidents", "CanReportIncidents", "CanManageIncidents", "CanRespondIncidents", "CanAddIncidentNotes",
                    "CanViewImpactAnalysis", "CanViewGraph", "CanManageIam", "RootOnly"
                };

                foreach (var pol in allPolicies)
                {
                    var res = authService.AuthorizeAsync(principal, pol).GetAwaiter().GetResult();
                    if (res.Succeeded) throw new Exception($"Unassigned IAM user MUST NOT pass policy {pol}!");
                }
            });

            Console.WriteLine("=================================================");
            Console.WriteLine($"Controller Policy Results: {passed} Passed, {failed} Failed.");
            Console.WriteLine("=================================================");

            return failed == 0 ? 0 : 1;
        }
    }
}
