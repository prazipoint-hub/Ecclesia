-- Additive budget-control state. Existing budgets retain their historical USD denomination.
ALTER TABLE `Budget` ADD COLUMN `currency` VARCHAR(3) NOT NULL DEFAULT 'USD';
ALTER TABLE `BudgetItem` ADD COLUMN `costCentreId` VARCHAR(191) NULL;
ALTER TABLE `BudgetItem` ADD COLUMN `consumedAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0;
CREATE INDEX `BudgetItem_costCentreId_idx` ON `BudgetItem`(`costCentreId`);
