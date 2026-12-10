
using System.Security.Claims;
using System.Text;
using System.Text.RegularExpressions;
using Backend.Common.Responses;
using Backend.Infrastructure.Persistence;
using Microsoft.AspNetCore.Cors.Infrastructure;
using Microsoft.AspNetCore.Diagnostics;
using Backend.Modules.IAM.Tests;
using Backend.Modules.Identity.Enums;
using Backend.Modules.Identity.Interfaces;
using Backend.Modules.Identity.Models;
using Backend.Modules.Identity.Repositories;
using Backend.Modules.Identity.Services;
using Backend.Modules.Tenants.Interfaces;
using Backend.Modules.Tenants.Repositories;
using Backend.Modules.Tenants.Services;
using Backend.Modules.Tenants.Tests;
using Backend.Modules.Systems.Interfaces;
using Backend.Modules.Systems.Repositories;
using Backend.Modules.Systems.Services;
using Backend.Modules.Systems.Tests;
using Backend.Modules.Dependencies.Interfaces;
using Backend.Modules.Dependencies.Repositories;
using Backend.Modules.Dependencies.Services;
using Backend.Modules.Dependencies.Tests;
using Backend.Modules.Graph.Interfaces;
using Backend.Modules.Graph.Services;
using Backend.Modules.Graph.Tests;
using Backend.Modules.Operations.Interfaces;
using Backend.Modules.Operations.Repositories;
using Backend.Modules.Operations.Services;
using Backend.Modules.Operations.Tests;
using Backend.Modules.ImpactAnalysis.Interfaces;
using Backend.Modules.ImpactAnalysis.Services;
using Backend.Modules.ImpactAnalysis.Tests;
using Backend.Modules.Incidents.Interfaces;
using Backend.Modules.Incidents.Repositories;
using Backend.Modules.Incidents.Services;
using Backend.Modules.Incidents.Tests;
using Backend.Modules.OperationalData.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;

namespace Backend
{
    public class Program
    {
        public static void Main(string[] args)
        {
            if (args.Contains("--verify-iam-migration"))
            {
                var verifyExit = VerifyIamDatabaseMigration.Run();
                Environment.Exit(verifyExit);
                return;
            }

            if (args.Contains("--verify-onboarding"))
            {
                var verifyExit = Backend.Modules.Identity.Tests.VerifyLegacyUserOnboardingLive.Run();
                Environment.Exit(verifyExit);
                return;
            }

            if (args.Contains("--run-tests"))
            {
                var tenantExit = TenantIsolationTests.RunAllTests();
                var systemsExit = LogisticsSystemTests.RunAllTests();
                var depExit = SystemDependencyTests.RunAllTests();
                var graphExit = GraphEngineTests.RunAllTests();
                var opsExit = BusinessOperationTests.RunAllTests();
                var impactExit = ImpactAnalysisTests.RunAllTests();
                var incidentExit = IncidentTests.RunAllTests();
                var regressionExit = Backend.Modules.OperationalData.Tests.ProductionRegressionTests.RunAllTests();

                var exitCode =
                    tenantExit == 0 &&
                    systemsExit == 0 &&
                    depExit == 0 &&
                    graphExit == 0 &&
                    opsExit == 0 &&
                    impactExit == 0 &&
                    incidentExit == 0 &&
                    regressionExit == 0 ? 0 : 1;

                Environment.Exit(exitCode);
                return;
            }

            var builder = WebApplication.CreateBuilder(args);

            var connectionstring =
                builder.Configuration.GetConnectionString("DefaultConnection");

            if (string.IsNullOrWhiteSpace(connectionstring))
            {
                throw new InvalidOperationException(
                    "Database connection string missing.");
            }

            builder.Services.AddDbContext<AppDbContext>(options =>
            {
                options.UseMySQL(connectionstring, mysqlOptions =>
                {
                    mysqlOptions.MigrationsAssembly(
                        typeof(AppDbContext).Assembly.FullName);
                });
            });

            // HTTP Context and Multi-Tenancy
            builder.Services.AddHttpContextAccessor();
            builder.Services.AddScoped<ITenantContext, TenantContext>();
            builder.Services.AddScoped<ITenantRepository, TenantRepository>();

            // Identity module services
            builder.Services.AddScoped<IUserRepository, UserRepository>();
            builder.Services.AddScoped<IAuthService, AuthService>();
            builder.Services.AddScoped<IPasswordHasher<User>, PasswordHasher<User>>();

            // Systems module services
            builder.Services.AddScoped<ILogisticsSystemRepository, LogisticsSystemRepository>();
            builder.Services.AddScoped<ILogisticsSystemService, LogisticsSystemService>();

            // Dependencies module services
            builder.Services.AddScoped<ISystemDependencyRepository, SystemDependencyRepository>();
            builder.Services.AddScoped<ISystemDependencyService, SystemDependencyService>();

            // Graph module services
            builder.Services.AddScoped<IGraphEngineService, GraphEngineService>();

            // Operations module services
            builder.Services.AddScoped<IBusinessOperationRepository, BusinessOperationRepository>();
            builder.Services.AddScoped<IBusinessOperationService, BusinessOperationService>();

            // Impact Analysis module services
            builder.Services.AddScoped<IImpactAnalysisService, ImpactAnalysisService>();

            // Incident Management module services
            builder.Services.AddScoped<IIncidentRepository, IncidentRepository>();
            builder.Services.AddScoped<IIncidentService, IncidentService>();
            builder.Services.AddScoped<TenantDataSeeder>();

            // JWT Bearer Authentication
            var jwtKey = builder.Configuration["Jwt:Key"]
                ?? throw new InvalidOperationException(
                    "JWT Key is not configured.");

            if (Encoding.UTF8.GetByteCount(jwtKey) < 32)
            {
                throw new InvalidOperationException(
                    "JWT Key must contain at least 32 bytes.");
            }

            builder.Services.AddAuthentication(options =>
            {
                options.DefaultAuthenticateScheme =
                    JwtBearerDefaults.AuthenticationScheme;

                options.DefaultChallengeScheme =
                    JwtBearerDefaults.AuthenticationScheme;
            })
            .AddJwtBearer(options =>
            {
                options.RequireHttpsMetadata = false;
                options.SaveToken = true;

                options.TokenValidationParameters =
                    new TokenValidationParameters
                    {
                        ValidateIssuerSigningKey = true,

                        IssuerSigningKey =
                            new SymmetricSecurityKey(
                                Encoding.UTF8.GetBytes(jwtKey)),

                        ValidateIssuer =
                            !string.IsNullOrWhiteSpace(
                                builder.Configuration["Jwt:Issuer"]),

                        ValidIssuer =
                            builder.Configuration["Jwt:Issuer"],

                        ValidateAudience =
                            !string.IsNullOrWhiteSpace(
                                builder.Configuration["Jwt:Audience"]),

                        ValidAudience =
                            builder.Configuration["Jwt:Audience"],

                        ValidateLifetime = true,
                        ClockSkew = TimeSpan.FromMinutes(1)
                    };

                options.Events = new JwtBearerEvents
                {
                    OnTokenValidated = async context =>
                    {
                        var principal = context.Principal;

                        if (principal == null)
                        {
                            context.Fail("Missing principal.");
                            return;
                        }

                        var userIdClaim =
                            principal.FindFirst(ClaimTypes.NameIdentifier)?.Value
                            ?? principal.FindFirst("sub")?.Value;

                        if (string.IsNullOrWhiteSpace(userIdClaim) ||
                            !int.TryParse(userIdClaim, out var userId))
                        {
                            context.Fail("Invalid or missing user ID claim.");
                            return;
                        }

                        var db = context.HttpContext.RequestServices
                            .GetRequiredService<AppDbContext>();

                        var user = await db.Users
                            .IgnoreQueryFilters()
                            .FirstOrDefaultAsync(u => u.Id == userId);

                        if (user == null)
                        {
                            context.Fail("User does not exist.");
                            return;
                        }

                        if (user.Status != UserStatus.Active)
                        {
                            context.Fail(
                                "User account is inactive or disabled.");
                            return;
                        }

                        var secStampClaim =
                            principal.FindFirst("sec_stamp")?.Value;

                        if (string.IsNullOrWhiteSpace(secStampClaim) ||
                            secStampClaim != user.SecurityStamp)
                        {
                            context.Fail(
                                "Security stamp mismatch or missing. Token has been invalidated.");
                            return;
                        }

                        var tenantClaim =
                            principal.FindFirst("tenant_id")?.Value;

                        if (user.TenantId.HasValue)
                        {
                            if (string.IsNullOrWhiteSpace(tenantClaim) ||
                                !Guid.TryParse(
                                    tenantClaim,
                                    out var claimTenantGuid) ||
                                claimTenantGuid != user.TenantId.Value)
                            {
                                context.Fail("Tenant ID claim mismatch.");
                                return;
                            }
                        }
                        else
                        {
                            if (!string.IsNullOrWhiteSpace(tenantClaim))
                            {
                                context.Fail(
                                    "Unexpected tenant ID claim for user without tenant.");
                                return;
                            }
                        }

                        var accountTypeClaim =
                            principal.FindFirst("account_type")?.Value;

                        if (string.IsNullOrWhiteSpace(accountTypeClaim) ||
                            accountTypeClaim != user.AccountType.ToString())
                        {
                            context.Fail("Account type claim mismatch.");
                            return;
                        }

                        var roleClaim =
                            principal.FindFirst(ClaimTypes.Role)?.Value;

                        if (!string.IsNullOrWhiteSpace(roleClaim) &&
                            roleClaim != user.AccountType.ToString())
                        {
                            context.Fail("Role claim mismatch.");
                            return;
                        }
                    }
                };
            });

            // Authorization
            builder.Services.AddAuthorization(options =>
            {
                options.AddPolicy("RootOnly", policy =>
                {
                    policy.RequireAuthenticatedUser();
                    policy.RequireRole("Root");
                });
            });

            builder.Services.AddControllers();

            // CORS - Allow configured frontend production, preview, and local origins
            var allowedOrigins = BuildAllowedCorsOrigins(builder.Configuration);

            builder.Services.AddCors(options =>
            {
                options.AddPolicy("FrontendPolicy", policy =>
                {
                    policy
                        .SetIsOriginAllowed(origin => IsCorsOriginAllowed(origin, allowedOrigins))
                        .AllowAnyHeader()
                        .AllowAnyMethod();
                });
            });

            // OpenAPI / Swagger with JWT Bearer support
            builder.Services.AddEndpointsApiExplorer();

            builder.Services.AddSwaggerGen(options =>
            {
                options.SwaggerDoc("v1", new OpenApiInfo
                {
                    Title = "ResilienceX API",
                    Version = "v1",
                    Description =
                        "Cyber-Continuity platform for Third-Party Logistics (3PLs)"
                });

                var securityScheme = new OpenApiSecurityScheme
                {
                    Name = "Authorization",
                    Type = SecuritySchemeType.Http,
                    Scheme = "bearer",
                    BearerFormat = "JWT",
                    In = ParameterLocation.Header,
                    Description = "Enter JWT Bearer token."
                };

                options.AddSecurityDefinition("Bearer", securityScheme);

                options.AddSecurityRequirement(_ =>
                    new OpenApiSecurityRequirement
                    {
                        {
                            new OpenApiSecuritySchemeReference("Bearer"),
                            new List<string>()
                        }
                    });
            });

            var app = builder.Build();

            // Configure HTTP request pipeline
            if (app.Environment.IsDevelopment())
            {
                app.UseSwagger();
                app.UseSwaggerUI();
            }

            // Handle unhandled exceptions and re-apply FrontendPolicy CORS headers after
            // ExceptionHandlerMiddleware clears response headers, so 500 responses return
            // structured JSON with valid CORS headers instead of empty CORS-blocked responses.
            app.UseExceptionHandler(errorApp =>
            {
                errorApp.Run(async context =>
                {
                    var exceptionFeature = context.Features.Get<IExceptionHandlerFeature>();
                    if (exceptionFeature != null)
                    {
                        var logger = context.RequestServices
                            .GetRequiredService<ILoggerFactory>()
                            .CreateLogger("Backend.UnhandledException");
                        logger.LogError(
                            exceptionFeature.Error,
                            "Unhandled exception processing {Method} {Path}",
                            context.Request.Method,
                            context.Request.Path);
                    }

                    if (!context.Response.HasStarted)
                    {
                        var corsPolicyProvider = context.RequestServices.GetService<ICorsPolicyProvider>();
                        var corsService = context.RequestServices.GetService<ICorsService>();
                        if (corsPolicyProvider != null && corsService != null)
                        {
                            var corsPolicy = await corsPolicyProvider.GetPolicyAsync(context, "FrontendPolicy");
                            if (corsPolicy != null)
                            {
                                var corsResult = corsService.EvaluatePolicy(context, corsPolicy);
                                corsService.ApplyResult(corsResult, context.Response);
                            }
                        }

                        context.Response.StatusCode = StatusCodes.Status500InternalServerError;
                        context.Response.ContentType = "application/json";
                        await context.Response.WriteAsJsonAsync(new ResponseDTO<object>
                        {
                            Success = false,
                            Message = "An unexpected server error occurred.",
                            Data = null
                        });
                    }
                });
            });

            // CORS must run before authentication and authorization.
            app.UseCors("FrontendPolicy");

            app.UseAuthentication();
            app.UseAuthorization();

            app.MapControllers();

            app.Run();
        }

        private static readonly Regex VercelPreviewOriginPattern = new(
            @"^(resiliencexfrontend|upsproject)-[a-z0-9-]+-gridlock5\.vercel\.app$",
            RegexOptions.IgnoreCase | RegexOptions.Compiled);

        public static HashSet<string> BuildAllowedCorsOrigins(IConfiguration configuration)
        {
            var configuredOrigins = (configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [])
                .Concat(
                    (configuration["CORS_ALLOWED_ORIGINS"] ?? string.Empty)
                        .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));

            return new HashSet<string>(
                new[]
                {
                    "https://zippy-harmony-production-84b6bb5c.up.railway.app",
                    "https://resiliencexfrontend.vercel.app",
                    "https://upsproject.vercel.app",
                    "http://localhost:5173",
                    "https://localhost:5173",
                    "http://localhost:4173"
                }
                .Concat(configuredOrigins)
                .Select(o => o.Trim().TrimEnd('/'))
                .Where(o => !string.IsNullOrWhiteSpace(o)),
                StringComparer.OrdinalIgnoreCase);
        }

        public static bool IsCorsOriginAllowed(string? origin, IReadOnlySet<string> allowedOrigins)
        {
            if (string.IsNullOrWhiteSpace(origin))
            {
                return false;
            }

            var normalizedOrigin = origin.Trim().TrimEnd('/');
            if (allowedOrigins.Contains(normalizedOrigin))
            {
                return true;
            }

            return Uri.TryCreate(normalizedOrigin, UriKind.Absolute, out var uri)
                && string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase)
                && uri.IsDefaultPort
                && VercelPreviewOriginPattern.IsMatch(uri.Host);
        }
    }
}
