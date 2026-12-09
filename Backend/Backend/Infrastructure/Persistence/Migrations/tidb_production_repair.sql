-- ============================================================================
-- ResilienceX — TiDB v8.5 Cloud Phased, Idempotent Schema Repair Script
-- Target DB: TiDB Cloud (v8.5 / MySQL-compatible)
--
-- Safety Guarantees:
--   - Uses TiDB v8.5 native `ADD COLUMN IF NOT EXISTS`, `ADD [UNIQUE] INDEX IF NOT EXISTS`,
--     and `CREATE TABLE IF NOT EXISTS` (no T-SQL `IF ... BEGIN ... END` syntax).
--   - Uses `VIRTUAL` (NOT `STORED`) for `Users.RootTenantId` to match TiDB Cloud.
--   - Performs ZERO `UPDATE` / `DELETE` / `DROP` / `TRUNCATE` statements on production data.
--   - Does NOT rotate `SecurityStamp`s, alter user roles, or overwrite `TenantId`s.
--   - Does NOT assume blank `SecurityStamp` values are automatically populated;
--     explicitly inspects them in Phase 1 and blocks Phase 3A history insertion if any exist.
--   - Conditionally inserts `__EFMigrationsHistory` rows ONLY when 100% of that
--     migration's schema objects, constraints, and data invariants are verified.
--   - Separated into independently verifiable, resumable phases.
--
-- IMPORTANT: Execute ONE PHASE AT A TIME in TiDB Cloud SQL Editor and verify the
--            output of each phase's verification query before running the next.
-- ============================================================================


-- ============================================================================
-- PHASE 0: READ-ONLY PRE-FLIGHT INSPECTION (RUN FIRST & REVIEW OUTPUT)
-- Purpose: Inspect existing migrations, columns, indexes, and tables without
--          modifying anything.
-- ============================================================================
SELECT `MigrationId`, `ProductVersion`
FROM `__EFMigrationsHistory`
ORDER BY `MigrationId`;

SHOW COLUMNS FROM `Users`;
SHOW INDEX FROM `Users`;
SHOW COLUMNS FROM `LogisticsSystems`;
SHOW INDEX FROM `LogisticsSystems`;
SHOW COLUMNS FROM `Incidents`;
SHOW INDEX FROM `Incidents`;
SHOW COLUMNS FROM `SystemDependencies`;
SHOW TABLES;


-- ============================================================================
-- PHASE 1: NON-DESTRUCTIVE IAM / USERS SCHEMA PARITY (VIRTUAL RootTenantId)
-- Purpose: Ensure `Users` has every column/index expected by EF Core without
--          duplicating manually-applied columns and without modifying user rows.
-- Note: Uses VIRTUAL generated column (NEVER STORED).
--       If `Users` already has these columns/index, TiDB skips them as no-ops.
-- ============================================================================
ALTER TABLE `Users`
    ADD COLUMN IF NOT EXISTS `AccountType` int NOT NULL DEFAULT 2;

ALTER TABLE `Users`
    ADD COLUMN IF NOT EXISTS `Status` int NOT NULL DEFAULT 1;

ALTER TABLE `Users`
    ADD COLUMN IF NOT EXISTS `SecurityStamp` varchar(36) NOT NULL DEFAULT '';

ALTER TABLE `Users`
    ADD COLUMN IF NOT EXISTS `CreatedAt` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6);

ALTER TABLE `Users`
    ADD COLUMN IF NOT EXISTS `UpdatedAt` datetime(6) NULL;

ALTER TABLE `Users`
    ADD COLUMN IF NOT EXISTS `RootTenantId` char(36)
    GENERATED ALWAYS AS (CASE WHEN `AccountType` = 1 THEN `TenantId` ELSE NULL END) VIRTUAL;

ALTER TABLE `Users`
    ADD UNIQUE INDEX IF NOT EXISTS `UX_Users_RootTenantId` (`RootTenantId`);

ALTER TABLE `Users`
    ADD COLUMN IF NOT EXISTS `ApplicationRole` varchar(32) NOT NULL DEFAULT 'OperationsManager';

-- Phase 1 Verification:
--   1. Confirm `Users.RootTenantId` has `Extra` = `VIRTUAL GENERATED`.
--   2. Confirm `UX_Users_RootTenantId` exists.
--   3. Confirm zero rows have blank/null `SecurityStamp` or `ApplicationRole`.
--   4. Confirm zero duplicate Root (`AccountType = 1`) accounts exist per `TenantId`.
--   5. Confirm legacy user data-transformation invariants (if matching IDs exist).
SHOW COLUMNS FROM `Users`;
SHOW INDEX FROM `Users`;

SELECT `Id`, `Email`, `AccountType`, `TenantId`, `SecurityStamp`
FROM `Users`
WHERE `SecurityStamp` = '' OR `SecurityStamp` IS NULL;

SELECT `Id`, `Email`, `ApplicationRole`
FROM `Users`
WHERE `ApplicationRole` = '' OR `ApplicationRole` IS NULL;

SELECT `TenantId`, COUNT(*) AS `RootCount`
FROM `Users`
WHERE `AccountType` = 1 AND `TenantId` IS NOT NULL
GROUP BY `TenantId`
HAVING COUNT(*) > 1;

SELECT `Id`, `Email`, `TenantId`, `AccountType`, `Status`
FROM `Users`
WHERE (`Id` = 1 AND `TenantId` = '1ca3b8d4-1fa7-47bc-8b68-11c702086a4f')
   OR (`Id` = 3 AND `TenantId` = '418646de-f135-4ab5-bf7b-99b36e5d506f')
   OR (`Id` = 2 AND `TenantId` IS NULL);


-- ============================================================================
-- PHASE 2A: SYSTEMDEPENDENCIES & LOGISTICSSYSTEMS MISSING COLUMNS / INDEXES
-- Purpose: Reconcile missing base columns/indexes from 20261123053900_AddLogisticsSystems
--          (Environment, LifecycleStatus, CreatedAt, UpdatedAt) and new columns/
--          indexes from 20261209052302_AddOperationalDemoData.
-- Safe Defaults: Environment = 3 (Production), LifecycleStatus = 1 (Active),
--                HealthStatus = 0 (Unknown), CreatedAt = CURRENT_TIMESTAMP(6).
-- Expected LogisticsSystems column count after Phase 2A: 16 columns total.
-- ============================================================================
ALTER TABLE `SystemDependencies`
    ADD COLUMN IF NOT EXISTS `Description` varchar(200) NULL;

ALTER TABLE `LogisticsSystems`
    ADD COLUMN IF NOT EXISTS `Environment` int NOT NULL DEFAULT 3;

ALTER TABLE `LogisticsSystems`
    ADD COLUMN IF NOT EXISTS `LifecycleStatus` int NOT NULL DEFAULT 1;

ALTER TABLE `LogisticsSystems`
    ADD COLUMN IF NOT EXISTS `CreatedAt` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6);

ALTER TABLE `LogisticsSystems`
    ADD COLUMN IF NOT EXISTS `UpdatedAt` datetime(6) NULL;

ALTER TABLE `LogisticsSystems`
    ADD INDEX IF NOT EXISTS `IX_LogisticsSystems_TenantId` (`TenantId`);

ALTER TABLE `LogisticsSystems`
    ADD INDEX IF NOT EXISTS `IX_LogisticsSystems_TenantId_SystemType` (`TenantId`, `SystemType`);

ALTER TABLE `LogisticsSystems`
    ADD INDEX IF NOT EXISTS `IX_LogisticsSystems_TenantId_LifecycleStatus` (`TenantId`, `LifecycleStatus`);

ALTER TABLE `LogisticsSystems`
    ADD INDEX IF NOT EXISTS `IX_LogisticsSystems_TenantId_Name` (`TenantId`, `Name`);

ALTER TABLE `LogisticsSystems`
    ADD COLUMN IF NOT EXISTS `CpuUsagePercent` int NULL;

ALTER TABLE `LogisticsSystems`
    ADD COLUMN IF NOT EXISTS `HealthStatus` int NOT NULL DEFAULT 0;

ALTER TABLE `LogisticsSystems`
    ADD COLUMN IF NOT EXISTS `MemoryUsagePercent` int NULL;

ALTER TABLE `LogisticsSystems`
    ADD COLUMN IF NOT EXISTS `SystemCode` varchar(20) NULL;

ALTER TABLE `LogisticsSystems`
    ADD COLUMN IF NOT EXISTS `UptimePercent` decimal(5,2) NULL;

ALTER TABLE `LogisticsSystems`
    ADD UNIQUE INDEX IF NOT EXISTS `IX_LogisticsSystems_TenantId_SystemCode` (`TenantId`, `SystemCode`);

-- Phase 2A Verification (expected: 16 columns on LogisticsSystems):
SHOW COLUMNS FROM `SystemDependencies`;
SHOW COLUMNS FROM `LogisticsSystems`;
SHOW INDEX FROM `LogisticsSystems`;


-- ============================================================================
-- PHASE 2B: INCIDENTS MISSING COLUMNS / INDEX
-- Purpose: Add DetectionSource, IncidentCode, and IX_Incidents_TenantId_IncidentCode
--          expected by Incident entity and 20261209052302_AddOperationalDemoData.
-- ============================================================================
ALTER TABLE `Incidents`
    ADD COLUMN IF NOT EXISTS `DetectionSource` varchar(100) NULL;

ALTER TABLE `Incidents`
    ADD COLUMN IF NOT EXISTS `IncidentCode` varchar(20) NULL;

ALTER TABLE `Incidents`
    ADD UNIQUE INDEX IF NOT EXISTS `IX_Incidents_TenantId_IncidentCode` (`TenantId`, `IncidentCode`);

-- Phase 2B Verification:
SHOW COLUMNS FROM `Incidents`;
SHOW INDEX FROM `Incidents`;


-- ============================================================================
-- PHASE 2C: CREATE MISSING OPERATIONAL DATA TABLES (20261209052302)
-- Purpose: Create AttackSimulationResults, ContinuityPlans, Shipments, and
--          TemporaryShipmentRecords with exact EF Core types, PKs, FKs, and indexes.
-- ============================================================================
CREATE TABLE IF NOT EXISTS `AttackSimulationResults` (
    `Id` char(36) NOT NULL,
    `TenantId` char(36) NOT NULL,
    `TestCode` varchar(20) NOT NULL,
    `Scenario` varchar(100) NOT NULL,
    `TargetSystemCode` varchar(20) NOT NULL,
    `DetectionResult` varchar(30) NOT NULL,
    `ContinuityResult` varchar(30) NOT NULL,
    `CreatedAt` datetime(6) NOT NULL,
    PRIMARY KEY (`Id`),
    UNIQUE KEY `IX_AttackSimulationResults_TenantId_TestCode` (`TenantId`, `TestCode`),
    CONSTRAINT `FK_AttackSimulationResults_Tenants_TenantId`
        FOREIGN KEY (`TenantId`) REFERENCES `Tenants` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE `AttackSimulationResults`
    ADD UNIQUE INDEX IF NOT EXISTS `IX_AttackSimulationResults_TenantId_TestCode` (`TenantId`, `TestCode`);

CREATE TABLE IF NOT EXISTS `ContinuityPlans` (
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
    UNIQUE KEY `IX_ContinuityPlans_TenantId_PlanCode` (`TenantId`, `PlanCode`),
    CONSTRAINT `FK_ContinuityPlans_Tenants_TenantId`
        FOREIGN KEY (`TenantId`) REFERENCES `Tenants` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE `ContinuityPlans`
    ADD UNIQUE INDEX IF NOT EXISTS `IX_ContinuityPlans_TenantId_PlanCode` (`TenantId`, `PlanCode`);

CREATE TABLE IF NOT EXISTS `Shipments` (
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
    UNIQUE KEY `IX_Shipments_TenantId_ShipmentCode` (`TenantId`, `ShipmentCode`),
    CONSTRAINT `FK_Shipments_Tenants_TenantId`
        FOREIGN KEY (`TenantId`) REFERENCES `Tenants` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE `Shipments`
    ADD UNIQUE INDEX IF NOT EXISTS `IX_Shipments_TenantId_ShipmentCode` (`TenantId`, `ShipmentCode`);

CREATE TABLE IF NOT EXISTS `TemporaryShipmentRecords` (
    `Id` char(36) NOT NULL,
    `TenantId` char(36) NOT NULL,
    `RecordCode` varchar(20) NOT NULL,
    `ShipmentCode` varchar(20) NOT NULL,
    `Activity` varchar(100) NOT NULL,
    `OperatorCode` varchar(20) NOT NULL,
    `SyncStatus` varchar(20) NOT NULL,
    `CreatedAt` datetime(6) NOT NULL,
    PRIMARY KEY (`Id`),
    UNIQUE KEY `IX_TemporaryShipmentRecords_TenantId_RecordCode` (`TenantId`, `RecordCode`),
    CONSTRAINT `FK_TemporaryShipmentRecords_Tenants_TenantId`
        FOREIGN KEY (`TenantId`) REFERENCES `Tenants` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE `TemporaryShipmentRecords`
    ADD UNIQUE INDEX IF NOT EXISTS `IX_TemporaryShipmentRecords_TenantId_RecordCode` (`TenantId`, `RecordCode`);

-- Phase 2C Verification:
SHOW TABLES;
SHOW COLUMNS FROM `AttackSimulationResults`;
SHOW COLUMNS FROM `ContinuityPlans`;
SHOW COLUMNS FROM `Shipments`;
SHOW COLUMNS FROM `TemporaryShipmentRecords`;


-- ============================================================================
-- PHASE 3: CONDITIONAL EF CORE MIGRATION HISTORY RECONCILIATION
-- Purpose: Insert each MigrationId ONLY if 100% of that migration's schema
--          objects, constraints, ordering prerequisites, and data invariants
--          are verified, and the MigrationId is not already recorded.
-- ============================================================================

-- 3A. 20261124103000_AddIamUserManagement
--     Requires: 20261123141555_AddIncidents applied, all 6 Users columns (with VIRTUAL
--     RootTenantId), UX_Users_RootTenantId, zero blank SecurityStamps, zero duplicate
--     Root accounts per Tenant, and reconciled legacy User 1/2/3 AccountType rows.
INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
SELECT '20261124103000_AddIamUserManagement', '10.0.12'
FROM DUAL
WHERE EXISTS (
    SELECT 1 FROM `__EFMigrationsHistory` WHERE `MigrationId` = '20261123141555_AddIncidents'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Users' AND COLUMN_NAME = 'AccountType'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Users' AND COLUMN_NAME = 'Status'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Users' AND COLUMN_NAME = 'SecurityStamp'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Users' AND COLUMN_NAME = 'CreatedAt'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Users' AND COLUMN_NAME = 'UpdatedAt'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'Users'
      AND COLUMN_NAME = 'RootTenantId'
      AND UPPER(`EXTRA`) LIKE '%VIRTUAL%'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Users' AND INDEX_NAME = 'UX_Users_RootTenantId'
)
AND NOT EXISTS (
    SELECT 1 FROM `Users` WHERE `SecurityStamp` = '' OR `SecurityStamp` IS NULL
)
AND NOT EXISTS (
    SELECT 1 FROM (
        SELECT `TenantId`
        FROM `Users`
        WHERE `AccountType` = 1 AND `TenantId` IS NOT NULL
        GROUP BY `TenantId`
        HAVING COUNT(*) > 1
    ) AS `DuplicateRoots`
)
AND NOT EXISTS (
    SELECT 1 FROM `Users`
    WHERE `Id` = 1 AND `TenantId` = '1ca3b8d4-1fa7-47bc-8b68-11c702086a4f' AND `AccountType` <> 1
)
AND NOT EXISTS (
    SELECT 1 FROM `Users`
    WHERE `Id` = 3 AND `TenantId` = '418646de-f135-4ab5-bf7b-99b36e5d506f' AND `AccountType` <> 1
)
AND NOT EXISTS (
    SELECT 1 FROM `Users`
    WHERE `Id` = 2 AND `TenantId` IS NULL AND `AccountType` <> 2
)
AND NOT EXISTS (
    SELECT 1 FROM `__EFMigrationsHistory` WHERE `MigrationId` = '20261124103000_AddIamUserManagement'
);

-- 3B. 20261130061600_AddApplicationRole
--     Requires: 3A recorded, Users.ApplicationRole column present, and zero blank values.
INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
SELECT '20261130061600_AddApplicationRole', '10.0.12'
FROM DUAL
WHERE EXISTS (
    SELECT 1 FROM `__EFMigrationsHistory` WHERE `MigrationId` = '20261124103000_AddIamUserManagement'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Users' AND COLUMN_NAME = 'ApplicationRole'
)
AND NOT EXISTS (
    SELECT 1 FROM `Users` WHERE `ApplicationRole` = '' OR `ApplicationRole` IS NULL
)
AND NOT EXISTS (
    SELECT 1 FROM `__EFMigrationsHistory` WHERE `MigrationId` = '20261130061600_AddApplicationRole'
);

-- 3C. 20261201033112_SyncUserSchemaSnapshot
--     Requires: 3A and 3B already recorded (empty Up(), repairs snapshot alignment).
INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
SELECT '20261201033112_SyncUserSchemaSnapshot', '10.0.12'
FROM DUAL
WHERE EXISTS (
    SELECT 1 FROM `__EFMigrationsHistory` WHERE `MigrationId` = '20261124103000_AddIamUserManagement'
)
AND EXISTS (
    SELECT 1 FROM `__EFMigrationsHistory` WHERE `MigrationId` = '20261130061600_AddApplicationRole'
)
AND NOT EXISTS (
    SELECT 1 FROM `__EFMigrationsHistory` WHERE `MigrationId` = '20261201033112_SyncUserSchemaSnapshot'
);

-- 3D. 20261209052302_AddOperationalDemoData
--     Requires: 3C recorded, all 4 LogisticsSystems base columns + 4 base indexes,
--     all 8 new columns, all 4 new tables, all 4 foreign keys, and all 6 unique indexes.
INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
SELECT '20261209052302_AddOperationalDemoData', '10.0.12'
FROM DUAL
WHERE EXISTS (
    SELECT 1 FROM `__EFMigrationsHistory` WHERE `MigrationId` = '20261201033112_SyncUserSchemaSnapshot'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'SystemDependencies' AND COLUMN_NAME = 'Description'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'LogisticsSystems' AND COLUMN_NAME = 'Environment'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'LogisticsSystems' AND COLUMN_NAME = 'LifecycleStatus'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'LogisticsSystems' AND COLUMN_NAME = 'CreatedAt'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'LogisticsSystems' AND COLUMN_NAME = 'UpdatedAt'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'LogisticsSystems' AND COLUMN_NAME = 'CpuUsagePercent'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'LogisticsSystems' AND COLUMN_NAME = 'HealthStatus'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'LogisticsSystems' AND COLUMN_NAME = 'MemoryUsagePercent'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'LogisticsSystems' AND COLUMN_NAME = 'SystemCode'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'LogisticsSystems' AND COLUMN_NAME = 'UptimePercent'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Incidents' AND COLUMN_NAME = 'DetectionSource'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Incidents' AND COLUMN_NAME = 'IncidentCode'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.TABLES
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'AttackSimulationResults'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.TABLES
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'ContinuityPlans'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.TABLES
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Shipments'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.TABLES
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'TemporaryShipmentRecords'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'AttackSimulationResults'
      AND CONSTRAINT_NAME = 'FK_AttackSimulationResults_Tenants_TenantId' AND CONSTRAINT_TYPE = 'FOREIGN KEY'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'ContinuityPlans'
      AND CONSTRAINT_NAME = 'FK_ContinuityPlans_Tenants_TenantId' AND CONSTRAINT_TYPE = 'FOREIGN KEY'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Shipments'
      AND CONSTRAINT_NAME = 'FK_Shipments_Tenants_TenantId' AND CONSTRAINT_TYPE = 'FOREIGN KEY'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'TemporaryShipmentRecords'
      AND CONSTRAINT_NAME = 'FK_TemporaryShipmentRecords_Tenants_TenantId' AND CONSTRAINT_TYPE = 'FOREIGN KEY'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'LogisticsSystems' AND INDEX_NAME = 'IX_LogisticsSystems_TenantId'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'LogisticsSystems' AND INDEX_NAME = 'IX_LogisticsSystems_TenantId_SystemType'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'LogisticsSystems' AND INDEX_NAME = 'IX_LogisticsSystems_TenantId_LifecycleStatus'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'LogisticsSystems' AND INDEX_NAME = 'IX_LogisticsSystems_TenantId_Name'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'LogisticsSystems' AND INDEX_NAME = 'IX_LogisticsSystems_TenantId_SystemCode'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Incidents' AND INDEX_NAME = 'IX_Incidents_TenantId_IncidentCode'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'AttackSimulationResults' AND INDEX_NAME = 'IX_AttackSimulationResults_TenantId_TestCode'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'ContinuityPlans' AND INDEX_NAME = 'IX_ContinuityPlans_TenantId_PlanCode'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Shipments' AND INDEX_NAME = 'IX_Shipments_TenantId_ShipmentCode'
)
AND EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'TemporaryShipmentRecords' AND INDEX_NAME = 'IX_TemporaryShipmentRecords_TenantId_RecordCode'
)
AND NOT EXISTS (
    SELECT 1 FROM `__EFMigrationsHistory` WHERE `MigrationId` = '20261209052302_AddOperationalDemoData'
);

-- Phase 3 Verification (expected: all 12 migrations listed in chronological order):
SELECT `MigrationId`, `ProductVersion`
FROM `__EFMigrationsHistory`
ORDER BY `MigrationId`;
