
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Microsoft.Extensions.Configuration;

namespace Backend.Infrastructure.Persistence
{
    /// <summary>
    /// Design-time factory for EF Core migration commands.
    /// Uses the same configuration sources as the application.
    /// </summary>
    public class AppDbContextFactory : IDesignTimeDbContextFactory<AppDbContext>
    {
        public AppDbContext CreateDbContext(string[] args)
        {
            var environment =
                Environment.GetEnvironmentVariable("DOTNET_ENVIRONMENT")
                ?? Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT")
                ?? "Production";

            var configurationBuilder = new ConfigurationBuilder()
                .SetBasePath(Directory.GetCurrentDirectory())
                .AddJsonFile("appsettings.json", optional: true)
                .AddJsonFile(
                    $"appsettings.{environment}.json",
                    optional: true
                );

            // User Secrets are intended for local development.
            if (environment == "Development")
            {
                configurationBuilder.AddUserSecrets<AppDbContextFactory>(
                    optional: true
                );
            }

            // Environment variables take precedence over other sources.
            var configuration = configurationBuilder
                .AddEnvironmentVariables()
                .Build();

            var connectionString =
                configuration.GetConnectionString("DefaultConnection");

            if (string.IsNullOrWhiteSpace(connectionString))
            {
                throw new InvalidOperationException(
                    "ConnectionStrings:DefaultConnection is missing."
                );
            }

            var optionsBuilder =
                new DbContextOptionsBuilder<AppDbContext>();

            optionsBuilder.UseMySQL(
                connectionString,
                mysqlOptions =>
                {
                    mysqlOptions.MigrationsAssembly(
                        typeof(AppDbContext).Assembly.FullName
                    );
                }
            );

            return new AppDbContext(optionsBuilder.Options, null);
        }
    }
}
