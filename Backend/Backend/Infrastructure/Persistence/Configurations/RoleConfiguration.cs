using Backend.Modules.Identity.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Backend.Infrastructure.Persistence.Configurations
{
    public class RoleConfiguration : IEntityTypeConfiguration<Role>
    {
        public void Configure(EntityTypeBuilder<Role> builder)
        {
            builder.ToTable("Roles");

            builder.HasKey(r => r.Id);

            builder.Property(r => r.Id)
                .ValueGeneratedNever();

            builder.Property(r => r.Name)
                .IsRequired()
                .HasMaxLength(50);

            builder.Property(r => r.NormalizedName)
                .IsRequired()
                .HasMaxLength(50);

            builder.HasIndex(r => r.NormalizedName)
                .IsUnique()
                .HasDatabaseName("UX_Roles_NormalizedName");

            builder.Property(r => r.Description)
                .IsRequired()
                .HasMaxLength(255);

            builder.HasData(
                new Role
                {
                    Id = 1,
                    Name = "Admin",
                    NormalizedName = "ADMIN",
                    Description = "Operational administrator for logistics systems, dependencies, and business operations."
                },
                new Role
                {
                    Id = 2,
                    Name = "Hub Operator",
                    NormalizedName = "HUB_OPERATOR",
                    Description = "Operational monitoring, impact analysis, and frontline incident response."
                },
                new Role
                {
                    Id = 3,
                    Name = "Security Manager",
                    NormalizedName = "SECURITY_MANAGER",
                    Description = "Continuity monitoring, impact analysis, and incident investigation."
                }
            );
        }
    }
}
