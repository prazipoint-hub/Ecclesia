import { prisma } from '@/database';
import { can } from '@/features/access/service/scope';
import { stagedApprovalService, type WorkflowCode } from '@/features/finance/shared/stagedApproval';
import type { AuthorizedUser } from '@/types';
import { ConflictError, ForbiddenError, NotFoundError } from '@/types/errors';

type RequestInput = { amount: number; currency: string; purpose: string; category: string; attachments?: string[] };

/**
 * One scoped request path for both Board/Admin Committees and Connectional
 * Ministries.  The registered committee decides the workflow; clients cannot
 * select or downgrade it.
 */
export class CommitteeExpenditureService {
  private async require(user: AuthorizedUser, permission: string, committeeId: string) {
    if (!(await can(user, permission, { type: 'COMMITTEE', id: committeeId }))) {
      throw new ForbiddenError(`Forbidden: ${permission} permission required for this committee`);
    }
  }

  private async committee(committeeId: string) {
    const committee = await prisma.committee.findUnique({ where: { id: committeeId } });
    if (!committee) throw new NotFoundError('Committee');
    return committee;
  }

  private workflowFor(name: string): WorkflowCode {
    return /connectional\s+ministr/i.test(name) ? 'CONNECTIONAL' : 'BOARD';
  }

  async create(user: AuthorizedUser, committeeId: string, input: RequestInput) {
    await this.require(user, 'committee:expenditure:create', committeeId);
    if (!user.memberId) throw new ForbiddenError('A member-linked account is required to request expenditure');
    const committee = await this.committee(committeeId);
    const expenditure = await prisma.committeeExpenditure.create({
      data: { committeeId, churchId: committee.churchId, requestedBy: user.memberId, amount: input.amount, currency: input.currency.toUpperCase(), purpose: input.purpose, category: input.category, attachments: input.attachments ?? [] },
    });
    const workflow = await stagedApprovalService.start({ workflowCode: this.workflowFor(committee.name), expenditureId: expenditure.id, expenditureKind: 'COMMITTEE', churchId: committee.churchId, scopeType: 'COMMITTEE', scopeId: committeeId });
    await prisma.auditLog.create({ data: { churchId: committee.churchId, action: 'COMMITTEE_EXPENDITURE_REQUESTED', entityType: 'COMMITTEE_EXPENDITURE', entityId: expenditure.id, actorId: user.id, changes: JSON.stringify({ committeeId, workflowRunId: workflow.id }) } });
    return { ...expenditure, workflow };
  }

  async decide(user: AuthorizedUser, committeeId: string, expenditureId: string, approved: boolean, comments?: string) {
    await this.require(user, 'committee:expenditure:approve', committeeId);
    const expenditure = await prisma.committeeExpenditure.findUnique({ where: { id: expenditureId } });
    if (!expenditure || expenditure.committeeId !== committeeId) throw new NotFoundError('Committee expenditure');
    if (expenditure.status !== 'SUBMITTED') throw new ConflictError(`This expenditure is already ${expenditure.status.toLowerCase()}`);
    if (approved && expenditure.requestedBy === user.memberId) throw new ForbiddenError('You cannot approve your own expenditure request');
    const decision = await stagedApprovalService.decide(user, { expenditureKind: 'COMMITTEE', expenditureId, scopeType: 'COMMITTEE', scopeId: committeeId, approved, comments });
    if (decision.status === 'PENDING') return { ...expenditure, workflow: await stagedApprovalService.details('COMMITTEE', expenditureId) };
    const claimed = await prisma.committeeExpenditure.updateMany({ where: { id: expenditureId, committeeId, status: 'SUBMITTED' }, data: { status: decision.status, approvedBy: user.id, approvedAt: new Date(), notes: comments ?? null } });
    if (!claimed.count) throw new ConflictError('This expenditure was already decided');
    const updated = await prisma.committeeExpenditure.findUnique({ where: { id: expenditureId } });
    return { ...updated!, workflow: await stagedApprovalService.details('COMMITTEE', expenditureId) };
  }

  async list(user: AuthorizedUser, committeeId: string) {
    await this.require(user, 'committee:expenditure:view', committeeId);
    const expenditures = await prisma.committeeExpenditure.findMany({ where: { committeeId }, orderBy: { requestedAt: 'desc' }, take: 200 });
    const workflows = expenditures.length ? await prisma.approvalWorkflowRun.findMany({ where: { expenditureKind: 'COMMITTEE', expenditureId: { in: expenditures.map((item) => item.id) } }, include: { steps: { orderBy: { stage: 'asc' } } } }) : [];
    const byExpenditure = new Map((workflows ?? []).map((workflow) => [workflow.expenditureId, workflow]));
    return expenditures.map((expenditure) => ({ ...expenditure, workflow: byExpenditure.get(expenditure.id) ?? null }));
  }
}

export const committeeExpenditureService = new CommitteeExpenditureService();
