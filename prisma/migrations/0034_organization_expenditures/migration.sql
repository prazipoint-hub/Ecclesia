-- Additive organisation expenditure requests.  Existing Circuit/church
-- expenditure and threshold approval records remain unchanged.
CREATE TABLE `OrganizationExpenditure` (
  `id` VARCHAR(191) NOT NULL,
  `organizationId` VARCHAR(191) NOT NULL,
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
  `approverNotes` TEXT NULL,
  `requestedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  INDEX `OrganizationExpenditure_organizationId_status_idx` (`organizationId`, `status`),
  INDEX `OrganizationExpenditure_churchId_idx` (`churchId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
