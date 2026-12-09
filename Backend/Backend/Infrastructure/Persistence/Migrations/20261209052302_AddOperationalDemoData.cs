using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Backend.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddOperationalDemoData : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Description",
                table: "SystemDependencies",
                type: "varchar(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "CpuUsagePercent",
                table: "LogisticsSystems",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "HealthStatus",
                table: "LogisticsSystems",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "MemoryUsagePercent",
                table: "LogisticsSystems",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SystemCode",
                table: "LogisticsSystems",
                type: "varchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "UptimePercent",
                table: "LogisticsSystems",
                type: "decimal(5,2)",
                precision: 5,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "DetectionSource",
                table: "Incidents",
                type: "varchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "IncidentCode",
                table: "Incidents",
                type: "varchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "AttackSimulationResults",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "char(36)", nullable: false),
                    TenantId = table.Column<Guid>(type: "char(36)", nullable: false),
                    TestCode = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false),
                    Scenario = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: false),
                    TargetSystemCode = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false),
                    DetectionResult = table.Column<string>(type: "varchar(30)", maxLength: 30, nullable: false),
                    ContinuityResult = table.Column<string>(type: "varchar(30)", maxLength: 30, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AttackSimulationResults", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AttackSimulationResults_Tenants_TenantId",
                        column: x => x.TenantId,
                        principalTable: "Tenants",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySQL:Charset", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "ContinuityPlans",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "char(36)", nullable: false),
                    TenantId = table.Column<Guid>(type: "char(36)", nullable: false),
                    PlanCode = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false),
                    IncidentCode = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false),
                    AffectedSystemCode = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false),
                    RecommendedAction = table.Column<string>(type: "varchar(300)", maxLength: 300, nullable: false),
                    Approval = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ContinuityPlans", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ContinuityPlans_Tenants_TenantId",
                        column: x => x.TenantId,
                        principalTable: "Tenants",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySQL:Charset", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "Shipments",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "char(36)", nullable: false),
                    TenantId = table.Column<Guid>(type: "char(36)", nullable: false),
                    ShipmentCode = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false),
                    Origin = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: false),
                    Destination = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: false),
                    Vehicle = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false),
                    Status = table.Column<string>(type: "varchar(30)", maxLength: 30, nullable: false),
                    Priority = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Shipments", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Shipments_Tenants_TenantId",
                        column: x => x.TenantId,
                        principalTable: "Tenants",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySQL:Charset", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "TemporaryShipmentRecords",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "char(36)", nullable: false),
                    TenantId = table.Column<Guid>(type: "char(36)", nullable: false),
                    RecordCode = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false),
                    ShipmentCode = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false),
                    Activity = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: false),
                    OperatorCode = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false),
                    SyncStatus = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TemporaryShipmentRecords", x => x.Id);
                    table.ForeignKey(
                        name: "FK_TemporaryShipmentRecords_Tenants_TenantId",
                        column: x => x.TenantId,
                        principalTable: "Tenants",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySQL:Charset", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_LogisticsSystems_TenantId_SystemCode",
                table: "LogisticsSystems",
                columns: new[] { "TenantId", "SystemCode" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Incidents_TenantId_IncidentCode",
                table: "Incidents",
                columns: new[] { "TenantId", "IncidentCode" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_AttackSimulationResults_TenantId_TestCode",
                table: "AttackSimulationResults",
                columns: new[] { "TenantId", "TestCode" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ContinuityPlans_TenantId_PlanCode",
                table: "ContinuityPlans",
                columns: new[] { "TenantId", "PlanCode" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Shipments_TenantId_ShipmentCode",
                table: "Shipments",
                columns: new[] { "TenantId", "ShipmentCode" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_TemporaryShipmentRecords_TenantId_RecordCode",
                table: "TemporaryShipmentRecords",
                columns: new[] { "TenantId", "RecordCode" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AttackSimulationResults");

            migrationBuilder.DropTable(
                name: "ContinuityPlans");

            migrationBuilder.DropTable(
                name: "Shipments");

            migrationBuilder.DropTable(
                name: "TemporaryShipmentRecords");

            migrationBuilder.DropIndex(
                name: "IX_LogisticsSystems_TenantId_SystemCode",
                table: "LogisticsSystems");

            migrationBuilder.DropIndex(
                name: "IX_Incidents_TenantId_IncidentCode",
                table: "Incidents");

            migrationBuilder.DropColumn(
                name: "Description",
                table: "SystemDependencies");

            migrationBuilder.DropColumn(
                name: "CpuUsagePercent",
                table: "LogisticsSystems");

            migrationBuilder.DropColumn(
                name: "HealthStatus",
                table: "LogisticsSystems");

            migrationBuilder.DropColumn(
                name: "MemoryUsagePercent",
                table: "LogisticsSystems");

            migrationBuilder.DropColumn(
                name: "SystemCode",
                table: "LogisticsSystems");

            migrationBuilder.DropColumn(
                name: "UptimePercent",
                table: "LogisticsSystems");

            migrationBuilder.DropColumn(
                name: "DetectionSource",
                table: "Incidents");

            migrationBuilder.DropColumn(
                name: "IncidentCode",
                table: "Incidents");
        }
    }
}
