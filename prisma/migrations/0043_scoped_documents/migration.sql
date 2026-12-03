CREATE TABLE `ScopedDocument` (
    `id` VARCHAR(191) NOT NULL,
    `churchId` VARCHAR(191) NOT NULL,
    `scopeType` VARCHAR(191) NOT NULL,
    `scopeId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `mimeType` VARCHAR(191) NOT NULL,
    `size` INTEGER NOT NULL,
    `content` LONGTEXT NOT NULL,
    `createdBy` VARCHAR(191) NOT NULL,
    `archivedAt` DATETIME(3) NULL,
    `archivedBy` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    INDEX `ScopedDocument_churchId_scopeType_scopeId_archivedAt_idx`(`churchId`, `scopeType`, `scopeId`, `archivedAt`),
    INDEX `ScopedDocument_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `ScopedDocument` ADD CONSTRAINT `ScopedDocument_churchId_fkey` FOREIGN KEY (`churchId`) REFERENCES `Church`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

INSERT IGNORE INTO `Permission` (`id`, `name`) VALUES
  (UUID(), 'document:manage'),
  (UUID(), 'committee:expenditure:view'),
  (UUID(), 'committee:expenditure:create'),
  (UUID(), 'committee:expenditure:approve');
INSERT IGNORE INTO `RolePermission` (`id`, `roleId`, `permissionId`)
SELECT UUID(), r.`id`, p.`id` FROM `Role` r JOIN `Permission` p ON p.`name` IN ('document:manage', 'committee:expenditure:view', 'committee:expenditure:create', 'committee:expenditure:approve')
WHERE r.`name` = 'Church Administrator';
