ALTER TABLE `SectionAuditCycle` ADD COLUMN `checklist` JSON NULL;

CREATE TABLE `SectionAuditFinding` (
  `id` VARCHAR(191) NOT NULL,
  `auditId` VARCHAR(191) NOT NULL,
  `title` VARCHAR(191) NOT NULL,
  `description` TEXT NOT NULL,
  `severity` VARCHAR(191) NOT NULL DEFAULT 'MEDIUM',
  `owner` VARCHAR(191) NULL,
  `raisedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `dueDate` DATETIME(3) NULL,
  `managementResponse` TEXT NULL,
  `status` VARCHAR(191) NOT NULL DEFAULT 'OPEN',
  `remediationNotes` TEXT NULL,
  `completedAt` DATETIME(3) NULL,
  `createdBy` VARCHAR(191) NOT NULL,
  `updatedAt` DATETIME(3) NOT NULL,
  INDEX `SectionAuditFinding_auditId_status_idx`(`auditId`, `status`),
  INDEX `SectionAuditFinding_dueDate_idx`(`dueDate`),
  PRIMARY KEY (`id`),
  CONSTRAINT `SectionAuditFinding_auditId_fkey` FOREIGN KEY (`auditId`) REFERENCES `SectionAuditCycle`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
