import { createWithNumber } from '../../shared/receiptNumber';
import { prisma } from '@/database';
import { assertAt } from '@/features/access/service/scope';
import { AuthorizedUser } from '@/types';
import { v4 as uuidv4 } from 'uuid';
import { circuitFinanceRepository } from '../repository';
import { gate as approvalGate, assertPayer } from '@/features/finance/shared/approvalPolicy';
import { postCollection } from '@/features/accounting/service/collectionPosting';

/**
 * CIRCUIT FINANCE SERVICE
 *
 * CRITICAL PRINCIPLES:
 *
 * 1. Circuit finances are completely isolated from church finances
 * 2. Circuit Treasurer can operate circuit finances
 * 3. Circuit Leadership can APPROVE expenditures
 * 4. Every transaction must carry circuitId for isolation enforcement
 * 5. No automatic mixing of circuit and church funds
 * 6. Circuit receives consolidated receipts from churches (transfers)
 */

export class CircuitFinanceService {
  /** A receipt reprint is a scoped read of its immutable original record. */
  async receiptForPrint(circuitId: string, receiptId: string, user: AuthorizedUser) {
    await assertAt(user, 'circuit_finance:view', { type: 'CIRCUIT', id: circuitId });
    const receipt = await prisma.circuitReceipt.findFirst({ where: { id: receiptId, circuitId } });
    if (!receipt) throw new Error('Receipt not found');
    const [circuit, member, cashier] = await Promise.all([
      prisma.circuit.findUnique({ where: { id: circuitId }, select: { name: true } }),
      receipt.memberId ? prisma.member.findUnique({ where: { id: receipt.memberId }, select: { firstName: true, lastName: true } }) : null,
      prisma.user.findUnique({ where: { id: receipt.issuedBy }, select: { email: true, member: { select: { firstName: true, lastName: true } } } }),
    ]);
    return { ...receipt, scopeType: 'CIRCUIT', scopeName: circuit?.name ?? 'Circuit', churchName: 'Ecclesia UMC', payerName: member ? `${member.firstName} ${member.lastName}` : null, cashierName: cashier?.member ? `${cashier.member.firstName} ${cashier.member.lastName}` : cashier?.email ?? null, sessionNumber: null };
  }

  async getCircuitFinanceDashboard(circuitId: string, user: AuthorizedUser) {
    const circuit = await prisma.circuit.findUnique({
      where: { id: circuitId },
    });

    if (!circuit) {
      throw new Error('Circuit not found');
    }

    await assertAt(user, 'circuit_finance:view', { type: 'CIRCUIT', id: circuitId });

    const summary = await circuitFinanceRepository.getFinancialSummary(circuitId);
    const { receipts } = await circuitFinanceRepository.listReceiptsByCircuit(circuitId, { take: 10 });
    const { expenditures } = await circuitFinanceRepository.listPendingExpenditures(circuitId, { take: 10 });

    return {
      circuit,
      summary,
      recentReceipts: receipts,
      pendingExpenditures: expenditures,
    };
  }

  async createCircuitReceipt(
    data: {
      circuitId: string;
      memberId?: string;
      incomeType: string;
      amount: number;
      currency: string;
      paymentMethod: string;
      reference?: string;
      description?: string;
    },
    user: AuthorizedUser
  ) {
    await assertAt(user, 'circuit_receipt:create', { type: 'CIRCUIT', id: data.circuitId });

    const circuit = await prisma.circuit.findUnique({ where: { id: data.circuitId } });
    if (!circuit) {
      throw new Error('Circuit not found');
    }

    let account = await circuitFinanceRepository.getFinanceAccount(data.circuitId);
    if (!account) {
      account = await circuitFinanceRepository.createFinanceAccount({
        circuitId: data.circuitId,
        openingBalance: 0,
        currentBalance: 0,
        status: 'ACTIVE',
      });
    }


    // Receipt and audit row commit together or not at all.
    const { receipt, receiptNumber } = await createWithNumber('CIR', (receiptNumber) => prisma.$transaction(async (tx) => {
      const created = await tx.circuitReceipt.create({ data: {
      id: uuidv4(),
      circuitId: data.circuitId,
      memberId: data.memberId || null,
      amount: data.amount,
      currency: data.currency,
      incomeType: data.incomeType,
      paymentMethod: data.paymentMethod,
      receiptNumber,
      reference: data.reference || null,
      description: data.description || null,
      status: 'ISSUED',
      issuedBy: user.id,
      issuedAt: new Date(),
      } });
      await postCollection(tx, {
        // Circuit accounts are operated by an authorised church tenant.  The
        // circuit dimension below keeps this collection distinct from church
        // unrestricted income inside that tenant's general ledger.
        churchId: user.churchId,
        source: 'CIRCUIT_RECEIPT',
        sourceId: created.id,
        receiptNumber: created.receiptNumber,
        issuedAt: created.issuedAt,
        amount: created.amount,
        currency: created.currency,
        incomeType: created.incomeType,
        paymentMethod: created.paymentMethod,
        reference: created.reference,
        circuitId: data.circuitId,
        createdBy: user.id,
      });
      await tx.auditLog.create({
      data: {
        id: uuidv4(),
        action: 'CIRCUIT_RECEIPT_CREATED',
        actorId: user.id,
        entityType: 'CIRCUIT_FINANCE',
        entityId: data.circuitId,
        churchId: user.churchId,
        changes: JSON.stringify({ receipt: created }),
        timestamp: new Date(),
      },
      });
      return created;
    }));

    return receipt;
  }

  async createCircuitExpenditure(
    data: {
      circuitId: string;
      amount: number;
      currency?: string;
      purpose: string;
      expenseCategory: string;
      description?: string;
      attachments?: string[];
    },
    user: AuthorizedUser
  ) {
    await assertAt(user, 'circuit_expenditure:create', { type: 'CIRCUIT', id: data.circuitId });

    const circuit = await prisma.circuit.findUnique({ where: { id: data.circuitId } });
    if (!circuit) {
      throw new Error('Circuit not found');
    }

    const summary = await circuitFinanceRepository.getFinancialSummary(data.circuitId);
    if (summary.currentBalance < data.amount) {
      throw new Error(
        `Insufficient circuit balance. Available: $${summary.currentBalance}, Requested: $${data.amount}`
      );
    }

    const expenditure = await circuitFinanceRepository.createExpenditure({
      id: uuidv4(),
      circuitId: data.circuitId,
      amount: data.amount,
      currency: data.currency || 'USD',
      purpose: data.purpose,
      expenseCategory: data.expenseCategory,
      description: data.description || null,
      attachments: data.attachments || [],
      status: 'SUBMITTED',
      requestedBy: user.memberId ?? user.id,
      requestedAt: new Date(),
    });

    await prisma.auditLog.create({
      data: {
        id: uuidv4(),
        action: 'CIRCUIT_EXPENDITURE_REQUESTED',
        actorId: user.id,
        entityType: 'CIRCUIT_FINANCE',
        entityId: data.circuitId,
        churchId: user.churchId,
        changes: JSON.stringify({ expenditure }),
        timestamp: new Date(),
      },
    });

    return expenditure;
  }

  async listPendingExpenditures(circuitId: string, user: AuthorizedUser, options?: { skip?: number; take?: number }) {
    const circuit = await prisma.circuit.findUnique({ where: { id: circuitId } });
    if (!circuit) {
      throw new Error('Circuit not found');
    }

    await assertAt(user, 'circuit_expenditure:approve', { type: 'CIRCUIT', id: circuitId });

    const { expenditures, total } = await circuitFinanceRepository.listPendingExpenditures(circuitId, options);

    return {
      circuitId,
      expenditures,
      total,
      skip: options?.skip ?? 0,
      take: options?.take ?? 20,
    };
  }

  async approveCircuitExpenditure(
    expenditureId: string,
    approved: boolean,
    approverNotes: string | undefined,
    user: AuthorizedUser,
    circuitId?: string
  ) {
    const expenditure = await prisma.circuitExpenditure.findUnique({
      where: { id: expenditureId },
    });

    if (!expenditure) {
      throw new Error('Expenditure not found');
    }
    if (circuitId && expenditure.circuitId !== circuitId) {
      throw new Error('Expenditure does not belong to the provided circuit');
    }
    await assertAt(user, 'circuit_expenditure:approve', { type: 'CIRCUIT', id: expenditure.circuitId });

    if (expenditure.status !== 'SUBMITTED') {
      throw new Error(`Cannot approve: expenditure status is ${expenditure.status}`);
    }

    // The person who asked for the money cannot be the one who releases it.
    if (approved && [user.id, user.memberId].some((id) => id && id === expenditure.requestedBy)) {
      throw new Error('Cannot approve your own request');
    }

    const gated = await approvalGate(user, 'CIRCUIT', expenditureId, expenditure.amount, approved, approverNotes);
    if (gated.waiting) return { ...expenditure, awaitingSecondApproval: true, approvalsRecorded: gated.approvals, approvalsNeeded: gated.needed };

    const updated = await circuitFinanceRepository.claimExpenditure(expenditureId, 'SUBMITTED', { circuitId: expenditure.circuitId }, {
      status: approved ? 'APPROVED' : 'REJECTED',
      approvedBy: user.id,
      approvedAt: new Date(),
      approverNotes: approverNotes || null,
    });
    if (!updated) {
      throw new Error('Cannot approve: this expenditure was already decided');
    }

    await prisma.auditLog.create({
      data: {
        id: uuidv4(),
        action: approved ? 'CIRCUIT_EXPENDITURE_APPROVED' : 'CIRCUIT_EXPENDITURE_REJECTED',
        actorId: user.id,
        entityType: 'CIRCUIT_FINANCE',
        entityId: expenditure.circuitId,
        churchId: user.churchId,
        changes: JSON.stringify({ expenditureId, approved, approverNotes }),
        timestamp: new Date(),
      },
    });

    return updated;
  }

  async paymentCircuitExpenditure(
    expenditureId: string,
    paymentMethod: string,
    user: AuthorizedUser,
    circuitId?: string
  ) {
    const expenditure = await prisma.circuitExpenditure.findUnique({ where: { id: expenditureId } });
    if (!expenditure) {
      throw new Error('Expenditure not found');
    }
    if (circuitId && expenditure.circuitId !== circuitId) {
      throw new Error('Expenditure does not belong to the provided circuit');
    }
    await assertAt(user, 'circuit_payment:create', { type: 'CIRCUIT', id: expenditure.circuitId });

    if (expenditure.status !== 'APPROVED') {
      throw new Error('Can only pay approved expenditures');
    }

    await assertPayer(user, 'CIRCUIT', expenditureId, expenditure.requestedBy);

    const updated = await circuitFinanceRepository.claimExpenditure(expenditureId, 'APPROVED', { circuitId: expenditure.circuitId }, {
      status: 'PAID',
      paidAt: new Date(),
      paymentMethod,
    });
    if (!updated) {
      throw new Error('Cannot pay: this expenditure was already paid or changed');
    }

    await prisma.auditLog.create({
      data: {
        id: uuidv4(),
        action: 'CIRCUIT_EXPENDITURE_PAID',
        actorId: user.id,
        entityType: 'CIRCUIT_FINANCE',
        entityId: expenditure.circuitId,
        churchId: user.churchId,
        changes: JSON.stringify({ expenditureId, paymentMethod }),
        timestamp: new Date(),
      },
    });

    return updated;
  }
}

export const circuitFinanceService = new CircuitFinanceService();
