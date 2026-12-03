-- Expand only: legacy organisation balances and all existing finance history are untouched.
CREATE TABLE `OrganizationCashSession` (
  `id` VARCHAR(191) NOT NULL, `organizationId` VARCHAR(191) NOT NULL, `churchId` VARCHAR(191) NOT NULL,
  `sessionNumber` VARCHAR(191) NOT NULL, `cashierId` VARCHAR(191) NOT NULL, `currency` VARCHAR(191) NOT NULL DEFAULT 'USD',
  `openingBalance` DECIMAL(65,30) NOT NULL DEFAULT 0, `status` VARCHAR(191) NOT NULL DEFAULT 'OPEN',
  `openedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `closedAt` DATETIME(3) NULL,
  `submittedAt` DATETIME(3) NULL, `submittedBy` VARCHAR(191) NULL, `reviewedAt` DATETIME(3) NULL,
  `reviewedBy` VARCHAR(191) NULL, `countsJson` TEXT NULL, `snapshotJson` TEXT NULL, `reviewNote` TEXT NULL,
  `submissionNo` INTEGER NOT NULL DEFAULT 0, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `OrganizationCashSession_organizationId_sessionNumber_key`(`organizationId`,`sessionNumber`),
  INDEX `OrganizationCashSession_organizationId_status_idx`(`organizationId`,`status`), INDEX `OrganizationCashSession_churchId_idx`(`churchId`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `OrganizationReceipt` (
  `id` VARCHAR(191) NOT NULL, `organizationId` VARCHAR(191) NOT NULL, `churchId` VARCHAR(191) NOT NULL,
  `memberId` VARCHAR(191) NULL, `cashSessionId` VARCHAR(191) NULL, `receiptNumber` VARCHAR(191) NOT NULL,
  `incomeType` VARCHAR(191) NOT NULL, `amount` DECIMAL(65,30) NOT NULL, `currency` VARCHAR(191) NOT NULL,
  `paymentMethod` VARCHAR(191) NOT NULL, `reference` VARCHAR(191) NULL, `status` VARCHAR(191) NOT NULL DEFAULT 'ISSUED',
  `issuedBy` VARCHAR(191) NOT NULL, `issuedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `idempotencyKey` VARCHAR(191) NULL, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `OrganizationReceipt_organizationId_receiptNumber_key`(`organizationId`,`receiptNumber`),
  UNIQUE INDEX `OrganizationReceipt_organizationId_idempotencyKey_key`(`organizationId`,`idempotencyKey`),
  INDEX `OrganizationReceipt_organizationId_cashSessionId_idx`(`organizationId`,`cashSessionId`), INDEX `OrganizationReceipt_churchId_idx`(`churchId`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
