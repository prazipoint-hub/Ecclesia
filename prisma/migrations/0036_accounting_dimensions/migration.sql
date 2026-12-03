-- Additive accounting dimensions. Existing journal history remains unchanged
-- and therefore retains its original financial meaning.
CREATE TABLE `CostCentre` (
  `id` VARCHAR(191) NOT NULL,
  `churchId` VARCHAR(191) NOT NULL,
  `code` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `description` VARCHAR(191) NULL,
  `scopeType` VARCHAR(191) NULL,
  `scopeId` VARCHAR(191) NULL,
  `isActive` BOOLEAN NOT NULL DEFAULT true,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `CostCentre_churchId_code_key` (`churchId`, `code`),
  INDEX `CostCentre_churchId_scopeType_scopeId_idx` (`churchId`, `scopeType`, `scopeId`),
  CONSTRAINT `CostCentre_churchId_fkey` FOREIGN KEY (`churchId`) REFERENCES `Church`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `JournalEntry`
  ADD COLUMN `currency` VARCHAR(191) NOT NULL DEFAULT 'USD',
  ADD COLUMN `transactionReference` VARCHAR(191) NULL,
  ADD COLUMN `paymentMethod` VARCHAR(191) NULL,
  ADD COLUMN `costCentreId` VARCHAR(191) NULL,
  ADD COLUMN `committeeId` VARCHAR(191) NULL,
  ADD COLUMN `organizationId` VARCHAR(191) NULL,
  ADD COLUMN `circuitId` VARCHAR(191) NULL,
  ADD COLUMN `sectionId` VARCHAR(191) NULL,
  ADD INDEX `JournalEntry_costCentreId_idx` (`costCentreId`),
  ADD INDEX `JournalEntry_committeeId_idx` (`committeeId`),
  ADD INDEX `JournalEntry_organizationId_idx` (`organizationId`),
  ADD INDEX `JournalEntry_circuitId_idx` (`circuitId`),
  ADD INDEX `JournalEntry_sectionId_idx` (`sectionId`),
  ADD INDEX `JournalEntry_currency_idx` (`currency`),
  ADD CONSTRAINT `JournalEntry_costCentreId_fkey` FOREIGN KEY (`costCentreId`) REFERENCES `CostCentre`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
