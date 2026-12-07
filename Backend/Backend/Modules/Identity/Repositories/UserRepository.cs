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
                .FirstOrDefaultAsync(u => u.Id == id && u.TenantId == tenantId, cancellationToken);
        }

        public async Task<User?> GetByEmailAsync(string email, CancellationToken cancellationToken = default)
        {
            var identifier = email.Trim().ToLower();
            // Login lookup accepts either the registered email address or username.
            return await _context.Users
                .IgnoreQueryFilters()
                .FirstOrDefaultAsync(
                    u => u.Email.ToLower() == identifier || u.Username.ToLower() == identifier,
                    cancellationToken);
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
    }
}
