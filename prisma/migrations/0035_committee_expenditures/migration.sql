-- Additive request persistence for Board/Admin Committee and Connectional
-- Ministry staged approvals. No existing expenditure or approval history moves.
CREATE TABLE `CommitteeExpenditure` (
  `id` VARCHAR(191) NOT NULL,
  `committeeId` VARCHAR(191) NOT NULL,
  `churchId` VARCHAR(191) NOT NULL,
  `requestedBy` VARCHAR(191) NOT NULL,
  `amount` DECIMAL(65,30) NOT NULL,
  `currency` VARCHAR(191) NOT NULL DEFAULT 'USD',
  `purpose` VARCHAR(191) NOT NULL,
  `category` VARCHAR(191) NOT NULL,
  `attachments` JSON NULL,
  `status` VARCHAR(191) NOT NULL DEFAULT 'SUBMITTED',
  `approvedBy` VARCHAR(191) NULL,
  `approvedAt` DATETIME(3) NULL,
  `notes` TEXT NULL,
  `requestedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  INDEX `CommitteeExpenditure_committeeId_status_idx` (`committeeId`, `status`),
  INDEX `CommitteeExpenditure_churchId_idx` (`churchId`),
  CONSTRAINT `CommitteeExpenditure_committeeId_fkey` FOREIGN KEY (`committeeId`) REFERENCES `Committee`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
