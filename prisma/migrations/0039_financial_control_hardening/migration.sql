-- Additive financial-control metadata. Historical expenditure remains USD by
-- its established default; new posting paths persist the supplied currency.
ALTER TABLE `Fund` ADD COLUMN `restrictionPurpose` VARCHAR(300) NULL;
ALTER TABLE `Expenditure` ADD COLUMN `currency` VARCHAR(3) NOT NULL DEFAULT 'USD';
CREATE INDEX `Expenditure_currency_idx` ON `Expenditure`(`currency`);
