-- Additive compatibility links. Legacy leadership rows are deliberately retained
-- and are never changed by the Appointment migration.
ALTER TABLE `Appointment` ADD COLUMN `legacyAssignmentId` VARCHAR(191) NULL;
ALTER TABLE `Appointment` ADD COLUMN `legacyTermId` VARCHAR(191) NULL;
CREATE UNIQUE INDEX `Appointment_legacyAssignmentId_key` ON `Appointment`(`legacyAssignmentId`);
CREATE UNIQUE INDEX `Appointment_legacyTermId_key` ON `Appointment`(`legacyTermId`);
