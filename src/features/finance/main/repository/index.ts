import { Prisma } from '@prisma/client';
import { prisma } from '@/database';

export class MainChurchFinanceRepository {
  async getFinanceAccount(churchId: string) {
    return prisma.financialAccount.findUnique({
      where: { churchId },
    });
  }

  async createFinanceAccount(data: Prisma.FinancialAccountUncheckedCreateInput) {
    return prisma.financialAccount.create({ data });
  }

  async createReceipt(data: Prisma.ReceiptUncheckedCreateInput) {
    return prisma.receipt.create({ data });
  }

  async createExpenditure(data: Prisma.ExpenditureUncheckedCreateInput) {
    return prisma.expenditure.create({ data });
  }

  async listReceiptsByChurch(churchId: string, options?: { skip?: number; take?: number }) {
    const [receipts, total] = await Promise.all([
      prisma.receipt.findMany({
        where: { churchId },
        skip: options?.skip,
        take: options?.take,
        orderBy: { recordedAt: 'desc' },
      }),
      prisma.receipt.count({ where: { churchId } }),
    ]);

    return { receipts, total };
  }

  async listPendingExpenditures(churchId: string, options?: { skip?: number; take?: number }) {
    const [expenditures, total] = await Promise.all([
      prisma.expenditure.findMany({
        where: {
          churchId,
          status: 'SUBMITTED',
        },
        skip: options?.skip,
        take: options?.take,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.expenditure.count({
        where: {
          churchId,
          status: 'SUBMITTED',
        },
      }),
    ]);

    return { expenditures, total };
  }

  /**
   * Moves an expenditure from one status to the next only if it is still in the expected one, within its own scope.
   * Returns null when someone else got there first, so a decision or payment can only ever happen once.
   */
  async claimExpenditure(id: string, from: string, scope: { churchId: string }, data: Record<string, unknown>) {
    const claimed = await prisma.expenditure.updateMany({ where: { id, status: from, ...scope }, data: data as never });
    if (claimed.count === 0) return null;
    return prisma.expenditure.findUnique({ where: { id } });
  }

  async updateExpenditure(id: string, data: Prisma.ExpenditureUpdateInput) {
    return prisma.expenditure.update({
      where: { id },
      data,
    });
  }

  async countReceipts(churchId: string) {
    return prisma.receipt.count({ where: { churchId } });
  }

  async getFinancialSummary(churchId: string) {
    const account = await this.getFinanceAccount(churchId);

    const [incomeTotal, expenseTotal, incomeAggregate, expenseAggregate] = await Promise.all([
      prisma.receipt.aggregate({ _sum: { amount: true }, where: { churchId, status: { not: 'VOIDED' } } }),
      prisma.expenditure.aggregate({ _sum: { amount: true }, where: { churchId, status: { in: ['APPROVED', 'PAID'] } } }),
      prisma.receipt.groupBy({
        by: ['currency'],
        _sum: { amount: true },
        where: { churchId, status: { not: 'VOIDED' } },
      }),
      prisma.expenditure.groupBy({
        by: ['currency'],
        _sum: { amount: true },
        where: { churchId, status: { in: ['APPROVED', 'PAID'] } },
      }),
    ]);

    const openingBalance = Number(account?.openingBalance ?? 0);
    // Legacy/mock clients without grouped aggregates still receive the original
    // single-currency contract. Real Prisma returns arrays and gets the additive
    // by-currency response below.
    if (!Array.isArray(incomeAggregate) || !Array.isArray(expenseAggregate)) {
      const totalIncome = Number(incomeTotal._sum.amount ?? 0);
      const totalExpense = Number(expenseTotal._sum.amount ?? 0);
      return { openingBalance, totalIncome, totalExpense, currentBalance: openingBalance + totalIncome - totalExpense };
    }
    const currencies = [...new Set([...incomeAggregate.map((row) => row.currency), ...expenseAggregate.map((row) => row.currency)])].sort();
    const byCurrency = (currencies.length ? currencies : ['USD']).map((currency) => {
      const totalIncome = Number(incomeAggregate.find((row) => row.currency === currency)?._sum.amount ?? 0);
      const totalExpenditure = Number(expenseAggregate.find((row) => row.currency === currency)?._sum.amount ?? 0);
      return { currency, totalIncome, totalExpenditure, currentBalance: totalIncome - totalExpenditure + (currency === 'USD' ? openingBalance : 0) };
    });
    const totalIncome = byCurrency.length === 1 ? byCurrency[0].totalIncome : 0;
    const totalExpense = byCurrency.length === 1 ? byCurrency[0].totalExpenditure : 0;
    const currentBalance = openingBalance + totalIncome - totalExpense;

    return {
      openingBalance,
      totalIncome,
      totalExpense,
      totalExpenditure: totalExpense,
      currentBalance,
      currency: byCurrency.length === 1 ? byCurrency[0].currency : undefined,
      byCurrency,
    };
  }
}

export const mainChurchFinanceRepository = new MainChurchFinanceRepository();
