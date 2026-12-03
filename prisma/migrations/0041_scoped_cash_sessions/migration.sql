-- Additive scoped cashier custody for receipts that belong to Sections or Circuits.
ALTER TABLE `SectionReceipt` ADD COLUMN `cashSessionId` VARCHAR(191) NULL;
CREATE INDEX `SectionReceipt_sectionId_cashSessionId_idx` ON `SectionReceipt`(`sectionId`, `cashSessionId`);
ALTER TABLE `CircuitReceipt` ADD COLUMN `cashSessionId` VARCHAR(191) NULL;
CREATE INDEX `CircuitReceipt_circuitId_cashSessionId_idx` ON `CircuitReceipt`(`circuitId`, `cashSessionId`);
CREATE TABLE `SectionCashSession` (
  `id` VARCHAR(191) NOT NULL, `sectionId` VARCHAR(191) NOT NULL, `churchId` VARCHAR(191) NOT NULL, `cashierId` VARCHAR(191) NOT NULL,
  `currency` VARCHAR(191) NOT NULL DEFAULT 'USD', `openingBalance` DECIMAL(14,2) NOT NULL DEFAULT 0, `status` VARCHAR(191) NOT NULL DEFAULT 'OPEN',
  `submittedAt` DATETIME(3) NULL, `submittedBy` VARCHAR(191) NULL, `reviewedAt` DATETIME(3) NULL, `reviewedBy` VARCHAR(191) NULL,
  `reviewNote` TEXT NULL, `countsJson` TEXT NULL, `snapshotJson` TEXT NULL, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`), INDEX `SectionCashSession_sectionId_status_idx` (`sectionId`,`status`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `CircuitCashSession` (
  `id` VARCHAR(191) NOT NULL, `circuitId` VARCHAR(191) NOT NULL, `churchId` VARCHAR(191) NOT NULL, `cashierId` VARCHAR(191) NOT NULL,
  `currency` VARCHAR(191) NOT NULL DEFAULT 'USD', `openingBalance` DECIMAL(14,2) NOT NULL DEFAULT 0, `status` VARCHAR(191) NOT NULL DEFAULT 'OPEN',
  `submittedAt` DATETIME(3) NULL, `submittedBy` VARCHAR(191) NULL, `reviewedAt` DATETIME(3) NULL, `reviewedBy` VARCHAR(191) NULL,
  `reviewNote` TEXT NULL, `countsJson` TEXT NULL, `snapshotJson` TEXT NULL, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`), INDEX `CircuitCashSession_circuitId_status_idx` (`circuitId`,`status`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
