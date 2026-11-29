using Backend.Modules.Incidents.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Backend.Infrastructure.Persistence.Configurations
{
    public class IncidentAuditLogConfiguration : IEntityTypeConfiguration<IncidentAuditLog>
    {
        public void Configure(EntityTypeBuilder<IncidentAuditLog> builder)
        {
            builder.ToTable("IncidentAuditLogs");

            builder.HasKey(a => a.Id);

            builder.Property(a => a.Id)
                .ValueGeneratedOnAdd();

            builder.Property(a => a.TenantId)
                .IsRequired();

            builder.Property(a => a.IncidentId)
                .IsRequired();

            builder.Property(a => a.ActorUserId)
                .IsRequired();

            builder.Property(a => a.ActionType)
                .IsRequired()
                .HasMaxLength(50);

            builder.Property(a => a.OldStatus)
                .HasMaxLength(50);

            builder.Property(a => a.NewStatus)
                .HasMaxLength(50);

            builder.Property(a => a.OldSeverity)
                .HasMaxLength(50);

            builder.Property(a => a.NewSeverity)
                .HasMaxLength(50);

            builder.Property(a => a.Notes)
                .HasMaxLength(2000);

            builder.Property(a => a.TimestampUtc)
                .IsRequired();

            builder.HasOne(a => a.Tenant)
                .WithMany()
                .HasForeignKey(a => a.TenantId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(a => a.Incident)
                .WithMany(i => i.AuditLogs)
                .HasForeignKey(a => a.IncidentId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(a => a.ActorUser)
                .WithMany()
                .HasForeignKey(a => a.ActorUserId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasIndex(a => a.TenantId);
            builder.HasIndex(a => new { a.TenantId, a.IncidentId });
            builder.HasIndex(a => new { a.TenantId, a.TimestampUtc });
        }
    }
}
