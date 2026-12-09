START TRANSACTION;
ALTER TABLE `Users` ADD `AccountType` int NOT NULL DEFAULT 2;

ALTER TABLE `Users` ADD `Status` int NOT NULL DEFAULT 1;

ALTER TABLE `Users` ADD `SecurityStamp` varchar(36) NOT NULL DEFAULT '';

ALTER TABLE `Users` ADD `CreatedAt` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6);

ALTER TABLE `Users` ADD `UpdatedAt` datetime(6) NULL;

ALTER TABLE Users ADD COLUMN RootTenantId char(36) GENERATED ALWAYS AS (CASE WHEN AccountType = 1 THEN TenantId ELSE NULL END) STORED;

CREATE UNIQUE INDEX UX_Users_RootTenantId ON Users (RootTenantId);

UPDATE Users SET AccountType = 1, SecurityStamp = UUID(), UpdatedAt = UTC_TIMESTAMP(6) WHERE Id = 1 AND TenantId = '1ca3b8d4-1fa7-47bc-8b68-11c702086a4f';

UPDATE Users SET AccountType = 1, SecurityStamp = UUID(), UpdatedAt = UTC_TIMESTAMP(6) WHERE Id = 3 AND TenantId = '418646de-f135-4ab5-bf7b-99b36e5d506f';

UPDATE Users SET AccountType = 2, SecurityStamp = UUID(), UpdatedAt = UTC_TIMESTAMP(6) WHERE Id = 2 AND TenantId IS NULL;

INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
VALUES ('20261124103000_AddIamUserManagement', '10.0.12');

ALTER TABLE `Users` ADD `ApplicationRole` varchar(32) NOT NULL DEFAULT 'OperationsManager';

INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
VALUES ('20261130061600_AddApplicationRole', '10.0.12');

INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
VALUES ('20261201033112_SyncUserSchemaSnapshot', '10.0.12');

ALTER TABLE `SystemDependencies` ADD `Description` varchar(200) NULL;

ALTER TABLE `LogisticsSystems` ADD `CpuUsagePercent` int NULL;

ALTER TABLE `LogisticsSystems` ADD `HealthStatus` int NOT NULL DEFAULT 0;

ALTER TABLE `LogisticsSystems` ADD `MemoryUsagePercent` int NULL;

ALTER TABLE `LogisticsSystems` ADD `SystemCode` varchar(20) NULL;

ALTER TABLE `LogisticsSystems` ADD `UptimePercent` decimal(5,2) NULL;

ALTER TABLE `Incidents` ADD `DetectionSource` varchar(100) NULL;

ALTER TABLE `Incidents` ADD `IncidentCode` varchar(20) NULL;

CREATE TABLE `AttackSimulationResults` (
    `Id` char(36) NOT NULL,
    `TenantId` char(36) NOT NULL,
    `TestCode` varchar(20) NOT NULL,
    `Scenario` varchar(100) NOT NULL,
    `TargetSystemCode` varchar(20) NOT NULL,
    `DetectionResult` varchar(30) NOT NULL,
    `ContinuityResult` varchar(30) NOT NULL,
    `CreatedAt` datetime(6) NOT NULL,
    PRIMARY KEY (`Id`),
    CONSTRAINT `FK_AttackSimulationResults_Tenants_TenantId` FOREIGN KEY (`TenantId`) REFERENCES `Tenants` (`Id`) ON DELETE RESTRICT
);

CREATE TABLE `ContinuityPlans` (
    `Id` char(36) NOT NULL,
    `TenantId` char(36) NOT NULL,
    `PlanCode` varchar(20) NOT NULL,
    `IncidentCode` varchar(20) NOT NULL,
    `AffectedSystemCode` varchar(20) NOT NULL,
    `RecommendedAction` varchar(300) NOT NULL,
    `Approval` varchar(20) NOT NULL,
    `CreatedAt` datetime(6) NOT NULL,
    `UpdatedAt` datetime(6) NULL,
    PRIMARY KEY (`Id`),
    CONSTRAINT `FK_ContinuityPlans_Tenants_TenantId` FOREIGN KEY (`TenantId`) REFERENCES `Tenants` (`Id`) ON DELETE RESTRICT
);

CREATE TABLE `Shipments` (
    `Id` char(36) NOT NULL,
    `TenantId` char(36) NOT NULL,
    `ShipmentCode` varchar(20) NOT NULL,
    `Origin` varchar(100) NOT NULL,
    `Destination` varchar(100) NOT NULL,
    `Vehicle` varchar(20) NOT NULL,
    `Status` varchar(30) NOT NULL,
    `Priority` varchar(20) NOT NULL,
    `CreatedAt` datetime(6) NOT NULL,
    PRIMARY KEY (`Id`),
    CONSTRAINT `FK_Shipments_Tenants_TenantId` FOREIGN KEY (`TenantId`) REFERENCES `Tenants` (`Id`) ON DELETE RESTRICT
);

CREATE TABLE `TemporaryShipmentRecords` (
    `Id` char(36) NOT NULL,
    `TenantId` char(36) NOT NULL,
    `RecordCode` varchar(20) NOT NULL,
    `ShipmentCode` varchar(20) NOT NULL,
    `Activity` varchar(100) NOT NULL,
    `OperatorCode` varchar(20) NOT NULL,
    `SyncStatus` varchar(20) NOT NULL,
    `CreatedAt` datetime(6) NOT NULL,
    PRIMARY KEY (`Id`),
    CONSTRAINT `FK_TemporaryShipmentRecords_Tenants_TenantId` FOREIGN KEY (`TenantId`) REFERENCES `Tenants` (`Id`) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX `IX_LogisticsSystems_TenantId_SystemCode` ON `LogisticsSystems` (`TenantId`, `SystemCode`);

CREATE UNIQUE INDEX `IX_Incidents_TenantId_IncidentCode` ON `Incidents` (`TenantId`, `IncidentCode`);

CREATE UNIQUE INDEX `IX_AttackSimulationResults_TenantId_TestCode` ON `AttackSimulationResults` (`TenantId`, `TestCode`);

CREATE UNIQUE INDEX `IX_ContinuityPlans_TenantId_PlanCode` ON `ContinuityPlans` (`TenantId`, `PlanCode`);

CREATE UNIQUE INDEX `IX_Shipments_TenantId_ShipmentCode` ON `Shipments` (`TenantId`, `ShipmentCode`);

CREATE UNIQUE INDEX `IX_TemporaryShipmentRecords_TenantId_RecordCode` ON `TemporaryShipmentRecords` (`TenantId`, `RecordCode`);

INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
VALUES ('20261209052302_AddOperationalDemoData', '10.0.12');

COMMIT;

