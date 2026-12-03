import { prisma } from '@/database';
import type { AuthorizedUser } from '@/types';
import { ConflictError, ForbiddenError, NotFoundError } from '@/types/errors';

export type WorkflowCode = 'CONNECTIONAL' | 'BOARD' | 'ORGANIZATION' | 'SECTION';
const templates: Record<WorkflowCode, string[]> = {
  CONNECTIONAL: ['Ministry Coordinator', 'Connectional Ministries Chairperson', 'Finance Chairperson', 'Lay Leader', 'Treasurer'],
  BOARD: ['Finance Chairperson', 'Lay Leader', 'Treasurer'],
  ORGANIZATION: ['Finance Chairperson', 'President', 'Treasurer'],
  SECTION: ['Secretary', 'Section Leader', 'Treasurer'],
};
export class StagedApprovalService {
  async start(input: { workflowCode: WorkflowCode; expenditureId: string; expenditureKind: string; churchId: string; scopeType: string; scopeId: string }) {
    return prisma.approvalWorkflowRun.upsert({
      where: { expenditureKind_expenditureId: { expenditureKind: input.expenditureKind, expenditureId: input.expenditureId } },
      update: {},
      create: { ...input, steps: { create: templates[input.workflowCode].map((position, index) => ({ stage: index + 1, position })) } },
      include: { steps: { orderBy: { stage: 'asc' } },
      },
    });
  }
  async decide(user: AuthorizedUser, input: { expenditureKind: string; expenditureId: string; scopeType: string; scopeId: string; approved: boolean; comments?: string }) {
    const run = await prisma.approvalWorkflowRun.findUnique({ where: { expenditureKind_expenditureId: { expenditureKind: input.expenditureKind, expenditureId: input.expenditureId } }, include: { steps: { orderBy: { stage: 'asc' } } } });
    if (!run) throw new NotFoundError('Approval workflow');
    if (run.scopeType !== input.scopeType || run.scopeId !== input.scopeId) throw new ForbiddenError('Workflow scope does not match this request');
    if (run.status !== 'PENDING') throw new ConflictError(`This workflow is already ${run.status.toLowerCase()}`);
    const step = run.steps.find((row) => row.stage === run.currentStage);
    if (!step || step.status !== 'PENDING') throw new ConflictError('The current approval stage is no longer available');
    if (!user.memberId) throw new ForbiddenError('A member-linked account is required to approve expenditure');
    // Position definitions seeded before the staged workflow used a few scoped
    // display names (for example, "Section SECRETARY").  These are aliases of
    // the exact required workflow role, not a broad title match.
    const names = await this.positionNames(step.position, input.scopeType, input.scopeId);
    const appointment = await prisma.appointment.findFirst({ where: { memberId: user.memberId, scopeType: input.scopeType, scopeId: input.scopeId, status: 'ACTIVE', termStart: { lte: new Date() }, OR: [{ termEnd: null }, { termEnd: { gt: new Date() } }], position: { name: { in: names } } }, select: { id: true } });
    if (!appointment) throw new ForbiddenError(`The active ${step.position} appointment is required at this scope`);
    const final = input.approved && step.stage === run.steps.length;
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.approvalWorkflowStep.updateMany({ where: { id: step.id, status: 'PENDING' }, data: { status: input.approved ? 'APPROVED' : 'REJECTED', approverId: user.id, appointmentId: appointment.id, decisionAt: new Date(), comments: input.comments ?? null } });
      if (!claimed.count) throw new ConflictError('This stage was already decided');
      await tx.approvalWorkflowRun.update({ where: { id: run.id }, data: input.approved ? (final ? { status: 'APPROVED', completedAt: new Date(), currentStage: step.stage } : { currentStage: step.stage + 1 }) : { status: 'REJECTED', completedAt: new Date() } });
    });
    return { runId: run.id, status: input.approved ? (final ? 'APPROVED' : 'PENDING') : 'REJECTED', nextStage: final || !input.approved ? null : step.stage + 1 };
  }

  async details(expenditureKind: string, expenditureId: string) {
    return prisma.approvalWorkflowRun.findUnique({
      where: { expenditureKind_expenditureId: { expenditureKind, expenditureId } },
      include: { steps: { orderBy: { stage: 'asc' } } },
    });
  }

  /** Read-only eligibility hint for the UI. The decision endpoint repeats the
   * full check, so this never becomes an authorization boundary. */
  async canDecide(user: AuthorizedUser, run: { currentStage: number; scopeType: string; scopeId: string; steps: Array<{ stage: number; position: string; status: string }> }) {
    if (!user.memberId) return false;
    const step = run.steps.find((row) => row.stage === run.currentStage);
    if (!step || step.status !== 'PENDING') return false;
    const names = await this.positionNames(step.position, run.scopeType, run.scopeId);
    return !!(await prisma.appointment.findFirst({
      where: { memberId: user.memberId, scopeType: run.scopeType, scopeId: run.scopeId, status: 'ACTIVE', termStart: { lte: new Date() }, OR: [{ termEnd: null }, { termEnd: { gt: new Date() } }], position: { name: { in: names } } },
      select: { id: true },
    }));
  }

  private async positionNames(position: string, scopeType: string, scopeId: string): Promise<string[]> {
    if (scopeType === 'ORGANIZATION') {
      const organization = await prisma.organization.findUnique({ where: { id: scopeId }, select: { organizationType: true } });
      const type = organization?.organizationType;
      return [position, `Organization ${position}`, ...(type ? [`${type} ${position}`, `${type} ${position.toUpperCase()}`] : [])];
    }
    if (scopeType !== 'SECTION') return [position];
    const aliases: Record<string, string[]> = {
      Secretary: ['Secretary', 'Section Secretary', 'Section SECRETARY'],
      'Section Leader': ['Section Leader', 'Section LEADER'],
      Treasurer: ['Treasurer', 'Section Treasurer', 'Section TREASURER'],
    };
    return aliases[position] ?? [position];
  }
}
export const stagedApprovalService = new StagedApprovalService();
