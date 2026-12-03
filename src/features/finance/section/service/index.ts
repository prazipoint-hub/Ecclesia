import { Prisma } from '@prisma/client';
import { createWithNumber } from '../../shared/receiptNumber';
import { sectionFinanceRepository } from '../repository';
import { prisma } from '@/database';
import { AuthorizedUser } from '@/types';
import { v4 as uuidv4 } from 'uuid';
import { gate as approvalGate, assertPayer } from '@/features/finance/shared/approvalPolicy';
import { assertAt } from '@/features/access/service/scope';
import { stagedApprovalService } from '@/features/finance/shared/stagedApproval';
import { postCollection } from '@/features/accounting/service/collectionPosting';

/**
 * SECTION FINANCE SERVICE
 *
 * CRITICAL PRINCIPLES:
 *
 * 1. Section Treasurer can operate their section's finances
 * 2. Section Secretary and Leader can APPROVE expenditure, not initiate
 * 3. Section expenditure approval is TWO-LEVEL: Secretary/Leader approval required
 * 4. Section finances are completely isolated from main church finances
 * 5. Main church users can VIEW but NOT OPERATE section finances
 * 6. Every transaction must carry sectionId for isolation enforcement
 * 7. No automatic mixing of section and main church funds
 */
export class SectionFinanceService {
  /** A reprint has no financial side effect and is bounded to the original Section. */
  async receiptForPrint(sectionId: string, receiptId: string, user: AuthorizedUser) {
    await assertAt(user, 'section_finance:view', { type: 'SECTION', id: sectionId });

    const receipt = await prisma.sectionReceipt.findFirst({ where: { id: receiptId, sectionId }, include: { section: { include: { church: { select: { name: true } } } }, member: { select: { firstName: true, lastName: true } } } });
    if (!receipt) throw new Error('Receipt not found');
    const cashier = receipt.issuedBy ? await prisma.user.findUnique({ where: { id: receipt.issuedBy }, select: { email: true, member: { select: { firstName: true, lastName: true } } } }) : null;
    return { ...receipt, scopeType: 'SECTION', scopeName: receipt.section.name, churchName: receipt.section.church.name, payerName: receipt.member ? `${receipt.member.firstName} ${receipt.member.lastName}` : null, cashierName: cashier?.member ? `${cashier.member.firstName} ${cashier.member.lastName}` : cashier?.email ?? null, sessionNumber: null };
  }

  /**
   * Get section financial dashboard
   * Authorization: User must have section:finance:view permission for this section
   */
  async getSectionFinanceDashboard(sectionId: string, user: AuthorizedUser) {
    // Verify user is from same church (section-level access control)
    const section = await prisma.section.findUnique({
      where: { id: sectionId },
    });

    if (!section) {
      throw new Error('Unauthorized: section not found or user not in same church');
    }
    await assertAt(user, 'section_finance:view', { type: 'SECTION', id: sectionId });

    // A Section becomes finance-ready the first time an authorised operator opens
    // it. The account stays isolated and never falls back to church/Circuit money.
    const existingAccount = await sectionFinanceRepository.getSectionFinanceAccount(sectionId, { ...user, churchId: section.churchId });
    if (!existingAccount) {
      await sectionFinanceRepository.createFinanceAccount({ sectionId, churchId: section.churchId, openingBalance: 0, currentBalance: 0, currency: 'USD' });
    }

    // Get financial summary
    const summary = await sectionFinanceRepository.getSectionFinancialSummary(sectionId);

    // Get recent receipts
    const { receipts } = await sectionFinanceRepository.listReceiptsBySection(sectionId, {
      take: 10,
    });

    // Get pending expenditures
    const { expenditures } = await sectionFinanceRepository.listPendingExpenditures(sectionId);

    return {
      section,
      summary,
      recentReceipts: receipts,
      pendingExpenditures: expenditures,
    };
  }

  /**
   * List pending expenditures awaiting approval for a section.
   */
  async listPendingExpenditures(
    sectionId: string,
    user: AuthorizedUser,
    options: { skip: number; take: number } = { skip: 0, take: 20 }
  ) {
    const section = await prisma.section.findUnique({
      where: { id: sectionId },
    });

    if (!section) {
      throw new Error('Unauthorized: section not found or user not in same church');
    }
    await assertAt(user, 'section_expenditure:approve', { type: 'SECTION', id: sectionId });

    const { expenditures, total } = await sectionFinanceRepository.listPendingExpenditures(sectionId, {
      skip: options.skip,
      take: options.take,
    });

    // The workflow is additive response state.  A missing run identifies a
    // threshold-era request and intentionally does not invent staged history.
    const workflows = expenditures.length
      ? await prisma.approvalWorkflowRun.findMany({
        where: { expenditureKind: 'SECTION', expenditureId: { in: expenditures.map((item) => item.id) } },
        include: { steps: { orderBy: { stage: 'asc' } } },
      })
      : [];
    const workflowByExpenditure = new Map((workflows ?? []).map((workflow) => [workflow.expenditureId, workflow]));

    return {
      sectionId,
      expenditures: expenditures.map((expenditure) => ({ ...expenditure, workflow: workflowByExpenditure.get(expenditure.id) ?? null })),
      total,
      skip: options.skip,
      take: options.take,
    };
  }

  /**
   * Create section receipt
   * Authorization: User must have section_receipt:create permission
   */
  async createSectionReceipt(
    data: {
      sectionId: string;
      memberId?: string;
      incomeType: string;
      amount: number;
      currency: string;
      paymentMethod: string;
      fundId?: string;
      reference?: string;
    },
    user: AuthorizedUser
  ) {
    // Authorization
    await assertAt(user, 'section_receipt:create', { type: 'SECTION', id: data.sectionId });

    // Verify section exists and user is from same church
    const section = await prisma.section.findUnique({
      where: { id: data.sectionId },
    });

    if (!section) {
      throw new Error('Unauthorized: section not found or user not in same church');
    }

    // Verify section finance account exists
    let account = await sectionFinanceRepository.getSectionFinanceAccount(data.sectionId, { ...user, churchId: section.churchId });
    if (!account) {
      // Initialize account if it doesn't exist
      account = await sectionFinanceRepository.createFinanceAccount({
        sectionId: data.sectionId,
        churchId: section.churchId,
        openingBalance: 0,
        currentBalance: 0,
        currency: data.currency,
      });
    }
    const accountCurrency = account.currency ?? data.currency.toUpperCase();
    if (accountCurrency !== data.currency.toUpperCase()) {
      throw new Error(`Section account is denominated in ${accountCurrency}; create a separate authorised account before posting ${data.currency}`);
    }


    // Receipt, journal entry and audit row commit together or not at all.
    const { receipt, receiptNumber } = await createWithNumber('SEC', (receiptNumber) => prisma.$transaction(async (tx) => {
      const created = await tx.sectionReceipt.create({
        data: {
          id: uuidv4(),
          sectionId: data.sectionId,
          receiptNumber,
          memberId: data.memberId || null,
          amount: data.amount,
          currency: data.currency,
          incomeType: data.incomeType,
          paymentMethod: data.paymentMethod,
          fundId: data.fundId || null,
          reference: data.reference || null,
          status: 'ISSUED',
          issuedBy: user.id,
          issuedAt: new Date(),
        },
      });
      // DR: Cash / Bank, CR: Income
      await this.createSectionJournalEntry({
        sectionId: data.sectionId,
        receiptId: created.id,
        debitAmount: data.amount,
        creditAmount: data.amount,
        description: `${data.incomeType} from section`,
      }, tx);
      await postCollection(tx, {
        churchId: section.churchId,
        source: 'SECTION_RECEIPT',
        sourceId: created.id,
        receiptNumber: created.receiptNumber,
        issuedAt: created.issuedAt,
        amount: created.amount,
        currency: created.currency,
        incomeType: created.incomeType,
        paymentMethod: created.paymentMethod,
        reference: created.reference,
        fundId: created.fundId,
        sectionId: data.sectionId,
        createdBy: user.id,
      });
      await this.logAudit({ sectionId: data.sectionId, action: 'SECTION_RECEIPT_CREATED', actorId: user.id, churchId: section.churchId, changes: { receipt: created } }, tx);
      return created;
    }));

    // Notify section leadership of income
    await this.notifySectionLeadership(data.sectionId, `Receipt ${receiptNumber} issued: $${data.amount}`);

    return receipt;
  }

  /**
   * Create section expenditure request
   * Status: DRAFT → SUBMITTED → (awaiting approval)
   */
  async createSectionExpenditure(
    data: {
      sectionId: string;
      amount: number;
      currency: string;
      purpose: string;
      expenseCategory: string;
      description?: string;
      attachments?: string[];
    },
    user: AuthorizedUser
  ) {
    // Authorization: must be section treasurer or authorized
    await assertAt(user, 'section_expenditure:create', { type: 'SECTION', id: data.sectionId });

    // Verify section
    const section = await prisma.section.findUnique({
      where: { id: data.sectionId },
    });

    if (!section) {
      throw new Error('Unauthorized: section not found');
    }

    const account = await sectionFinanceRepository.getSectionFinanceAccount(data.sectionId, user);
    if (!account) throw new Error('Section financial account not found');
    const accountCurrency = account.currency ?? data.currency.toUpperCase();
    if (accountCurrency !== data.currency.toUpperCase()) throw new Error(`Section account is denominated in ${accountCurrency}`);
    // Check available balance only within the account's single currency.
    const summary = await sectionFinanceRepository.getSectionFinancialSummary(data.sectionId);
    if (summary.currentBalance < data.amount) {
      throw new Error(
        `Insufficient section balance. Available: $${summary.currentBalance}, Requested: $${data.amount}`
      );
    }

    // Create expenditure in SUBMITTED state (waiting for approval)
    const expenditure = await sectionFinanceRepository.createExpenditure({
      id: uuidv4(),
      sectionId: data.sectionId,
      amount: data.amount,
      currency: data.currency.toUpperCase(),
      purpose: data.purpose,
      expenseCategory: data.expenseCategory,
      description: data.description || null,
      attachments: data.attachments || [],
      status: 'SUBMITTED',
      requestedBy: user.id,
      requestedAt: new Date(),
    });

    // New requests are staged.  Legacy records deliberately have no run and
    // continue through their existing threshold-history compatibility path.
    const workflow = await stagedApprovalService.start({
      workflowCode: 'SECTION',
      expenditureId: expenditure.id,
      expenditureKind: 'SECTION',
      churchId: section.churchId,
      scopeType: 'SECTION',
      scopeId: data.sectionId,
    });

    // Audit log
    await this.logAudit({
      sectionId: data.sectionId,
      action: 'SECTION_EXPENDITURE_REQUESTED',
      actorId: user.id,
      churchId: user.churchId,
      changes: { expenditure },
    });

    // Notify section leadership for approval
    await this.notifyForSectionExpenditureApproval(data.sectionId, expenditure.id);

    return { ...expenditure, workflow };
  }

  /**
   * Approve section expenditure
   * Authorization: Must be Section Leader or Section Secretary
   * CRITICAL: The treasurer cannot approve their own request by default
   */
  async approveSectionExpenditure(
    expenditureId: string,
    approved: boolean,
    approverNotes: string | undefined,
    user: AuthorizedUser,
    sectionId?: string
  ) {
    // Authorization: must have section expenditure approval permission
    // Fetch expenditure
    const expenditure = await prisma.sectionExpenditure.findUnique({
      where: { id: expenditureId },
    });

    if (!expenditure) {
      throw new Error('Expenditure not found');
    }

    if (sectionId && expenditure.sectionId !== sectionId) {
      throw new Error('Expenditure does not belong to the provided section');
    }
    await assertAt(user, 'section_expenditure:approve', { type: 'SECTION', id: expenditure.sectionId });

    // Verify section and user church match
    const section = await prisma.section.findUnique({
      where: { id: expenditure.sectionId },
    });

    if (!section) {
      throw new Error('Unauthorized: section not found');
    }

    // Verify expenditure is pending
    if (expenditure.status !== 'SUBMITTED') {
      throw new Error(`Cannot approve: expenditure status is ${expenditure.status}`);
    }

    // The person who asked for the money cannot be the one who releases it.
    if (approved && [user.id, user.memberId].some((id) => id && id === expenditure.requestedBy)) {
      throw new Error('Cannot approve your own request');
    }

    const workflow = await stagedApprovalService.details('SECTION', expenditureId);
    if (workflow) {
      const decision = await stagedApprovalService.decide(user, {
        expenditureKind: 'SECTION',
        expenditureId,
        scopeType: 'SECTION',
        scopeId: expenditure.sectionId,
        approved,
        comments: approverNotes,
      });

      // Intermediate approvals leave the request pending.  The workflow run,
      // rather than the old threshold policy, is authoritative for progression.
      if (decision.status === 'PENDING') {
        return { ...expenditure, workflow: await stagedApprovalService.details('SECTION', expenditureId) };
      }

      const updated = await sectionFinanceRepository.claimExpenditure(expenditureId, 'SUBMITTED', { sectionId: expenditure.sectionId }, {
        status: decision.status,
        approvedBy: user.id,
        approvedAt: new Date(),
        approverNotes: approverNotes || null,
      });
      if (!updated) throw new Error('Cannot approve: this expenditure was already decided');
      await this.logAudit({
        sectionId: expenditure.sectionId,
        action: decision.status === 'APPROVED' ? 'SECTION_EXPENDITURE_APPROVED' : 'SECTION_EXPENDITURE_REJECTED',
        actorId: user.id,
        churchId: section.churchId,
        changes: { expenditureId, approved, approverNotes, workflowRunId: decision.runId },
      });
      if (expenditure.requestedBy) await this.notifyExpenditureDecision(expenditure.requestedBy, decision.status === 'APPROVED', Number(expenditure.amount));
      return { ...updated, workflow: await stagedApprovalService.details('SECTION', expenditureId) };
    }

    // Compatibility for records created before staged workflows existed.
    const gated = await approvalGate(user, 'SECTION', expenditureId, expenditure.amount, approved, approverNotes);
    if (gated.waiting) return { ...expenditure, awaitingSecondApproval: true, approvalsRecorded: gated.approvals, approvalsNeeded: gated.needed };

    const updated = await sectionFinanceRepository.claimExpenditure(expenditureId, 'SUBMITTED', { sectionId: expenditure.sectionId }, {
      status: approved ? 'APPROVED' : 'REJECTED',
      approvedBy: user.id,
      approvedAt: new Date(),
      approverNotes: approverNotes || null,
    });
    if (!updated) {
      throw new Error('Cannot approve: this expenditure was already decided');
    }

    // Audit log
    await this.logAudit({
      sectionId: expenditure.sectionId,
      action: approved ? 'SECTION_EXPENDITURE_APPROVED' : 'SECTION_EXPENDITURE_REJECTED',
      actorId: user.id,
      churchId: section.churchId,
      changes: {
        expenditureId,
        approved,
        approverNotes,
      },
    });

    // Notify requester
    if (expenditure.requestedBy) {
      await this.notifyExpenditureDecision(expenditure.requestedBy, approved, Number(expenditure.amount));
    }

    return updated;
  }

  /**
   * Record section payment (after approval)
   * This moves expenditure to PAID and records the accounting entry
   */
  async paymentSectionExpenditure(
    expenditureId: string,
    paymentMethod: string,
    user: AuthorizedUser,
    sectionId?: string
  ) {
    // Authorization: section treasurer can pay
    // Fetch expenditure
    const expenditure = await prisma.sectionExpenditure.findUnique({
      where: { id: expenditureId },
    });

    if (!expenditure) {
      throw new Error('Expenditure not found');
    }

    if (sectionId && expenditure.sectionId !== sectionId) {
      throw new Error('Expenditure does not belong to the provided section');
    }
    await assertAt(user, 'section_payment:create', { type: 'SECTION', id: expenditure.sectionId });

    const section = await prisma.section.findUnique({
      where: { id: expenditure.sectionId },
    });

    if (!section) {
      throw new Error('Unauthorized: section not found');
    }

    // Verify it's approved
    if (expenditure.status !== 'APPROVED') {
      throw new Error('Can only pay approved expenditures');
    }

    // Mark as paid
    await assertPayer(user, 'SECTION', expenditureId, expenditure.requestedBy);

    const updated = await sectionFinanceRepository.claimExpenditure(expenditureId, 'APPROVED', { sectionId: expenditure.sectionId }, {
      status: 'PAID',
      paidAt: new Date(),
      paymentMethod,
    });
    if (!updated) {
      throw new Error('Cannot pay: this expenditure was already paid or changed');
    }

    // Create accounting entry
    await this.createSectionJournalEntry({
      sectionId: expenditure.sectionId,
      expenditureId: expenditure.id,
      debitAmount: Number(expenditure.amount),
      creditAmount: Number(expenditure.amount),
      description: `Payment: ${expenditure.purpose}`,
    });

    // Audit log
    await this.logAudit({
      sectionId: expenditure.sectionId,
      action: 'SECTION_EXPENDITURE_PAID',
      actorId: user.id,
      churchId: section.churchId,
      changes: { expenditureId, paymentMethod },
    });

    return updated;
  }

  /**
   * Create journal entry for section transaction
   * Double-entry: DR + CR must balance
   */
  private async createSectionJournalEntry(data: {
    sectionId: string;
    receiptId?: string;
    expenditureId?: string;
    debitAmount: number;
    creditAmount: number;
    description: string;
  }, tx?: Prisma.TransactionClient) {
    if (data.debitAmount !== data.creditAmount) {
      throw new Error('Journal entries must balance');
    }

    await (tx ?? prisma).sectionJournalEntry.create({
      data: {
        id: uuidv4(),
        sectionId: data.sectionId,
        receiptId: data.receiptId || null,
        expenditureId: data.expenditureId || null,
        debitAmount: data.debitAmount,
        creditAmount: data.creditAmount,
        description: data.description,
        postedAt: new Date(),
      },
    });
  }

  /**
   * Audit logging
   */
  private async logAudit(data: {
    sectionId: string;
    action: string;
    actorId: string;
    churchId: string;
    changes: any;
  }, tx?: Prisma.TransactionClient): Promise<void> {
    await (tx ?? prisma).auditLog.create({
      data: {
        id: uuidv4(),
        action: data.action,
        actorId: data.actorId,
        entityType: 'SECTION_FINANCE',
        entityId: data.sectionId,
        churchId: data.churchId,
        changes: JSON.stringify(data.changes),
        timestamp: new Date(),
      },
    });
  }

  /**
   * Notify section leadership
   */
  private async notifySectionLeadership(sectionId: string, message: string): Promise<void> {
    // Find section leadership
    const leaders = await prisma.leadershipAssignment.findMany({
      where: {
        sectionId,
        position: { in: ['LEADER', 'SECRETARY'] },
        endDate: null,
      },
      include: { member: true },
    });

    for (const assignment of leaders) {
      const user = await prisma.user.findFirst({
        where: { memberId: assignment.memberId },
      });
      if (user) {
        await prisma.notification.create({
          data: {
            id: uuidv4(),
            recipientId: user.id,
            type: 'SECTION_FINANCE_UPDATE',
            title: 'Section Finance Update',
            body: message,
            entityType: 'SECTION',
            entityId: sectionId,
            createdAt: new Date(),
          },
        });
      }
    }
  }

  /**
   * Notify for section expenditure approval
   */
  private async notifyForSectionExpenditureApproval(sectionId: string, expenditureId: string): Promise<void> {
    // Notify section leader and secretary
    const leaders = await prisma.leadershipAssignment.findMany({
      where: {
        sectionId,
        position: { in: ['LEADER', 'SECRETARY'] },
        endDate: null,
      },
      include: { member: true },
    });

    for (const assignment of leaders) {
      const user = await prisma.user.findFirst({
        where: { memberId: assignment.memberId },
      });
      if (user) {
        await prisma.notification.create({
          data: {
            id: uuidv4(),
            recipientId: user.id,
            type: 'SECTION_EXPENDITURE_PENDING',
            title: 'Section Expenditure Approval Pending',
            body: `A section expenditure request requires your approval.`,
            entityType: 'SECTION_EXPENDITURE',
            entityId: expenditureId,
            createdAt: new Date(),
          },
        });
      }
    }
  }

  /**
   * Notify expenditure decision
   */
  private async notifyExpenditureDecision(
    requestedById: string,
    approved: boolean,
    amount: number
  ): Promise<void> {
    const title = approved ? 'Expenditure Approved' : 'Expenditure Rejected';
    const body = approved
      ? `Your expenditure request for $${amount} has been approved.`
      : `Your expenditure request for $${amount} has been rejected.`;

    await prisma.notification.create({
      data: {
        id: uuidv4(),
        recipientId: requestedById,
        type: approved ? 'SECTION_EXPENDITURE_APPROVED' : 'SECTION_EXPENDITURE_REJECTED',
        title,
        body,
        createdAt: new Date(),
      },
    });
  }
}

export const sectionFinanceService = new SectionFinanceService();
