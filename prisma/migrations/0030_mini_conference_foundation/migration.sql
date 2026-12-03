-- Configurable Mini-Conferences are additive district gatherings. Existing
-- circuits and hierarchy records are untouched.
CREATE TABLE `MiniConference` (
    `id` VARCHAR(191) NOT NULL,
    `districtId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'ACTIVE',
    `startsAt` DATETIME(3) NULL,
    `endsAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `MiniConference_districtId_name_key`(`districtId`, `name`),
    INDEX `MiniConference_districtId_status_idx`(`districtId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `MiniConferenceCircuit` (
    `id` VARCHAR(191) NOT NULL,
    `miniConferenceId` VARCHAR(191) NOT NULL,
    `circuitId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `MiniConferenceCircuit_miniConferenceId_circuitId_key`(`miniConferenceId`, `circuitId`),
    INDEX `MiniConferenceCircuit_circuitId_idx`(`circuitId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `MiniConference` ADD CONSTRAINT `MiniConference_districtId_fkey` FOREIGN KEY (`districtId`) REFERENCES `District`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `MiniConferenceCircuit` ADD CONSTRAINT `MiniConferenceCircuit_miniConferenceId_fkey` FOREIGN KEY (`miniConferenceId`) REFERENCES `MiniConference`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `MiniConferenceCircuit` ADD CONSTRAINT `MiniConferenceCircuit_circuitId_fkey` FOREIGN KEY (`circuitId`) REFERENCES `Circuit`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE `MiniConferenceProgramme` (
    `id` VARCHAR(191) NOT NULL,
    `miniConferenceId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `programmeType` VARCHAR(191) NOT NULL,
    `organizationId` VARCHAR(191) NULL,
    `startsAt` DATETIME(3) NOT NULL,
    `endsAt` DATETIME(3) NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'PLANNED',
    `createdBy` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX `MiniConferenceProgramme_miniConferenceId_startsAt_idx`(`miniConferenceId`, `startsAt`),
    INDEX `MiniConferenceProgramme_organizationId_idx`(`organizationId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `MiniConferenceProgramme` ADD CONSTRAINT `MiniConferenceProgramme_miniConferenceId_fkey` FOREIGN KEY (`miniConferenceId`) REFERENCES `MiniConference`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
