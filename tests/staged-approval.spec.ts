import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { createMockPrisma } from './helpers/mockPrisma';
const mocked = vi.hoisted(() => ({ prisma: undefined as unknown }));
vi.mock('@/database', async () => { const { createMockPrisma: make } = await import('./helpers/mockPrisma'); mocked.prisma = make(); return { prisma: mocked.prisma, default: mocked.prisma }; });
import { StagedApprovalService } from '@/features/finance/shared/stagedApproval';
const prisma = mocked.prisma as ReturnType<typeof createMockPrisma>;
const service = new StagedApprovalService();
const user = { id: 'u1', memberId: 'm1', churchId: 'c1', email: 'x', permissions: [], sessionId: 's', tokenId: 't' };
const run = (position = 'Secretary', stage = 1, status = 'PENDING') => ({ id: 'run1', scopeType: 'SECTION', scopeId: 'section-1', status, currentStage: stage, steps: [{ id: 'step1', stage: 1, position, status: 'PENDING' }, { id: 'step2', stage: 2, position: 'Section Leader', status: 'PENDING' }, { id: 'step3', stage: 3, position: 'Treasurer', status: 'PENDING' }] });
beforeEach(() => { vi.resetAllMocks(); prisma.$transaction.mockImplementation((async (arg: any) => typeof arg === 'function' ? arg(prisma) : Promise.all(arg)) as never); prisma.approvalWorkflowStep.updateMany.mockResolvedValue({ count: 1 }); prisma.approvalWorkflowRun.update.mockResolvedValue({}); });
describe('staged expenditure approvals', () => {
  test.each([
    ['CONNECTIONAL', 'COMMITTEE', ['Ministry Coordinator', 'Connectional Ministries Chairperson', 'Finance Chairperson', 'Lay Leader', 'Treasurer']],
    ['BOARD', 'COMMITTEE', ['Finance Chairperson', 'Lay Leader', 'Treasurer']],
    ['ORGANIZATION', 'ORGANIZATION', ['Finance Chairperson', 'President', 'Treasurer']],
    ['SECTION', 'SECTION', ['Secretary', 'Section Leader', 'Treasurer']],
  ] as const)('creates the exact %s template stages', async (workflowCode, scopeType, expected) => {
    prisma.approvalWorkflowRun.upsert.mockImplementation(async ({ create }: any) => create);
    const created = await service.start({ workflowCode, expenditureId: `${workflowCode}-e1`, expenditureKind: 'TEST', churchId: 'c1', scopeType, scopeId: `${workflowCode}-1` });
    expect(created.steps.create.map((s: any) => s.position)).toEqual(expected);
  });
  test('requires the current canonical appointment and preserves a stage decision', async () => {
    prisma.approvalWorkflowRun.findUnique.mockResolvedValue(run());
    prisma.appointment.findFirst.mockResolvedValue({ id: 'appointment-1' });
    await expect(service.decide(user, { expenditureKind: 'SECTION', expenditureId: 'e1', scopeType: 'SECTION', scopeId: 'section-1', approved: true })).resolves.toMatchObject({ status: 'PENDING', nextStage: 2 });
    expect(prisma.approvalWorkflowStep.updateMany.mock.calls[0][0].data).toMatchObject({ status: 'APPROVED', appointmentId: 'appointment-1' });
  });
  test('denies wrong scope, expired/missing appointment and duplicate decision', async () => {
    prisma.approvalWorkflowRun.findUnique.mockResolvedValue(run());
    await expect(service.decide(user, { expenditureKind: 'SECTION', expenditureId: 'e1', scopeType: 'SECTION', scopeId: 'other', approved: true })).rejects.toThrow('scope');
    prisma.appointment.findFirst.mockResolvedValue(null);
    await expect(service.decide(user, { expenditureKind: 'SECTION', expenditureId: 'e1', scopeType: 'SECTION', scopeId: 'section-1', approved: true })).rejects.toThrow('appointment');
    prisma.appointment.findFirst.mockResolvedValue({ id: 'a1' }); prisma.approvalWorkflowStep.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.decide(user, { expenditureKind: 'SECTION', expenditureId: 'e1', scopeType: 'SECTION', scopeId: 'section-1', approved: true })).rejects.toThrow('already decided');
  });
});
