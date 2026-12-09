using Backend.Modules.OperationalData.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Backend.Infrastructure.Persistence.Configurations
{
    public class ShipmentRecordConfiguration : IEntityTypeConfiguration<ShipmentRecord>
    {
        public void Configure(EntityTypeBuilder<ShipmentRecord> builder)
        {
            builder.ToTable("Shipments");
            builder.HasKey(shipment => shipment.Id);
            builder.Property(shipment => shipment.ShipmentCode).IsRequired().HasMaxLength(20);
            builder.Property(shipment => shipment.Origin).IsRequired().HasMaxLength(100);
            builder.Property(shipment => shipment.Destination).IsRequired().HasMaxLength(100);
            builder.Property(shipment => shipment.Vehicle).IsRequired().HasMaxLength(20);
            builder.Property(shipment => shipment.Status).IsRequired().HasMaxLength(30);
            builder.Property(shipment => shipment.Priority).IsRequired().HasMaxLength(20);
            builder.HasOne(shipment => shipment.Tenant)
                .WithMany()
                .HasForeignKey(shipment => shipment.TenantId)
                .OnDelete(DeleteBehavior.Restrict);
            builder.HasIndex(shipment => new { shipment.TenantId, shipment.ShipmentCode }).IsUnique();
        }
    }

    public class ContinuityPlanConfiguration : IEntityTypeConfiguration<ContinuityPlan>
    {
        public void Configure(EntityTypeBuilder<ContinuityPlan> builder)
        {
            builder.ToTable("ContinuityPlans");
            builder.HasKey(plan => plan.Id);
            builder.Property(plan => plan.PlanCode).IsRequired().HasMaxLength(20);
            builder.Property(plan => plan.IncidentCode).IsRequired().HasMaxLength(20);
            builder.Property(plan => plan.AffectedSystemCode).IsRequired().HasMaxLength(20);
            builder.Property(plan => plan.RecommendedAction).IsRequired().HasMaxLength(300);
            builder.Property(plan => plan.Approval).IsRequired().HasMaxLength(20);
            builder.HasOne(plan => plan.Tenant)
                .WithMany()
                .HasForeignKey(plan => plan.TenantId)
                .OnDelete(DeleteBehavior.Restrict);
            builder.HasIndex(plan => new { plan.TenantId, plan.PlanCode }).IsUnique();
        }
    }

    public class TemporaryShipmentRecordConfiguration : IEntityTypeConfiguration<TemporaryShipmentRecord>
    {
        public void Configure(EntityTypeBuilder<TemporaryShipmentRecord> builder)
        {
            builder.ToTable("TemporaryShipmentRecords");
            builder.HasKey(record => record.Id);
            builder.Property(record => record.RecordCode).IsRequired().HasMaxLength(20);
            builder.Property(record => record.ShipmentCode).IsRequired().HasMaxLength(20);
            builder.Property(record => record.Activity).IsRequired().HasMaxLength(100);
            builder.Property(record => record.OperatorCode).IsRequired().HasMaxLength(20);
            builder.Property(record => record.SyncStatus).IsRequired().HasMaxLength(20);
            builder.HasOne(record => record.Tenant)
                .WithMany()
                .HasForeignKey(record => record.TenantId)
                .OnDelete(DeleteBehavior.Restrict);
            builder.HasIndex(record => new { record.TenantId, record.RecordCode }).IsUnique();
        }
    }

    public class AttackSimulationResultConfiguration : IEntityTypeConfiguration<AttackSimulationResult>
    {
        public void Configure(EntityTypeBuilder<AttackSimulationResult> builder)
        {
            builder.ToTable("AttackSimulationResults");
            builder.HasKey(result => result.Id);
            builder.Property(result => result.TestCode).IsRequired().HasMaxLength(20);
            builder.Property(result => result.Scenario).IsRequired().HasMaxLength(100);
            builder.Property(result => result.TargetSystemCode).IsRequired().HasMaxLength(20);
            builder.Property(result => result.DetectionResult).IsRequired().HasMaxLength(30);
            builder.Property(result => result.ContinuityResult).IsRequired().HasMaxLength(30);
            builder.HasOne(result => result.Tenant)
                .WithMany()
                .HasForeignKey(result => result.TenantId)
                .OnDelete(DeleteBehavior.Restrict);
            builder.HasIndex(result => new { result.TenantId, result.TestCode }).IsUnique();
        }
    }
}
