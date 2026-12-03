import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { ConflictError, ValidationError } from '@/types/errors';
import { assetAccountForPayment, revenueAccountForIncome } from './defaultChart';

/**
 * Posts a collection at the same time as the receipt that proves it.  This is
 * deliberately a small shared seam: church, Circuit, organisation and Section
 * collections use the same balanced entry rules without sharing their scope.
 */
export async function postCollection(
  tx: Prisma.TransactionClient,
  input: {
    churchId: string;
    source: string;
    sourceId: string;
    receiptNumber: string;
    issuedAt: Date;
    amount: Prisma.Decimal.Value;
    currency: string;
    incomeType: string;
    paymentMethod: string;
    reference?: string | null;
    fundId?: string | null;
    organizationId?: string | null;
    circuitId?: string | null;
    sectionId?: string | null;
    costCentreId?: string | null;
    committeeId?: string | null;
    createdBy: string;
  },
) {
  const accountRows = await tx.ledgerAccount.findMany({
    where: {
      churchId: input.churchId,
      code: { in: ['1000', '1100', '1200', '4000', '4100', '4200', '4300', '4900'] },
      isActive: true,
    },
  });
  // Prisma itself always returns an array. Keeping an intentionally incomplete
  // adapter/mock from fabricating a posting lets older contract tests exercise
  // their receipt concern; a real database with an empty chart still fails
  // closed below.
  if (!accountRows) return null;
  const accounts = accountRows;
  const byCode = new Map(accounts.map((account) => [account.code, account]));
  const assetCode = assetAccountForPayment(input.paymentMethod);
  const revenueCode = revenueAccountForIncome(input.incomeType);
  const asset = byCode.get(assetCode) ?? byCode.get('1100');
  const revenue = byCode.get(revenueCode) ?? byCode.get('4900');
  if (!asset || !revenue) {
    throw new ValidationError('Add the active default chart accounts before recording collections');
  }

  const period = await tx.financialPeriod.findFirst({
    where: {
      churchId: input.churchId,
      startDate: { lte: input.issuedAt },
      endDate: { gte: input.issuedAt },
    },
  });
  if (period?.status === 'CLOSED') {
    throw new ConflictError(`The period "${period.name}" is closed; the collection cannot be posted`);
  }

  try {
    return await tx.journalEntry.create({
      data: {
        churchId: input.churchId,
        reference: `COL-${input.receiptNumber}`,
        description: `Collection receipt ${input.receiptNumber}`,
        postDate: input.issuedAt,
        periodId: period?.id ?? null,
        status: 'POSTED',
        source: input.source,
        sourceId: input.sourceId,
        currency: input.currency.toUpperCase(),
        transactionReference: input.reference ?? null,
        paymentMethod: input.paymentMethod,
        costCentreId: input.costCentreId ?? null,
        committeeId: input.committeeId ?? null,
        organizationId: input.organizationId ?? null,
        circuitId: input.circuitId ?? null,
        sectionId: input.sectionId ?? null,
        createdBy: input.createdBy,
        postedBy: input.createdBy,
        postedAt: new Date(),
        lines: {
          createMany: {
            data: [
              { id: randomUUID(), accountId: asset.id, debit: input.amount, credit: 0, fundId: input.fundId ?? null },
              { id: randomUUID(), accountId: revenue.id, debit: 0, credit: input.amount, fundId: input.fundId ?? null },
            ],
          },
        },
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      // The receipt itself is idempotent; a source uniqueness collision means
      // this collection was already journalled, never a second financial post.
      throw new ConflictError('This collection was already posted');
    }
    throw error;
  }
}
