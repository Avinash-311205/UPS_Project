using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text.Json;
using System.Text.RegularExpressions;
using Backend.Common.Responses;
using Backend.Controllers;
using Backend.Infrastructure.Persistence;
using Backend.Modules.Graph.Services;
using Backend.Modules.Identity.DTOs;
using Backend.Modules.Identity.Enums;
using Backend.Modules.Identity.Interfaces;
using Backend.Modules.Identity.Models;
using Backend.Modules.Identity.Services;
using Backend.Modules.Incidents.DTOs;
using Backend.Modules.Incidents.Enums;
using Backend.Modules.Incidents.Models;
using Backend.Modules.Incidents.Services;
using Backend.Modules.Incidents.Tests;
using Backend.Modules.ImpactAnalysis.Tests;
using Backend.Modules.Operations.DTOs;
using Backend.Modules.Operations.Enums;
using Backend.Modules.Operations.Models;
using Backend.Modules.Operations.Services;
using Backend.Modules.Operations.Tests;
using Backend.Modules.Systems.DTOs;
using Backend.Modules.Systems.Enums;
using Backend.Modules.Systems.Models;
using Backend.Modules.Systems.Services;
using Backend.Modules.Systems.Tests;
using Backend.Modules.Tenants.Interfaces;
using Backend.Modules.Tenants.Models;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Cors.Infrastructure;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Backend.Modules.OperationalData.Tests
{
    internal sealed class RegressionTenantContext : ITenantContext
    {
        public Guid? TenantId { get; set; }
        public bool HasTenant => TenantId.HasValue;
    }

    internal sealed class InMemoryUserRepository : IUserRepository
    {
        private readonly List<User> _users = new();
        private int _nextId = 1;

        public Task<User?> GetByIdAsync(int id, CancellationToken cancellationToken = default)
            => Task.FromResult(_users.FirstOrDefault(u => u.Id == id));

        public Task<User?> GetByEmailAsync(string email, CancellationToken cancellationToken = default)
        {
            var identifier = email.Trim().ToLowerInvariant();
            var match = _users.FirstOrDefault(u =>
                u.Email.Equals(identifier, StringComparison.OrdinalIgnoreCase) ||
                u.Username.Equals(identifier, StringComparison.OrdinalIgnoreCase));
            return Task.FromResult(match);
        }

        public Task<bool> EmailExistsAsync(string email, CancellationToken cancellationToken = default)
            => Task.FromResult(_users.Any(u => u.Email.Equals(email.Trim(), StringComparison.OrdinalIgnoreCase)));

        public Task<User> AddAsync(User user, CancellationToken cancellationToken = default)
        {
            if (user.Id == 0)
            {
                user.Id = _nextId++;
            }
            _users.Add(user);
            return Task.FromResult(user);
        }

        public Task<User> UpdateAsync(User user, CancellationToken cancellationToken = default)
            => Task.FromResult(user);
    }

    internal sealed class InMemoryTenantRepository : ITenantRepository
    {
        public List<Tenant> Tenants { get; } = new();

        public Task<Tenant?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult(Tenants.FirstOrDefault(t => t.Id == id));

        public Task<Tenant?> GetByNameAsync(string name, CancellationToken cancellationToken = default)
            => Task.FromResult(Tenants.FirstOrDefault(t => t.Name.Equals(name.Trim(), StringComparison.OrdinalIgnoreCase)));

        public Task<Tenant> AddAsync(Tenant tenant, CancellationToken cancellationToken = default)
        {
            Tenants.Add(tenant);
            return Task.FromResult(tenant);
        }
    }

    public static class ProductionRegressionTests
    {
        public static int RunAllTests()
        {
            Console.WriteLine("=================================================");
            Console.WriteLine("ResilienceX — Production 500 & Compatibility Tests");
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

            RunTest("LogisticsSystemsController.GetAll(includeInactive: true) returns active and inactive systems with telemetry fields", () =>
            {
                var tenantId = Guid.NewGuid();
                var repo = new InMemoryLogisticsSystemRepository();
                repo.AddAsync(new LogisticsSystem
                {
                    Id = Guid.NewGuid(),
                    TenantId = tenantId,
                    Name = "TMS",
                    SystemCode = "SYS001",
                    SystemType = SystemType.TMS,
                    HealthStatus = SystemHealthStatus.Online,
                    CpuUsagePercent = 45,
                    MemoryUsagePercent = 62,
                    UptimePercent = 99.8m,
                    Criticality = SystemCriticality.Critical,
                    Environment = SystemEnvironment.Production,
                    LifecycleStatus = SystemLifecycleStatus.Active
                }).GetAwaiter().GetResult();

                repo.AddAsync(new LogisticsSystem
                {
                    Id = Guid.NewGuid(),
                    TenantId = tenantId,
                    Name = "Legacy YMS",
                    SystemCode = null,
                    SystemType = SystemType.YMS,
                    HealthStatus = SystemHealthStatus.Unknown,
                    CpuUsagePercent = null,
                    MemoryUsagePercent = null,
                    UptimePercent = null,
                    Criticality = SystemCriticality.Low,
                    Environment = SystemEnvironment.Production,
                    LifecycleStatus = SystemLifecycleStatus.Inactive
                }).GetAwaiter().GetResult();

                var service = new LogisticsSystemService(repo, new RegressionTenantContext { TenantId = tenantId });
                var controller = new LogisticsSystemsController(service);

                var actionResult = controller.GetAll(includeInactive: true).GetAwaiter().GetResult();
                var okResult = actionResult as OkObjectResult ?? throw new Exception("Expected 200 OK result.");
                var payload = okResult.Value as ResponseDTO<IEnumerable<LogisticsSystemResponseDTO>>
                    ?? throw new Exception("Expected ResponseDTO payload.");

                var items = payload.Data?.ToList() ?? throw new Exception("Expected non-null system list.");
                if (!payload.Success || items.Count != 2)
                {
                    throw new Exception($"Expected 2 systems, got {items.Count}.");
                }
            });

            RunTest("IncidentsController.GetAll() maps incidents and handles nullable navigation and code fields", () =>
            {
                var tenantId = Guid.NewGuid();
                var incidentRepo = new InMemoryIncidentRepository();
                var system = new LogisticsSystem
                {
                    Id = Guid.NewGuid(),
                    TenantId = tenantId,
                    Name = "WMS",
                    Criticality = SystemCriticality.High
                };

                incidentRepo.AddAsync(new Incident
                {
                    Id = Guid.NewGuid(),
                    TenantId = tenantId,
                    FailedSystemId = system.Id,
                    FailedSystem = system,
                    IncidentCode = "INC001",
                    DetectionSource = "Suricata IDS",
                    Title = "Unauthorized Access",
                    IncidentType = IncidentType.CyberAttack,
                    Severity = IncidentSeverity.High,
                    Status = IncidentStatus.Investigating
                }).GetAwaiter().GetResult();

                incidentRepo.AddAsync(new Incident
                {
                    Id = Guid.NewGuid(),
                    TenantId = tenantId,
                    FailedSystemId = system.Id,
                    FailedSystem = null,
                    IncidentCode = null,
                    DetectionSource = null,
                    Title = "Legacy Incident",
                    IncidentType = IncidentType.SystemOutage,
                    Severity = IncidentSeverity.Medium,
                    Status = IncidentStatus.Open
                }).GetAwaiter().GetResult();

                var tenantContext = new RegressionTenantContext { TenantId = tenantId };
                var sysRepo = new InMemoryLogisticsSystemRepositoryForImpact();
                var depRepo = new InMemorySystemDependencyRepositoryForImpact();
                var opRepo = new InMemoryBusinessOperationRepositoryForImpact();
                var graphService = new GraphEngineService(depRepo, sysRepo, tenantContext);
                var impactService = new Backend.Modules.ImpactAnalysis.Services.ImpactAnalysisService(
                    graphService, sysRepo, opRepo, tenantContext);
                var incidentService = new IncidentService(
                    incidentRepo, sysRepo, impactService, tenantContext);
                var controller = new IncidentsController(incidentService);

                var actionResult = controller.GetAll().GetAwaiter().GetResult();
                var okResult = actionResult as OkObjectResult ?? throw new Exception("Expected 200 OK result.");
                var payload = okResult.Value as ResponseDTO<IEnumerable<IncidentResponseDTO>>
                    ?? throw new Exception("Expected ResponseDTO payload.");

                var items = payload.Data?.ToList() ?? throw new Exception("Expected non-null incident list.");
                if (!payload.Success || items.Count != 2)
                {
                    throw new Exception($"Expected 2 incidents, got {items.Count}.");
                }
            });

            RunTest("BusinessOperationsController.GetAll(includeInactive: true) continues succeeding", () =>
            {
                var tenantId = Guid.NewGuid();
                var opRepo = new InMemoryBusinessOperationRepository();
                opRepo.AddAsync(new BusinessOperation
                {
                    Id = Guid.NewGuid(),
                    TenantId = tenantId,
                    Name = "Order Fulfillment",
                    LifecycleStatus = OperationLifecycleStatus.Active,
                    Criticality = OperationCriticality.Critical,
                    AvailabilityRule = AvailabilityRule.AllRequired
                }).GetAwaiter().GetResult();

                var sysRepo = new InMemoryLogisticsSystemRepositoryForOps();
                var service = new BusinessOperationService(
                    opRepo,
                    sysRepo,
                    new OpsMockTenantContext { TenantId = tenantId });
                var controller = new BusinessOperationsController(service);

                var actionResult = controller.GetAll(includeInactive: true).GetAwaiter().GetResult();
                var okResult = actionResult as OkObjectResult ?? throw new Exception("Expected 200 OK result.");
                var payload = okResult.Value as ResponseDTO<IEnumerable<BusinessOperationResponseDTO>>
                    ?? throw new Exception("Expected ResponseDTO payload.");

                if (!payload.Success || (payload.Data?.Count() ?? 0) != 1)
                {
                    throw new Exception("Expected 1 business operation.");
                }
            });

            RunTest("OperationalDataController.GetAttackSimulationResults enforces security-admin role without throwing 500", () =>
            {
                var options = new DbContextOptionsBuilder<AppDbContext>()
                    .UseMySQL("Server=localhost;Database=resiliencex_test;User=root;Password=dummy;")
                    .Options;
                using var db = new AppDbContext(options, new RegressionTenantContext { TenantId = Guid.NewGuid() });
                var seeder = new Backend.Modules.OperationalData.Services.TenantDataSeeder(
                    db, new RegressionTenantContext { TenantId = Guid.NewGuid() });
                var controller = new OperationalDataController(db, seeder)
                {
                    ControllerContext = new ControllerContext
                    {
                        HttpContext = new DefaultHttpContext
                        {
                            User = new ClaimsPrincipal(new ClaimsIdentity(new[]
                            {
                                new Claim("application_role", "operations-manager")
                            }, "TestAuth"))
                        }
                    }
                };

                var result = controller.GetAttackSimulationResults(CancellationToken.None).GetAwaiter().GetResult();
                if (result is not ForbidResult)
                {
                    throw new Exception($"Expected ForbidResult for non-security-admin role, got {result.GetType().Name}.");
                }
            });

            RunTest("EF Core model matches AddOperationalDemoData migration with zero pending model differences", () =>
            {
                var options = new DbContextOptionsBuilder<AppDbContext>()
                    .UseMySQL("Server=localhost;Database=resiliencex_test;User=root;Password=dummy;")
                    .Options;
                using var db = new AppDbContext(options);

                var migrationsAssembly = db.GetService<IMigrationsAssembly>();
                if (!migrationsAssembly.Migrations.Keys.Any(k => k.EndsWith("AddOperationalDemoData", StringComparison.Ordinal)))
                {
                    throw new Exception("AddOperationalDemoData migration is not registered.");
                }

                if (db.Database.HasPendingModelChanges())
                {
                    throw new Exception("AppDbContext has unmigrated model changes relative to AppDBContextModelSnapshot.");
                }
            });

            RunTest("Unhandled exception middleware inside CORS preserves Access-Control-Allow-Origin and returns JSON 500", () =>
            {
                var builder = WebApplication.CreateBuilder();
                var previewPattern = new Regex(
                    @"^(resiliencexfrontend|upsproject)-[a-z0-9-]+-gridlock5\.vercel\.app$",
                    RegexOptions.IgnoreCase | RegexOptions.Compiled);
                builder.Services.AddCors(options =>
                {
                    options.AddPolicy("FrontendPolicy", policy =>
                    {
                        policy
                            .SetIsOriginAllowed(origin =>
                                Uri.TryCreate(origin, UriKind.Absolute, out var uri)
                                && string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase)
                                && uri.IsDefaultPort
                                && previewPattern.IsMatch(uri.Host))
                            .AllowAnyHeader()
                            .AllowAnyMethod();
                    });
                });

                using var app = builder.Build();
                app.UseExceptionHandler(errorApp =>
                {
                    errorApp.Run(async context =>
                    {
                        var corsPolicyProvider = context.RequestServices.GetRequiredService<ICorsPolicyProvider>();
                        var corsPolicy = await corsPolicyProvider.GetPolicyAsync(context, "FrontendPolicy");
                        if (corsPolicy != null)
                        {
                            var corsService = context.RequestServices.GetRequiredService<ICorsService>();
                            var corsResult = corsService.EvaluatePolicy(context, corsPolicy);
                            corsService.ApplyResult(corsResult, context.Response);
                        }

                        context.Response.StatusCode = StatusCodes.Status500InternalServerError;
                        context.Response.ContentType = "application/json";
                        await context.Response.WriteAsJsonAsync(new ResponseDTO<object>
                        {
                            Success = false,
                            Message = "An unexpected server error occurred.",
                            Data = null
                        });
                    });
                });
                app.UseCors("FrontendPolicy");
                app.Run(_ => throw new InvalidOperationException("Simulated unhandled DB failure"));

                var pipeline = ((IApplicationBuilder)app).Build();
                var httpContext = new DefaultHttpContext
                {
                    RequestServices = app.Services
                };
                httpContext.Request.Method = HttpMethods.Get;
                httpContext.Request.Path = "/boom";
                httpContext.Request.Headers.Origin = "https://upsproject-dmq4iug3m-gridlock5.vercel.app";
                using var responseStream = new MemoryStream();
                httpContext.Response.Body = responseStream;

                pipeline(httpContext).GetAwaiter().GetResult();

                if (httpContext.Response.StatusCode != StatusCodes.Status500InternalServerError)
                {
                    throw new Exception($"Expected 500 status code, got {httpContext.Response.StatusCode}.");
                }

                var allowOrigin = httpContext.Response.Headers.AccessControlAllowOrigin.ToString();
                if (allowOrigin != "https://upsproject-dmq4iug3m-gridlock5.vercel.app")
                {
                    throw new Exception($"Expected Access-Control-Allow-Origin header on 500 response, got '{allowOrigin}'.");
                }

                responseStream.Position = 0;
                var json = JsonSerializer.Deserialize<ResponseDTO<object>>(
                    responseStream,
                    new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
                if (json == null || json.Success || string.IsNullOrWhiteSpace(json.Message))
                {
                    throw new Exception("Expected non-empty JSON ResponseDTO error payload.");
                }
            });

            RunTest("Fresh database EF Core migration script (0 to AddOperationalDemoData) is TiDB-compatible with VIRTUAL RootTenantId", () =>
            {
                var options = new DbContextOptionsBuilder<AppDbContext>()
                    .UseMySQL("Server=localhost;Database=resiliencex_test;User=root;Password=dummy;")
                    .Options;
                using var db = new AppDbContext(options);

                var migrationsAssembly = db.GetService<IMigrationsAssembly>();
                if (migrationsAssembly.Migrations.Count != 12)
                {
                    throw new Exception($"Expected 12 migrations, found {migrationsAssembly.Migrations.Count}.");
                }

                var script = db.GetService<IMigrator>().GenerateScript(
                    fromMigration: null,
                    toMigration: "20261209052302_AddOperationalDemoData");

                if (Regex.IsMatch(script, @"\bGENERATED\s+ALWAYS\s+AS\b[^\r\n;]*\bSTORED\b", RegexOptions.IgnoreCase))
                {
                    throw new Exception("Fresh-DB migration script contains TiDB-incompatible STORED generated column.");
                }

                if (!script.Contains("RootTenantId char(36) GENERATED ALWAYS AS (CASE WHEN AccountType = 1 THEN TenantId ELSE NULL END) VIRTUAL", StringComparison.OrdinalIgnoreCase))
                {
                    throw new Exception("Fresh-DB migration script is missing VIRTUAL RootTenantId generated column.");
                }

                foreach (var expectedFragment in new[]
                {
                    "CREATE TABLE `Users`",
                    "CREATE TABLE `Tenants`",
                    "CREATE TABLE `LogisticsSystems`",
                    "CREATE TABLE `SystemDependencies`",
                    "CREATE TABLE `BusinessOperations`",
                    "CREATE TABLE `SystemBusinessOperations`",
                    "CREATE TABLE `Incidents`",
                    "CREATE TABLE `AttackSimulationResults`",
                    "CREATE TABLE `ContinuityPlans`",
                    "CREATE TABLE `Shipments`",
                    "CREATE TABLE `TemporaryShipmentRecords`",
                    "CREATE UNIQUE INDEX UX_Users_RootTenantId ON Users (RootTenantId)",
                    "`CpuUsagePercent`",
                    "`HealthStatus`",
                    "`IncidentCode`",
                    "`DetectionSource`",
                    "`ApplicationRole`",
                    "'20261209052302_AddOperationalDemoData'"
                })
                {
                    if (!script.Contains(expectedFragment, StringComparison.Ordinal))
                    {
                        throw new Exception($"Fresh-DB migration script is missing expected fragment: {expectedFragment}");
                    }
                }
            });

            RunTest("Program CORS origin policy allows Railway, Vercel production, scoped gridlock5 previews, localhost, and rejects untrusted origins", () =>
            {
                var config = new ConfigurationBuilder()
                    .AddInMemoryCollection(new Dictionary<string, string?>
                    {
                        ["CORS_ALLOWED_ORIGINS"] = "https://custom.resiliencex.example"
                    })
                    .Build();

                var allowed = Program.BuildAllowedCorsOrigins(config);

                foreach (var validOrigin in new[]
                {
                    "https://zippy-harmony-production-84b6bb5c.up.railway.app",
                    "https://resiliencexfrontend.vercel.app",
                    "https://upsproject.vercel.app",
                    "https://upsproject-dmq4iug3m-gridlock5.vercel.app",
                    "https://resiliencexfrontend-hyx1v8svs-gridlock5.vercel.app",
                    "http://localhost:5173",
                    "https://localhost:5173",
                    "http://localhost:4173",
                    "https://custom.resiliencex.example/"
                })
                {
                    if (!Program.IsCorsOriginAllowed(validOrigin, allowed))
                    {
                        throw new Exception($"Expected CORS origin '{validOrigin}' to be allowed.");
                    }
                }

                foreach (var invalidOrigin in new[]
                {
                    "",
                    "https://evil.example.com",
                    "http://upsproject-dmq4iug3m-gridlock5.vercel.app",
                    "https://upsproject-dmq4iug3m-attacker.vercel.app",
                    "https://resiliencexfrontend.vercel.app:8443"
                })
                {
                    if (Program.IsCorsOriginAllowed(invalidOrigin, allowed))
                    {
                        throw new Exception($"Expected untrusted CORS origin '{invalidOrigin}' to be rejected.");
                    }
                }
            });

            RunTest("AuthService registration and login enforce Root owner, tenant claim, SecurityStamp, ApplicationRole, and status checks", () =>
            {
                var userRepo = new InMemoryUserRepository();
                var tenantRepo = new InMemoryTenantRepository();
                var config = new ConfigurationBuilder()
                    .AddInMemoryCollection(new Dictionary<string, string?>
                    {
                        ["Jwt:Key"] = "SuperSecretIntegrationTestSigningKey32Chars!",
                        ["Jwt:Issuer"] = "ResilienceX",
                        ["Jwt:Audience"] = "ResilienceXClient",
                        ["Jwt:ExpiryMinutes"] = "60"
                    })
                    .Build();

                var authService = new AuthService(
                    userRepo,
                    tenantRepo,
                    new PasswordHasher<User>(),
                    config);

                var registered = authService.RegisterAsync(new RegisterDTO
                {
                    Username = "secops_owner",
                    Email = "owner@resiliencex.test",
                    Password = "StrongPassword123!",
                    Role = "security-admin",
                    TenantName = "Fresh Org Workspace"
                }).GetAwaiter().GetResult() ?? throw new Exception("Expected registration to succeed.");

                if (registered.AccountType != AccountType.Root ||
                    registered.Status != UserStatus.Active ||
                    registered.ApplicationRole != UserRole.SecurityAdmin ||
                    !registered.TenantId.HasValue ||
                    string.IsNullOrWhiteSpace(registered.SecurityStamp))
                {
                    throw new Exception("Registered user did not receive Root, Active, SecurityAdmin, TenantId, or SecurityStamp.");
                }

                var loginResult = authService.LoginAsync(new LoginDTO
                {
                    Email = "secops_owner",
                    Password = "StrongPassword123!"
                }).GetAwaiter().GetResult() ?? throw new Exception("Expected login by username to succeed.");

                var jwt = new JwtSecurityTokenHandler().ReadJwtToken(loginResult.Token);
                if (jwt.Claims.FirstOrDefault(c => c.Type == "tenant_id")?.Value != registered.TenantId.Value.ToString() ||
                    jwt.Claims.FirstOrDefault(c => c.Type == "sec_stamp")?.Value != registered.SecurityStamp ||
                    jwt.Claims.FirstOrDefault(c => c.Type == "account_type")?.Value != nameof(AccountType.Root) ||
                    jwt.Claims.FirstOrDefault(c => c.Type == "application_role")?.Value != "security-admin")
                {
                    throw new Exception("Generated JWT claims do not match user IAM/tenant attributes.");
                }

                if (!string.IsNullOrEmpty(registered.PasswordHash))
                {
                    throw new Exception("RegisterAsync must not expose PasswordHash on the returned user.");
                }

                var storedUser = userRepo.GetByIdAsync(registered.Id).GetAwaiter().GetResult()
                    ?? throw new Exception("Expected registered user to remain stored in repository.");
                storedUser.Status = UserStatus.Inactive;
                var inactiveLogin = authService.LoginAsync(new LoginDTO
                {
                    Email = "owner@resiliencex.test",
                    Password = "StrongPassword123!"
                }).GetAwaiter().GetResult();

                if (inactiveLogin != null)
                {
                    throw new Exception("Inactive user must not be able to log in.");
                }
            });

            Console.WriteLine("=================================================");
            Console.WriteLine($"Results: {passed} passed, {failed} failed.");
            Console.WriteLine("=================================================");
            return failed == 0 ? 0 : 1;
        }
    }
}
