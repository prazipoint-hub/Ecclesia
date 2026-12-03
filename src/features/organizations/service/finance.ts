import { Prisma } from '@prisma/client';
import { prisma } from '@/database';
import type { AuthorizedUser } from '@/types';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '@/types/errors';
import { can } from '@/features/access/service/scope';
import { stagedApprovalService } from '@/features/finance/shared/stagedApproval';
import { postCollection } from '@/features/accounting/service/collectionPosting';

const amount = (value: Prisma.Decimal.Value) => Number(new Prisma.Decimal(value).toFixed(2));
const scoped = (user: AuthorizedUser, permission: string, organizationId: string) => can(user, permission, { type: 'ORGANIZATION', id: organizationId });

/** Organisation-specific persistence reuses the church session lifecycle without
 * sharing balances, receipt numbers, or authorisation with Circuit finance. */
export class OrganizationFinanceService {
  private async need(user: AuthorizedUser, permission: string, organizationId: string) {
    if (!(await scoped(user, permission, organizationId))) throw new ForbiddenError(`Forbidden: ${permission} permission required for this organization`);
  }
  private async organization(id: string) {
    const org = await prisma.organization.findUnique({ where: { id } });
    if (!org) throw new NotFoundError('Organization');
    return org;
  }
  async open(user: AuthorizedUser, organizationId: string, openingBalance: number, currency = 'USD') {
    await this.need(user, 'organization_finance:cash_session:manage', organizationId);
    if (!user.memberId) throw new ForbiddenError('A member-linked account is required to handle cash');
    const org = await this.organization(organizationId);
    const open = await prisma.organizationCashSession.findFirst({ where: { organizationId, cashierId: user.memberId, status: 'OPEN' } });
    if (open) throw new ConflictError('You already have an open cashier session for this organization');
    const count = await prisma.organizationCashSession.count({ where: { organizationId } });
    return prisma.organizationCashSession.create({ data: { organizationId, churchId: org.churchId, cashierId: user.memberId, sessionNumber: `ORG-${String(count + 1).padStart(6, '0')}`, openingBalance, currency: currency.toUpperCase() } });
  }
  /** Returns the original receipt for printing/reprinting without another post. */
  async receiptForPrint(user: AuthorizedUser, organizationId: string, receiptId: string) {
    await this.need(user, 'organization_finance:view', organizationId);
    const receipt = await prisma.organizationReceipt.findFirst({ where: { id: receiptId, organizationId } });
    if (!receipt) throw new NotFoundError('Organization receipt');
    const [organization, member, cashier] = await Promise.all([
      prisma.organization.findUnique({ where: { id: organizationId }, include: { church: { select: { name: true } } } }),
      receipt.memberId ? prisma.member.findUnique({ where: { id: receipt.memberId }, select: { firstName: true, lastName: true } }) : null,
      prisma.user.findUnique({ where: { id: receipt.issuedBy }, select: { email: true, member: { select: { firstName: true, lastName: true } } } }),
    ]);
    return { ...receipt, scopeType: 'ORGANIZATION', scopeName: organization?.name ?? 'Organisation', churchName: organization?.church?.name ?? 'Ecclesia UMC', payerName: member ? `${member.firstName} ${member.lastName}` : null, cashierName: cashier?.member ? `${cashier.member.firstName} ${cashier.member.lastName}` : cashier?.email ?? null, sessionNumber: receipt.cashSessionId };
  }
  async receipt(user: AuthorizedUser, organizationId: string, input: { memberId?: string; incomeType: string; amount: number; currency: string; paymentMethod: string; reference?: string; fundId?: string; costCentreId?: string; committeeId?: string }, idempotencyKey?: string) {
    await this.need(user, 'organization_finance:receipt:create', organizationId);
    const org = await this.organization(organizationId);
    if (input.memberId) {
      const member = await prisma.member.findUnique({ where: { id: input.memberId } });
      if (!member || member.churchId !== org.churchId) throw new ValidationError('Member is not in this organization church');
    }
    if (input.fundId) {
      const fund = await prisma.fund.findFirst({ where: { id: input.fundId, churchId: org.churchId, isActive: true }, select: { id: true } });
      if (!fund) throw new ValidationError('Fund is not active in this organization church');
    }
    if (idempotencyKey) {
      const previous = await prisma.organizationReceipt.findFirst({ where: { organizationId, idempotencyKey } });
      if (previous) return previous;
    }
    const session = input.paymentMethod === 'CASH' && user.memberId ? await prisma.organizationCashSession.findFirst({ where: { organizationId, cashierId: user.memberId, status: 'OPEN' }, select: { id: true } }) : null;
    return prisma.$transaction(async (tx) => {
      const count = await tx.organizationReceipt.count({ where: { organizationId } });
      const receipt = await tx.organizationReceipt.create({ data: { organizationId, churchId: org.churchId, memberId: input.memberId ?? null, cashSessionId: session?.id ?? null, receiptNumber: `ORG-${String(count + 1).padStart(8, '0')}`, incomeType: input.incomeType, amount: input.amount, currency: input.currency.toUpperCase(), paymentMethod: input.paymentMethod, reference: input.reference ?? null, idempotencyKey: idempotencyKey ?? null, issuedBy: user.id } });
      await postCollection(tx, {
        churchId: org.churchId,
        source: 'ORGANIZATION_RECEIPT',
        sourceId: receipt.id,
        receiptNumber: receipt.receiptNumber,
        issuedAt: receipt.issuedAt,
        amount: receipt.amount,
        currency: receipt.currency,
        incomeType: receipt.incomeType,
        paymentMethod: receipt.paymentMethod,
        reference: receipt.reference,
        fundId: input.fundId,
        organizationId,
        costCentreId: input.costCentreId,
        committeeId: input.committeeId,
        createdBy: user.id,
      });
      await tx.auditLog.create({ data: { churchId: org.churchId, action: 'ORGANIZATION_RECEIPT_CREATED', entityType: 'ORGANIZATION_FINANCE', entityId: receipt.id, actorId: user.id, changes: JSON.stringify({ organizationId, receiptId: receipt.id }) } });
      return receipt;
    });
  }
  async submit(user: AuthorizedUser, organizationId: string, id: string, counts: Array<{ currency: string; counted: number; denominations?: Record<string, number> }>, note?: string) {
    await this.need(user, 'organization_finance:cash_session:manage', organizationId);
    const session = await prisma.organizationCashSession.findUnique({ where: { id } });
    if (!session || session.organizationId !== organizationId) throw new NotFoundError('Organization cashier session');
    if (session.cashierId !== user.memberId) throw new ForbiddenError('Only the cashier may submit this session');
    if (!['OPEN', 'REJECTED'].includes(session.status)) throw new ConflictError('Submitted sessions cannot be edited');
    const rows = await prisma.organizationReceipt.groupBy({ by: ['currency', 'paymentMethod', 'incomeType'], where: { organizationId, cashSessionId: id, status: 'ISSUED' }, _sum: { amount: true } });
    const expected: Record<string, number> = { [session.currency]: amount(session.openingBalance) };
    const categories: Record<string, number> = {}; const methods: Record<string, number> = {};
    for (const r of rows) { const v = amount(r._sum.amount ?? 0); categories[`${r.incomeType}:${r.currency}`] = (categories[`${r.incomeType}:${r.currency}`] ?? 0) + v; methods[`${r.paymentMethod}:${r.currency}`] = (methods[`${r.paymentMethod}:${r.currency}`] ?? 0) + v; if (r.paymentMethod === 'CASH') expected[r.currency] = (expected[r.currency] ?? 0) + v; }
    const actual: Record<string, number> = {};
    for (const c of counts) { if (actual[c.currency] !== undefined) throw new ValidationError(`${c.currency} is counted twice`); if (c.denominations && Math.abs(Object.entries(c.denominations).reduce((sum, [d, n]) => sum + Number(d) * n, 0) - c.counted) > 0.001) throw new ValidationError(`${c.currency} denominations do not match counted cash`); actual[c.currency] = c.counted; }
    if (Object.keys(expected).some((currency) => actual[currency] === undefined)) throw new ValidationError('Every expected currency must be counted');
    const variance = Object.fromEntries(
      Object.entries(expected).map(([currency, expectedCash]) => [currency, Number((actual[currency] - expectedCash).toFixed(2))])
    );
    if (Object.values(variance).some(Boolean) && !note?.trim()) throw new ValidationError('Explain cash discrepancies before submitting');
    const snapshot = { expected, actual, variance, categories, paymentMethods: methods, counts };
    const updated = await prisma.organizationCashSession.updateMany({ where: { id, organizationId, status: session.status }, data: { status: 'SUBMITTED', submittedAt: new Date(), submittedBy: user.id, submissionNo: { increment: 1 }, countsJson: JSON.stringify({ counts, note }), snapshotJson: JSON.stringify(snapshot) } });
    if (!updated.count) throw new ConflictError('Session changed while submitting');
    return snapshot;
  }
  async review(user: AuthorizedUser, organizationId: string, id: string, approved: boolean, note: string) {
    await this.need(user, 'organization_finance:cash_session:review', organizationId);
    const session = await prisma.organizationCashSession.findUnique({ where: { id } });
    if (!session || session.organizationId !== organizationId) throw new NotFoundError('Organization cashier session');
    if (session.cashierId === user.memberId || session.submittedBy === user.id) throw new ForbiddenError('You cannot review your own cashier session');
    if (session.status !== 'SUBMITTED') throw new ConflictError('Only submitted sessions can be reviewed');
    if (!note.trim() && !approved) throw new ValidationError('A rejection reason is required');
    const update = await prisma.organizationCashSession.updateMany({ where: { id, organizationId, status: 'SUBMITTED' }, data: { status: approved ? 'RECONCILED' : 'REJECTED', reviewedAt: new Date(), reviewedBy: user.id, closedAt: approved ? new Date() : null, reviewNote: note || null } });
    if (!update.count) throw new ConflictError('Session was already reviewed');
    return { id, status: approved ? 'RECONCILED' : 'REJECTED' };
  }
  async summary(user: AuthorizedUser, organizationId: string) {
    await this.need(user, 'organization_finance:view', organizationId);
    const [rows, recentReceipts] = await Promise.all([
      prisma.organizationReceipt.groupBy({ by: ['currency'], where: { organizationId, status: 'ISSUED' }, _sum: { amount: true } }),
      prisma.organizationReceipt.findMany({ where: { organizationId, status: 'ISSUED' }, orderBy: { issuedAt: 'desc' }, take: 25, select: { id: true, receiptNumber: true, amount: true, currency: true, incomeType: true, paymentMethod: true, reference: true, issuedAt: true } }),
    ]);
    return {
      summary: { byCurrency: rows.map((r) => ({ currency: r.currency, income: amount(r._sum.amount ?? 0) })) },
      recentReceipts: (recentReceipts ?? []).map((receipt) => ({ ...receipt, amount: amount(receipt.amount) })),
    };
  }

  async createExpenditure(user: AuthorizedUser, organizationId: string, input: { amount: number; currency: string; purpose: string; category: string; attachments?: string[] }) {
    await this.need(user, 'organization_finance:expenditure:create', organizationId);
    if (!user.memberId) throw new ForbiddenError('A member-linked account is required to request expenditure');
    const org = await this.organization(organizationId);
    const expenditure = await prisma.organizationExpenditure.create({
      data: {
        organizationId,
        churchId: org.churchId,
        requestedBy: user.memberId,
        amount: input.amount,
        currency: input.currency.toUpperCase(),
        purpose: input.purpose,
        category: input.category,
        attachments: input.attachments ?? [],
      },
    });
    const workflow = await stagedApprovalService.start({
      workflowCode: 'ORGANIZATION',
      expenditureId: expenditure.id,
      expenditureKind: 'ORGANIZATION',
      churchId: org.churchId,
      scopeType: 'ORGANIZATION',
      scopeId: organizationId,
    });
    await prisma.auditLog.create({ data: { churchId: org.churchId, action: 'ORGANIZATION_EXPENDITURE_REQUESTED', entityType: 'ORGANIZATION_FINANCE', entityId: expenditure.id, actorId: user.id, changes: JSON.stringify({ organizationId, currency: expenditure.currency, workflowRunId: workflow.id }) } });
    return { ...expenditure, workflow };
  }

  async decideExpenditure(user: AuthorizedUser, organizationId: string, expenditureId: string, approved: boolean, comments?: string) {
    await this.need(user, 'organization_finance:expenditure:approve', organizationId);
    const expenditure = await prisma.organizationExpenditure.findUnique({ where: { id: expenditureId } });
    if (!expenditure || expenditure.organizationId !== organizationId) throw new NotFoundError('Organization expenditure');
    if (expenditure.status !== 'SUBMITTED') throw new ConflictError(`This expenditure is already ${expenditure.status.toLowerCase()}`);
    if (approved && expenditure.requestedBy === user.memberId) throw new ForbiddenError('You cannot approve your own expenditure request');
    const decision = await stagedApprovalService.decide(user, { expenditureKind: 'ORGANIZATION', expenditureId, scopeType: 'ORGANIZATION', scopeId: organizationId, approved, comments });
    if (decision.status === 'PENDING') return { ...expenditure, workflow: await stagedApprovalService.details('ORGANIZATION', expenditureId) };
    const claimed = await prisma.organizationExpenditure.updateMany({ where: { id: expenditureId, organizationId, status: 'SUBMITTED' }, data: { status: decision.status, approvedBy: user.id, approvedAt: new Date(), approverNotes: comments ?? null } });
    if (!claimed.count) throw new ConflictError('This expenditure was already decided');
    const updated = await prisma.organizationExpenditure.findUnique({ where: { id: expenditureId } });
    return { ...updated!, workflow: await stagedApprovalService.details('ORGANIZATION', expenditureId) };
  }

  async listExpenditures(user: AuthorizedUser, organizationId: string) {
    await this.need(user, 'organization_finance:view', organizationId);
    const expenditures = await prisma.organizationExpenditure.findMany({ where: { organizationId }, orderBy: { requestedAt: 'desc' }, take: 200 });
    const workflows = expenditures.length ? await prisma.approvalWorkflowRun.findMany({ where: { expenditureKind: 'ORGANIZATION', expenditureId: { in: expenditures.map((item) => item.id) } }, include: { steps: { orderBy: { stage: 'asc' } } } }) : [];
    const approverIds = [...new Set(workflows.flatMap((workflow) => workflow.steps.map((step) => step.approverId).filter((id): id is string => !!id)))];
    const approvers = approverIds.length ? await prisma.user.findMany({ where: { id: { in: approverIds } }, select: { id: true, email: true, member: { select: { firstName: true, lastName: true } } } }) : [];
    const approverNames = new Map(approvers.map((approver) => [approver.id, approver.member ? `${approver.member.firstName} ${approver.member.lastName}` : approver.email]));
    const workflowByExpenditure = new Map((workflows ?? []).map((workflow) => [workflow.expenditureId, { ...workflow, steps: workflow.steps.map((step) => ({ ...step, approverName: step.approverId ? approverNames.get(step.approverId) ?? null : null })) }]));
    return Promise.all(expenditures.map(async (expenditure) => {
      const workflow = workflowByExpenditure.get(expenditure.id) ?? null;
      const canDecideCurrentStage = !!workflow && expenditure.requestedBy !== user.memberId && await stagedApprovalService.canDecide(user, workflow);
      return { ...expenditure, workflow, canDecideCurrentStage };
    }));
  }
}
export const organizationFinanceService = new OrganizationFinanceService();
