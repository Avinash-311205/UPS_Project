using System.Security.Claims;
using System.Text.Json;
using System.Text.RegularExpressions;
using Backend.Common.Responses;
using Backend.Controllers;
using Backend.Infrastructure.Persistence;
using Backend.Modules.Graph.Services;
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
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Cors.Infrastructure;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.Extensions.DependencyInjection;

namespace Backend.Modules.OperationalData.Tests
{
    internal sealed class RegressionTenantContext : ITenantContext
    {
        public Guid? TenantId { get; set; }
        public bool HasTenant => TenantId.HasValue;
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

            Console.WriteLine("=================================================");
            Console.WriteLine($"Results: {passed} passed, {failed} failed.");
            Console.WriteLine("=================================================");
            return failed == 0 ? 0 : 1;
        }
    }
}
