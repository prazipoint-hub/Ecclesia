import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { createMockPrisma } from './helpers/mockPrisma';

const mocked = vi.hoisted(() => ({ prisma: undefined as unknown }));
vi.mock('@/database', async () => { const { createMockPrisma: make } = await import('./helpers/mockPrisma'); mocked.prisma = make(); return { prisma: mocked.prisma, default: mocked.prisma }; });
import { CommitteeExpenditureService } from '@/features/committees/service/expenditures';

const prisma = mocked.prisma as ReturnType<typeof createMockPrisma>;
const service = new CommitteeExpenditureService();
const COMMITTEE = 'committee-1';
const user = { id: 'u1', memberId: 'm1', churchId: 'church-1', email: 'u@test', permissions: [], sessionId: 's', tokenId: 't' };
const grant = (permission: string, scopeId = COMMITTEE) => [{ scopeType: 'COMMITTEE', scopeId, role: { permissions: [{ permission: { name: permission } }] } }];

beforeEach(() => {
  vi.resetAllMocks();
  prisma.$transaction.mockImplementation((async (arg: unknown) => typeof arg === 'function' ? (arg as (tx: typeof prisma) => unknown)(prisma) : Promise.all(arg as unknown[])) as never);
  prisma.committee.findUnique.mockResolvedValue({ id: COMMITTEE, churchId: 'church-1', name: 'Connectional Ministries' });
  prisma.committeeExpenditure.create.mockImplementation(async ({ data }: any) => ({ id: 'expense-1', ...data }));
  prisma.approvalWorkflowRun.upsert.mockImplementation(async ({ create }: any) => ({ id: 'workflow-1', ...create }));
  prisma.auditLog.create.mockResolvedValue({});
});

describe('committee staged expenditure requests', () => {
  test('Connectional Ministry requests create the exact five-stage run at the committee scope', async () => {
    prisma.scopedRoleAssignment.findMany.mockResolvedValue(grant('committee:expenditure:create'));
    const created = await service.create(user, COMMITTEE, { amount: 25, currency: 'usd', purpose: 'Outreach', category: 'PROGRAMME', attachments: ['quote.pdf'] });
    expect(created).toMatchObject({ committeeId: COMMITTEE, currency: 'USD', attachments: ['quote.pdf'] });
    expect(prisma.approvalWorkflowRun.upsert.mock.calls[0][0].create).toMatchObject({ workflowCode: 'CONNECTIONAL', scopeType: 'COMMITTEE', scopeId: COMMITTEE });
    expect(prisma.approvalWorkflowRun.upsert.mock.calls[0][0].create.steps.create.map((step: any) => step.position)).toEqual(['Ministry Coordinator', 'Connectional Ministries Chairperson', 'Finance Chairperson', 'Lay Leader', 'Treasurer']);
  });

  test('a Board/Admin committee receives the exact three-stage run and a different committee grant is denied', async () => {
    prisma.scopedRoleAssignment.findMany.mockResolvedValue(grant('committee:expenditure:create'));
    prisma.committee.findUnique.mockResolvedValue({ id: COMMITTEE, churchId: 'church-1', name: 'Board of Trustees' });
    await service.create(user, COMMITTEE, { amount: 25, currency: 'USD', purpose: 'Repairs', category: 'OPERATING' });
    expect(prisma.approvalWorkflowRun.upsert.mock.calls[0][0].create.steps.create.map((step: any) => step.position)).toEqual(['Finance Chairperson', 'Lay Leader', 'Treasurer']);
    await expect(service.create(user, 'other-committee', { amount: 25, currency: 'USD', purpose: 'Repairs', category: 'OPERATING' })).rejects.toThrow('committee:expenditure:create');
  });

  test('a Board decision advances only its current scoped stage and preserves workflow history', async () => {
    prisma.scopedRoleAssignment.findMany.mockResolvedValue(grant('committee:expenditure:approve'));
    prisma.committeeExpenditure.findUnique.mockResolvedValue({ id: 'expense-1', committeeId: COMMITTEE, requestedBy: 'requester', status: 'SUBMITTED' });
    prisma.approvalWorkflowRun.findUnique.mockResolvedValueOnce({
      id: 'run-1', scopeType: 'COMMITTEE', scopeId: COMMITTEE, status: 'PENDING', currentStage: 1,
      steps: [
        { id: 'step-1', stage: 1, position: 'Finance Chairperson', status: 'PENDING' },
        { id: 'step-2', stage: 2, position: 'Lay Leader', status: 'PENDING' },
        { id: 'step-3', stage: 3, position: 'Treasurer', status: 'PENDING' },
      ],
    });
    prisma.appointment.findFirst.mockResolvedValue({ id: 'appointment-1' });
    prisma.approvalWorkflowStep.updateMany.mockResolvedValue({ count: 1 });
    prisma.approvalWorkflowRun.update.mockResolvedValue({});
    prisma.approvalWorkflowRun.findUnique.mockResolvedValueOnce({ id: 'run-1', steps: [{ stage: 1, status: 'APPROVED' }, { stage: 2, status: 'PENDING' }] });

    const result = await service.decide(user, COMMITTEE, 'expense-1', true, 'budget checked');
    expect(result.workflow).toMatchObject({ id: 'run-1' });
    expect(prisma.approvalWorkflowStep.updateMany.mock.calls[0][0]).toMatchObject({ where: { id: 'step-1', status: 'PENDING' }, data: { status: 'APPROVED', appointmentId: 'appointment-1', comments: 'budget checked' } });
    expect(prisma.approvalWorkflowRun.update.mock.calls[0][0]).toMatchObject({ data: { currentStage: 2 } });
    expect(prisma.committeeExpenditure.updateMany).not.toHaveBeenCalled();
  });

  test('an intermediate rejection is final but retains the prior approved workflow history', async () => {
    prisma.scopedRoleAssignment.findMany.mockResolvedValue(grant('committee:expenditure:approve'));
    prisma.committeeExpenditure.findUnique.mockResolvedValue({ id: 'expense-1', committeeId: COMMITTEE, requestedBy: 'requester', status: 'SUBMITTED' });
    prisma.approvalWorkflowRun.findUnique.mockResolvedValueOnce({
      id: 'run-1', scopeType: 'COMMITTEE', scopeId: COMMITTEE, status: 'PENDING', currentStage: 2,
      steps: [
        { id: 'step-1', stage: 1, position: 'Finance Chairperson', status: 'APPROVED' },
        { id: 'step-2', stage: 2, position: 'Lay Leader', status: 'PENDING' },
        { id: 'step-3', stage: 3, position: 'Treasurer', status: 'PENDING' },
      ],
    }).mockResolvedValueOnce({ id: 'run-1', status: 'REJECTED', steps: [{ stage: 1, status: 'APPROVED' }, { stage: 2, status: 'REJECTED' }] });
    prisma.appointment.findFirst.mockResolvedValue({ id: 'appointment-2' });
    prisma.approvalWorkflowStep.updateMany.mockResolvedValue({ count: 1 });
    prisma.approvalWorkflowRun.update.mockResolvedValue({});
    prisma.committeeExpenditure.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.decide(user, COMMITTEE, 'expense-1', false, 'insufficient quotation');
    expect(prisma.committeeExpenditure.updateMany.mock.calls[0][0]).toMatchObject({ data: { status: 'REJECTED', notes: 'insufficient quotation' } });
    expect(result.workflow.steps).toEqual(expect.arrayContaining([expect.objectContaining({ stage: 1, status: 'APPROVED' }), expect.objectContaining({ stage: 2, status: 'REJECTED' })]));
  });
});
