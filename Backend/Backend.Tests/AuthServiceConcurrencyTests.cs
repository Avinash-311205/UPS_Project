using System.IdentityModel.Tokens.Jwt;
using Backend.Infrastructure.Persistence;
using Backend.Modules.Identity.DTOs;
using Backend.Modules.Identity.Interfaces;
using Backend.Modules.Identity.Models;
using Backend.Modules.Identity.Repositories;
using Backend.Modules.Identity.Services;
using Backend.Modules.Tenants.Repositories;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace Backend.Tests;

public class AuthServiceConcurrencyTests
{
    private const string Password = "ConcurrencyTestPassword123!";

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ConcurrentLoginsAssignOneTenantAndRollbackTheLosingTenant(bool useEmptyTenantId)
    {
        var databasePath = Path.Combine(
            AppContext.BaseDirectory,
            $"auth-concurrency-{Guid.NewGuid():N}.db");
        var connectionString = $"Data Source={databasePath};Default Timeout=30;Pooling=False";

        try
        {
            await using (var setupContext = CreateContext(connectionString))
            {
                await setupContext.Database.EnsureCreatedAsync();
            }

            var passwordHasher = new PasswordHasher<User>();
            int userId;
            await using (var seedContext = CreateContext(connectionString))
            {
                await seedContext.Database.OpenConnectionAsync();
                await seedContext.Database.ExecuteSqlRawAsync("PRAGMA foreign_keys = OFF;");

                var user = new User
                {
                    Username = "LegacyUser",
                    Email = "legacy@example.test",
                    TenantId = useEmptyTenantId ? Guid.Empty : null,
                    SecurityStamp = Guid.NewGuid().ToString()
                };
                user.PasswordHash = passwordHasher.HashPassword(user, Password);

                seedContext.Users.Add(user);
                await seedContext.SaveChangesAsync();
                userId = user.Id;
            }

            var barrier = new ConcurrentLoginReadBarrier();
            await using var firstContext = CreateContext(connectionString);
            await using var secondContext = CreateContext(connectionString);

            var firstAuthService = CreateAuthService(firstContext, barrier, passwordHasher);
            var secondAuthService = CreateAuthService(secondContext, barrier, passwordHasher);
            var login = new LoginDTO { Email = "legacy@example.test", Password = Password };

            var results = await Task.WhenAll(
                firstAuthService.LoginAsync(login),
                secondAuthService.LoginAsync(login));

            Assert.All(results, result => Assert.NotNull(result));
            var firstLogin = results[0]!.Value;
            var secondLogin = results[1]!.Value;

            await using var verificationContext = CreateContext(connectionString);
            var persistedTenantId = await verificationContext.Users
                .IgnoreQueryFilters()
                .Where(user => user.Id == userId)
                .Select(user => user.TenantId)
                .SingleAsync();

            Assert.True(persistedTenantId.HasValue);
            Assert.NotEqual(Guid.Empty, persistedTenantId.Value);
            Assert.Equal(persistedTenantId.Value, firstLogin.User.TenantId);
            Assert.Equal(persistedTenantId.Value, secondLogin.User.TenantId);
            Assert.Equal(userId, firstLogin.User.Id);
            Assert.Equal(userId, secondLogin.User.Id);

            var tokenHandler = new JwtSecurityTokenHandler();
            Assert.Equal(
                persistedTenantId.Value.ToString(),
                tokenHandler.ReadJwtToken(firstLogin.Token).Claims.Single(claim => claim.Type == "tenant_id").Value);
            Assert.Equal(
                persistedTenantId.Value.ToString(),
                tokenHandler.ReadJwtToken(secondLogin.Token).Claims.Single(claim => claim.Type == "tenant_id").Value);

            Assert.Equal(1, await verificationContext.Tenants.CountAsync());
            Assert.True(await verificationContext.Tenants.AnyAsync(tenant => tenant.Id == persistedTenantId.Value));
        }
        finally
        {
            SqliteConnection.ClearAllPools();
            if (File.Exists(databasePath))
            {
                File.Delete(databasePath);
            }
        }
    }

    private static AppDbContext CreateContext(string connectionString)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlite(connectionString)
            .Options;
        return new AppDbContext(options);
    }

    private static AuthService CreateAuthService(
        AppDbContext dbContext,
        ConcurrentLoginReadBarrier barrier,
        IPasswordHasher<User> passwordHasher)
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Key"] = "TestSecretKeyWithAtLeastThirtyTwoBytes!",
                ["Jwt:Issuer"] = "ConcurrencyTests",
                ["Jwt:Audience"] = "ConcurrencyTestUsers"
            })
            .Build();

        return new AuthService(
            new CoordinatedUserRepository(new UserRepository(dbContext), barrier),
            new TenantRepository(dbContext),
            passwordHasher,
            configuration,
            dbContext);
    }

    private sealed class ConcurrentLoginReadBarrier
    {
        private readonly TaskCompletionSource _bothRequestsReady =
            new(TaskCreationOptions.RunContinuationsAsynchronously);
        private int _arrivals;

        public async Task WaitForBothReadsAsync(CancellationToken cancellationToken)
        {
            if (Interlocked.Increment(ref _arrivals) == 2)
            {
                _bothRequestsReady.TrySetResult();
            }

            await _bothRequestsReady.Task.WaitAsync(TimeSpan.FromSeconds(15), cancellationToken);
        }
    }

    private sealed class CoordinatedUserRepository : IUserRepository
    {
        private readonly IUserRepository _inner;
        private readonly ConcurrentLoginReadBarrier _barrier;

        public CoordinatedUserRepository(IUserRepository inner, ConcurrentLoginReadBarrier barrier)
        {
            _inner = inner;
            _barrier = barrier;
        }

        public Task<User?> GetByIdAsync(int id, CancellationToken cancellationToken = default) =>
            _inner.GetByIdAsync(id, cancellationToken);

        public Task<User?> GetByIdAndTenantAsync(int id, Guid tenantId, CancellationToken cancellationToken = default) =>
            _inner.GetByIdAndTenantAsync(id, tenantId, cancellationToken);

        public async Task<User?> GetByEmailAsync(string email, CancellationToken cancellationToken = default)
        {
            var user = await _inner.GetByEmailAsync(email, cancellationToken);
            if (user != null)
            {
                await _barrier.WaitForBothReadsAsync(cancellationToken);
            }

            return user;
        }

        public Task<bool> EmailExistsAsync(string email, CancellationToken cancellationToken = default) =>
            _inner.EmailExistsAsync(email, cancellationToken);

        public Task<IEnumerable<User>> GetIamUsersByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default) =>
            _inner.GetIamUsersByTenantAsync(tenantId, cancellationToken);

        public Task<User> AddAsync(User user, CancellationToken cancellationToken = default) =>
            _inner.AddAsync(user, cancellationToken);

        public Task<User> UpdateAsync(User user, CancellationToken cancellationToken = default) =>
            _inner.UpdateAsync(user, cancellationToken);

        public Task<IEnumerable<Role>> GetRolesAsync(CancellationToken cancellationToken = default) =>
            _inner.GetRolesAsync(cancellationToken);

        public Task<Role?> GetRoleByIdOrCodeAsync(int? roleId, string? roleCode, CancellationToken cancellationToken = default) =>
            _inner.GetRoleByIdOrCodeAsync(roleId, roleCode, cancellationToken);
    }
}