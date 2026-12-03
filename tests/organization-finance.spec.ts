import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { createMockPrisma } from './helpers/mockPrisma';
const mocked = vi.hoisted(() => ({ prisma: undefined as unknown }));
vi.mock('@/database', async () => { const { createMockPrisma: make } = await import('./helpers/mockPrisma'); mocked.prisma = make(); return { prisma: mocked.prisma, default: mocked.prisma }; });
import { OrganizationFinanceService } from '@/features/organizations/service/finance';

const prisma = mocked.prisma as ReturnType<typeof createMockPrisma>;
const finance = new OrganizationFinanceService();
const ORG = 'umyf'; const OTHER = 'rrw';
const user = { id: 'u1', churchId: 'church-1', memberId: 'm1', email: 'u@test', permissions: [], sessionId: 's', tokenId: 't' };
const grant = (permission: string, scopeId = ORG) => [{ scopeType: 'ORGANIZATION', scopeId, role: { permissions: [{ permission: { name: permission } }] } }];

beforeEach(() => {
  vi.resetAllMocks();
  prisma.$transaction.mockImplementation((async (arg: any) => typeof arg === 'function' ? arg(prisma) : Promise.all(arg)) as never);
  prisma.organization.findUnique.mockResolvedValue({ id: ORG, churchId: 'church-1', organizationType: 'UMYF' });
  prisma.organizationCashSession.count.mockResolvedValue(0);
  prisma.organizationCashSession.findFirst.mockResolvedValue(null);
  prisma.organizationCashSession.create.mockImplementation(async ({ data }: any) => ({ id: 'session-1', status: 'OPEN', ...data }));
  prisma.organizationReceipt.count.mockResolvedValue(0);
  prisma.organizationReceipt.create.mockImplementation(async ({ data }: any) => ({ id: 'receipt-1', ...data }));
  prisma.ledgerAccount.findMany.mockResolvedValue([{ id: 'cash', code: '1000' }, { id: 'offering', code: '4100' }, { id: 'other', code: '4900' }]);
  prisma.financialPeriod.findFirst.mockResolvedValue(null);
  prisma.journalEntry.create.mockImplementation(async ({ data }: any) => ({ id: 'journal-1', ...data }));
  prisma.auditLog.create.mockResolvedValue({});
  prisma.scopedRoleAssignment.findMany.mockResolvedValue([]);
});

describe('organisation scoped finance', () => {
  test('UMYF receipt is atomic, scoped and attached to its cashier session', async () => {
    prisma.scopedRoleAssignment.findMany.mockResolvedValue(grant('organization_finance:cash_session:manage'));
    await finance.open(user, ORG, 10, 'usd');
    prisma.scopedRoleAssignment.findMany.mockResolvedValue(grant('organization_finance:receipt:create'));
    prisma.organizationCashSession.findFirst.mockResolvedValue({ id: 'session-1' });
    const receipt = await finance.receipt(user, ORG, { incomeType: 'OFFERING', amount: 5, currency: 'usd', paymentMethod: 'CASH', reference: 'r1' }, 'key-1');
    expect(receipt).toMatchObject({ organizationId: ORG, cashSessionId: 'session-1', currency: 'USD' });
    expect(prisma.auditLog.create).toHaveBeenCalled();
    expect(prisma.journalEntry.create.mock.calls[0][0].data).toMatchObject({ source: 'ORGANIZATION_RECEIPT', sourceId: 'receipt-1', organizationId: ORG, currency: 'USD', paymentMethod: 'CASH' });
  });
  test('fails the collection transaction when the required journal cannot be posted', async () => {
    prisma.scopedRoleAssignment.findMany.mockResolvedValue(grant('organization_finance:receipt:create'));
    prisma.journalEntry.create.mockRejectedValue(new Error('ledger unavailable'));
    await expect(finance.receipt(user, ORG, { incomeType: 'OFFERING', amount: 5, currency: 'USD', paymentMethod: 'CASH' })).rejects.toThrow('ledger unavailable');
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });
  test('a grant for UMYF cannot be replayed against RRW/MUMC/MGSS/JSS', async () => {
    prisma.scopedRoleAssignment.findMany.mockResolvedValue(grant('organization_finance:view'));
    for (const id of [OTHER, 'mumc', 'mgss', 'jss']) await expect(finance.summary(user, id)).rejects.toThrow('organization_finance:view');
  });
  test('reprinting is read-only and cannot cross an organisation boundary', async () => {
    prisma.scopedRoleAssignment.findMany.mockResolvedValue(grant('organization_finance:view'));
    prisma.organizationReceipt.findFirst.mockResolvedValue({ id: 'receipt-1', organizationId: ORG, receiptNumber: 'ORG-00000001', amount: 5, currency: 'USD' });
    await expect(finance.receiptForPrint(user, ORG, 'receipt-1')).resolves.toMatchObject({ receiptNumber: 'ORG-00000001' });
    expect(prisma.organizationReceipt.create).not.toHaveBeenCalled();
    await expect(finance.receiptForPrint(user, OTHER, 'receipt-1')).rejects.toThrow('organization_finance:view');
  });
  test('submitted sessions freeze ordinary receipt editing and prevent self review', async () => {
    prisma.scopedRoleAssignment.findMany.mockResolvedValue(grant('organization_finance:cash_session:manage'));
    prisma.organizationCashSession.findUnique.mockResolvedValue({ id: 'session-1', organizationId: ORG, cashierId: 'm1', currency: 'USD', openingBalance: 0, status: 'OPEN' });
    prisma.organizationReceipt.groupBy.mockResolvedValue([{ currency: 'USD', paymentMethod: 'CASH', incomeType: 'OFFERING', _sum: { amount: 20 } }]);
    prisma.organizationCashSession.updateMany.mockResolvedValue({ count: 1 });
    await finance.submit(user, ORG, 'session-1', [{ currency: 'USD', counted: 20 }]);
    expect(prisma.organizationCashSession.updateMany.mock.calls[0][0].data.status).toBe('SUBMITTED');
    prisma.scopedRoleAssignment.findMany.mockResolvedValue(grant('organization_finance:cash_session:review'));
    prisma.organizationCashSession.findUnique.mockResolvedValue({ id: 'session-1', organizationId: ORG, cashierId: 'm1', submittedBy: 'u1', status: 'SUBMITTED' });
    await expect(finance.review(user, ORG, 'session-1', true, 'received')).rejects.toThrow('own cashier session');
  });
  test('organisation expenditure starts the exact staged workflow without widening the organisation scope', async () => {
    prisma.scopedRoleAssignment.findMany.mockResolvedValue(grant('organization_finance:expenditure:create'));
    prisma.organizationExpenditure.create.mockImplementation(async ({ data }: any) => ({ id: 'expense-1', ...data }));
    prisma.approvalWorkflowRun.upsert.mockImplementation(async ({ create }: any) => ({ id: 'workflow-1', ...create }));
    const created = await finance.createExpenditure(user, ORG, { amount: 25, currency: 'usd', purpose: 'Materials', category: 'PROGRAMME', attachments: ['quote.pdf'] });
    expect(created).toMatchObject({ organizationId: ORG, currency: 'USD', attachments: ['quote.pdf'] });
    expect(prisma.approvalWorkflowRun.upsert.mock.calls[0][0].create).toMatchObject({ workflowCode: 'ORGANIZATION', expenditureKind: 'ORGANIZATION', scopeType: 'ORGANIZATION', scopeId: ORG });
    expect(prisma.approvalWorkflowRun.upsert.mock.calls[0][0].create.steps.create.map((step: any) => step.position)).toEqual(['Finance Chairperson', 'President', 'Treasurer']);
    prisma.scopedRoleAssignment.findMany.mockResolvedValue(grant('organization_finance:expenditure:create'));
    await expect(finance.createExpenditure(user, OTHER, { amount: 25, currency: 'USD', purpose: 'Materials', category: 'PROGRAMME' })).rejects.toThrow('organization_finance:expenditure:create');
  });
});
