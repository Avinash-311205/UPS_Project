using Backend.Modules.Identity.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Backend.Infrastructure.Persistence.Configurations
{
    public class UserConfiguration : IEntityTypeConfiguration<User>
    {
        public void Configure(EntityTypeBuilder<User> builder)
        {
            builder.ToTable("Users");

            builder.HasKey(u => u.Id);

            builder.Property(u => u.Id)
                .ValueGeneratedOnAdd();

            builder.Property(u => u.Username)
                .IsRequired()
                .HasMaxLength(50);

            builder.Property(u => u.Email)
                .IsRequired()
                .HasMaxLength(254);

            builder.HasIndex(u => u.Email)
                .IsUnique()
                .HasDatabaseName("UX_Users_Email");

            builder.Property(u => u.PasswordHash)
                .IsRequired();

            builder.Property(u => u.TenantId)
                .IsRequired(false);

            builder.Property(u => u.AccountType)
                .IsRequired()
                .HasDefaultValue(Backend.Modules.Identity.Enums.AccountType.IAM);

            builder.Property(u => u.Status)
                .IsRequired()
                .HasDefaultValue(Backend.Modules.Identity.Enums.UserStatus.Active);

            builder.Property(u => u.SecurityStamp)
                .IsRequired()
                .HasMaxLength(36);

            builder.Property(u => u.CreatedAt)
                .IsRequired();

            builder.Property(u => u.UpdatedAt)
                .IsRequired(false);

            builder.Property(u => u.RootTenantId)
                .HasColumnType("char(36)")
                .HasComputedColumnSql("CASE WHEN AccountType = 1 THEN TenantId ELSE NULL END", stored: false);

            builder.HasIndex(u => u.RootTenantId)
                .IsUnique()
                .HasDatabaseName("UX_Users_RootTenantId");

            builder.Property(u => u.RoleId)
                .IsRequired(false);

            builder.HasOne(u => u.Role)
                .WithMany(r => r.Users)
                .HasForeignKey(u => u.RoleId)
                .IsRequired(false)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(u => u.Tenant)
                .WithMany(t => t.Users)
                .HasForeignKey(u => u.TenantId)
                .IsRequired(false)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }
}
