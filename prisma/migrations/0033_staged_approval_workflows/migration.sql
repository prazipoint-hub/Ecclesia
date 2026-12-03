-- Expand only. Threshold-era ExpenditureApproval and expenditure rows remain readable as legacy history.
CREATE TABLE `ApprovalWorkflowRun` (
 `id` VARCHAR(191) NOT NULL, `workflowCode` VARCHAR(191) NOT NULL, `expenditureId` VARCHAR(191) NOT NULL,
 `expenditureKind` VARCHAR(191) NOT NULL, `churchId` VARCHAR(191) NOT NULL, `scopeType` VARCHAR(191) NOT NULL,
 `scopeId` VARCHAR(191) NOT NULL, `status` VARCHAR(191) NOT NULL DEFAULT 'PENDING', `currentStage` INTEGER NOT NULL DEFAULT 1,
 `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `completedAt` DATETIME(3) NULL,
 UNIQUE INDEX `ApprovalWorkflowRun_expenditureKind_expenditureId_key`(`expenditureKind`,`expenditureId`),
 INDEX `ApprovalWorkflowRun_scopeType_scopeId_status_idx`(`scopeType`,`scopeId`,`status`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `ApprovalWorkflowStep` (
 `id` VARCHAR(191) NOT NULL, `runId` VARCHAR(191) NOT NULL, `stage` INTEGER NOT NULL, `position` VARCHAR(191) NOT NULL,
 `status` VARCHAR(191) NOT NULL DEFAULT 'PENDING', `approverId` VARCHAR(191) NULL, `appointmentId` VARCHAR(191) NULL,
 `decisionAt` DATETIME(3) NULL, `comments` TEXT NULL,
 UNIQUE INDEX `ApprovalWorkflowStep_runId_stage_key`(`runId`,`stage`), INDEX `ApprovalWorkflowStep_runId_status_idx`(`runId`,`status`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `ApprovalWorkflowStep` ADD CONSTRAINT `ApprovalWorkflowStep_runId_fkey` FOREIGN KEY (`runId`) REFERENCES `ApprovalWorkflowRun`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
