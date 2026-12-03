-- Additive bi-annual Section audit history. Existing audit logs and finance
-- records remain untouched; completed cycles are append-only application state.
CREATE TABLE `SectionAuditCycle` (
  `id` VARCHAR(191) NOT NULL,
  `sectionId` VARCHAR(191) NOT NULL,
  `churchId` VARCHAR(191) NOT NULL,
  `periodStart` DATETIME(3) NOT NULL,
  `periodEnd` DATETIME(3) NOT NULL,
  `cycle` INTEGER NOT NULL,
  `status` VARCHAR(191) NOT NULL DEFAULT 'OPEN',
  `auditorId` VARCHAR(191) NOT NULL,
  `reviewerId` VARCHAR(191) NULL,
  `findings` TEXT NULL,
  `evidence` JSON NULL,
  `completedAt` DATETIME(3) NULL,
  `approvedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `SectionAuditCycle_sectionId_cycle_periodStart_periodEnd_key` (`sectionId`, `cycle`, `periodStart`, `periodEnd`),
  INDEX `SectionAuditCycle_sectionId_status_idx` (`sectionId`, `status`),
  INDEX `SectionAuditCycle_churchId_periodStart_idx` (`churchId`, `periodStart`),
  CONSTRAINT `SectionAuditCycle_sectionId_fkey` FOREIGN KEY (`sectionId`) REFERENCES `Section`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
