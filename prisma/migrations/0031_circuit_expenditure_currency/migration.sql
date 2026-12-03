-- Preserve existing expenditure history while making cross-scope summaries
-- currency-safe. Historical records were recorded in the system default USD.
ALTER TABLE `CircuitExpenditure` ADD COLUMN `currency` VARCHAR(191) NOT NULL DEFAULT 'USD';
