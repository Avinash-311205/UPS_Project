using Backend.Infrastructure.Persistence;
using Backend.Modules.Identity.Enums;
using Backend.Modules.Identity.Interfaces;
using Backend.Modules.Identity.Models;
using Microsoft.EntityFrameworkCore;

namespace Backend.Modules.Identity.Repositories
{
    public class UserRepository : IUserRepository
    {
        private readonly AppDbContext _context;

        public UserRepository(AppDbContext context)
        {
            _context = context;
        }

        public async Task<User?> GetByIdAsync(int id, CancellationToken cancellationToken = default)
        {
            return await _context.Users
                .IgnoreQueryFilters()
                .FirstOrDefaultAsync(u => u.Id == id, cancellationToken);
        }

        public async Task<User?> GetByIdAndTenantAsync(int id, Guid tenantId, CancellationToken cancellationToken = default)
        {
            return await _context.Users
                .Include(u => u.Role)
                .FirstOrDefaultAsync(u => u.Id == id && u.TenantId == tenantId, cancellationToken);
        }

        public async Task<User?> GetByEmailAsync(string email, CancellationToken cancellationToken = default)
        {
            // Explicitly bypasses global query filter to allow authenticating users across tenants or unassigned users
            return await _context.Users
                .Include(u => u.Role)
                .IgnoreQueryFilters()
                .FirstOrDefaultAsync(u => u.Email == email, cancellationToken);
        }

        public async Task<bool> EmailExistsAsync(string email, CancellationToken cancellationToken = default)
        {
            // Explicitly bypasses global query filter to verify global email uniqueness across all tenants
            return await _context.Users
                .IgnoreQueryFilters()
                .AnyAsync(u => u.Email.ToLower() == email.Trim().ToLower(), cancellationToken);
        }

        public async Task<IEnumerable<User>> GetIamUsersByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default)
        {
            return await _context.Users
                .Include(u => u.Role)
                .Where(u => u.TenantId == tenantId && u.AccountType == AccountType.IAM)
                .OrderBy(u => u.Username)
                .ToListAsync(cancellationToken);
        }

        public async Task<User> AddAsync(User user, CancellationToken cancellationToken = default)
        {
            await _context.Users.AddAsync(user, cancellationToken);
            await _context.SaveChangesAsync(cancellationToken);
            return user;
        }

        public async Task<User> UpdateAsync(User user, CancellationToken cancellationToken = default)
        {
            _context.Users.Update(user);
            await _context.SaveChangesAsync(cancellationToken);
            return user;
        }

        public async Task<IEnumerable<Role>> GetRolesAsync(CancellationToken cancellationToken = default)
        {
            return await _context.Roles.AsNoTracking().OrderBy(r => r.Id).ToListAsync(cancellationToken);
        }

        public async Task<Role?> GetRoleByIdOrCodeAsync(int? roleId, string? roleCode, CancellationToken cancellationToken = default)
        {
            if (roleId.HasValue && roleId.Value > 0)
            {
                return await _context.Roles.FirstOrDefaultAsync(r => r.Id == roleId.Value, cancellationToken);
            }

            if (!string.IsNullOrWhiteSpace(roleCode))
            {
                var trimmed = roleCode.Trim();
                var normalized = trimmed.ToUpperInvariant();
                return await _context.Roles.FirstOrDefaultAsync(
                    r => r.NormalizedName == normalized || r.Name == trimmed,
                    cancellationToken);
            }

            return null;
        }
    }
}
