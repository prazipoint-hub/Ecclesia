-- Additive currency marker for existing Section expenditure history. Existing
-- rows retain USD, matching the prior SectionFinancialAccount default.
ALTER TABLE `SectionExpenditure`
  ADD COLUMN `currency` VARCHAR(191) NOT NULL DEFAULT 'USD',
  ADD INDEX `SectionExpenditure_sectionId_currency_idx` (`sectionId`, `currency`);
