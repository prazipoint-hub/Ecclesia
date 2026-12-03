/**
 * Read-only evidence capture for the protected migration rehearsal.  Run this
 * only with DATABASE_URL pointed at a restored, non-production clone:
 *
 *   npx tsx scripts/migration-rehearsal-snapshot.ts > before.json
 *   npx prisma migrate deploy
 *   npx tsx scripts/migration-rehearsal-snapshot.ts > after.json
 *
 * It intentionally performs no schema or data writes.
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const models = [
  'user', 'member', 'conference', 'district', 'circuit', 'miniConference',
  'section', 'organization', 'organizationMembership', 'committee',
  'positionDefinition', 'appointment', 'leadershipAssignment', 'leadershipTerm',
  'scopedRoleAssignment', 'receipt', 'organizationReceipt', 'cashSession',
  'organizationCashSession', 'expenditure', 'organizationExpenditure',
  'committeeExpenditure', 'approvalWorkflowRun', 'approvalWorkflowStep',
  'sectionAuditCycle', 'sectionReceipt', 'sectionJournalEntry', 'journalEntry',
  'journalLine', 'fund', 'budget', 'budgetItem',
] as const;

const count = async (model: typeof models[number]) => (prisma[model] as { count: () => Promise<number> }).count();
const number = (value: unknown) => Number(value ?? 0);

async function main() {
  const counts = Object.fromEntries(await Promise.all(models.map(async (model) => [model, await count(model)])));
  const [
    receipts, organizationReceipts, sectionReceipts, expenditures, organizationExpenditures,
    journalLines, budgetItems, duplicateMembers, duplicateUsers, userMemberLinks, orphanUsers,
    orphanAppointments, orphanGrants,
  ] = await Promise.all([
    prisma.receipt.groupBy({ by: ['churchId', 'currency'], _sum: { amount: true } }),
    prisma.organizationReceipt.groupBy({ by: ['organizationId', 'currency'], _sum: { amount: true } }),
    prisma.sectionReceipt.groupBy({ by: ['sectionId', 'currency'], _sum: { amount: true } }),
    prisma.expenditure.groupBy({ by: ['churchId', 'currency'], _sum: { amount: true } }),
    prisma.organizationExpenditure.groupBy({ by: ['organizationId', 'currency'], _sum: { amount: true } }),
    prisma.journalLine.findMany({ select: { debit: true, credit: true, fundId: true, entry: { select: { currency: true, circuitId: true, organizationId: true, sectionId: true } } } }),
    prisma.budgetItem.findMany({ select: { amount: true, consumedAmount: true, accountId: true, fundId: true, costCentreId: true, budget: { select: { churchId: true, fiscalYear: true, currency: true, status: true } } } }),
    prisma.member.groupBy({ by: ['churchId', 'phone'], _count: { _all: true }, having: { phone: { _count: { gt: 1 } } } }),
    prisma.user.groupBy({ by: ['email'], _count: { _all: true }, having: { email: { _count: { gt: 1 } } } }),
    prisma.user.count({ where: { memberId: { not: null } } }),
    prisma.user.count({ where: { memberId: { not: null }, member: { is: null } } }),
    prisma.appointment.count({ where: { member: { is: null } } }),
    prisma.scopedRoleAssignment.count({ where: { role: { is: null } } }),
  ]);

  const journalByScopeCurrency = new Map<string, { debit: number; credit: number }>();
  const journalByFundCurrency = new Map<string, { debit: number; credit: number }>();
  for (const line of journalLines) {
    const scope = line.entry.organizationId ? `ORGANIZATION:${line.entry.organizationId}`
      : line.entry.sectionId ? `SECTION:${line.entry.sectionId}`
        : line.entry.circuitId ? `CIRCUIT:${line.entry.circuitId}` : 'CHURCH';
    const key = `${scope}:${line.entry.currency}`;
    const prior = journalByScopeCurrency.get(key) ?? { debit: 0, credit: 0 };
    prior.debit += number(line.debit); prior.credit += number(line.credit);
    journalByScopeCurrency.set(key, prior);
    if (line.fundId) {
      const fundKey = `${line.fundId}:${line.entry.currency}`;
      const priorFund = journalByFundCurrency.get(fundKey) ?? { debit: 0, credit: 0 };
      priorFund.debit += number(line.debit); priorFund.credit += number(line.credit);
      journalByFundCurrency.set(fundKey, priorFund);
    }
  }

  process.stdout.write(`${JSON.stringify({
    capturedAt: new Date().toISOString(), readOnly: true, counts,
    totals: {
      receipts: receipts.map((row) => ({ ...row, amount: number(row._sum.amount) })),
      organizationReceipts: organizationReceipts.map((row) => ({ ...row, amount: number(row._sum.amount) })),
      sectionReceipts: sectionReceipts.map((row) => ({ ...row, amount: number(row._sum.amount) })),
      expenditures: expenditures.map((row) => ({ ...row, amount: number(row._sum.amount) })),
    organizationExpenditures: organizationExpenditures.map((row) => ({ ...row, amount: number(row._sum.amount) })),
      budgets: budgetItems.map((row) => ({
        churchId: row.budget.churchId, fiscalYear: row.budget.fiscalYear, currency: row.budget.currency,
        status: row.budget.status, accountId: row.accountId, fundId: row.fundId, costCentreId: row.costCentreId,
        amount: number(row.amount), consumedAmount: number(row.consumedAmount),
      })),
      journals: [...journalByScopeCurrency.entries()].map(([scopeCurrency, totals]) => ({ scopeCurrency, ...totals })),
      journalsByFund: [...journalByFundCurrency.entries()].map(([fundCurrency, totals]) => ({ fundCurrency, ...totals })),
    },
    integrity: {
      duplicateMemberPhoneWithinChurch: duplicateMembers.map((row) => ({ churchId: row.churchId, phone: row.phone, count: row._count._all })),
      duplicateUserEmail: duplicateUsers.map((row) => ({ email: row.email, count: row._count._all })),
      userMemberLinks, orphanUsers, orphanAppointments, orphanScopedGrants: orphanGrants,
    },
  }, null, 2)}\n`);
}

main().finally(() => prisma.$disconnect());
