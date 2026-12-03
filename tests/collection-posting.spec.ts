import { describe, expect, test, vi } from 'vitest';
import { postCollection } from '@/features/accounting/service/collectionPosting';

const accounts = [
  { id: 'cash', code: '1000' },
  { id: 'offering', code: '4100' },
  { id: 'other', code: '4900' },
];

function transaction(overrides: Record<string, unknown> = {}) {
  return {
    ledgerAccount: { findMany: vi.fn().mockResolvedValue(accounts) },
    financialPeriod: { findFirst: vi.fn().mockResolvedValue(null) },
    journalEntry: { create: vi.fn().mockResolvedValue({ id: 'je-1' }) },
    ...overrides,
  } as any;
}

describe('atomic scoped collection posting', () => {
  test('posts a balanced, currency-preserving organisation collection with exact dimensions', async () => {
    const tx = transaction();
    await postCollection(tx, {
      churchId: 'church-1', source: 'ORGANIZATION_RECEIPT', sourceId: 'or-1', receiptNumber: 'ORG-1', issuedAt: new Date('2026-07-01'),
      amount: 42.5, currency: 'ZAR', incomeType: 'OFFERING', paymentMethod: 'CASH', reference: 'POS-1',
      organizationId: 'umyf', costCentreId: 'youth', committeeId: 'committee-1', fundId: 'fund-1', createdBy: 'cashier-1',
    });
    const data = tx.journalEntry.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ source: 'ORGANIZATION_RECEIPT', sourceId: 'or-1', organizationId: 'umyf', currency: 'ZAR', paymentMethod: 'CASH', transactionReference: 'POS-1' });
    expect(data.lines.createMany.data).toEqual([
      expect.objectContaining({ accountId: 'cash', debit: 42.5, credit: 0, fundId: 'fund-1' }),
      expect.objectContaining({ accountId: 'offering', debit: 0, credit: 42.5, fundId: 'fund-1' }),
    ]);
  });

  test('fails closed before a receipt transaction can commit when the chart is unavailable or period is closed', async () => {
    const empty = transaction({ ledgerAccount: { findMany: vi.fn().mockResolvedValue([]) } });
    await expect(postCollection(empty, { churchId: 'church-1', source: 'SECTION_RECEIPT', sourceId: 'sr-1', receiptNumber: 'SEC-1', issuedAt: new Date(), amount: 10, currency: 'USD', incomeType: 'OFFERING', paymentMethod: 'CASH', sectionId: 's1', createdBy: 'u1' })).rejects.toThrow('default chart');
    expect(empty.journalEntry.create).not.toHaveBeenCalled();

    const closed = transaction({ financialPeriod: { findFirst: vi.fn().mockResolvedValue({ id: 'p1', name: 'June', status: 'CLOSED' }) } });
    await expect(postCollection(closed, { churchId: 'church-1', source: 'CIRCUIT_RECEIPT', sourceId: 'cr-1', receiptNumber: 'CIR-1', issuedAt: new Date(), amount: 10, currency: 'USD', incomeType: 'OFFERING', paymentMethod: 'CASH', circuitId: 'c1', createdBy: 'u1' })).rejects.toThrow('closed');
    expect(closed.journalEntry.create).not.toHaveBeenCalled();
  });
});
