import { Response } from 'express';
import { sectionFinanceService } from '../service';
import { AuditFindingSchema, CompleteSectionAuditSchema, CreateSectionReceiptSchema, CreateSectionExpenditureSchema, PendingListQuerySchema, StartSectionAuditSchema, UpdateAuditFindingSchema } from '../types';
import { sectionAuditService } from '../service/audits';
import { AuthRequest } from '@/types';
import { handleError } from '@/utils/errorHandler';

export class SectionFinanceController {
  async printReceipt(req: AuthRequest, res: Response): Promise<void> { try { res.json(await sectionFinanceService.receiptForPrint(req.params.sectionId, req.params.receiptId, req.user!)); } catch (error) { handleError(error, res); } }
  async listAudits(req: AuthRequest, res: Response): Promise<void> { try { res.json(await sectionAuditService.list(req.user!, req.params.sectionId)); } catch (error) { handleError(error, res); } }
  async startAudit(req: AuthRequest, res: Response): Promise<void> { try { res.status(201).json(await sectionAuditService.start(req.user!, req.params.sectionId, StartSectionAuditSchema.parse(req.body))); } catch (error) { handleError(error, res); } }
  async completeAudit(req: AuthRequest, res: Response): Promise<void> { try { res.json(await sectionAuditService.complete(req.user!, req.params.sectionId, req.params.auditId, CompleteSectionAuditSchema.parse(req.body))); } catch (error) { handleError(error, res); } }
  async addAuditFinding(req: AuthRequest, res: Response): Promise<void> { try { res.status(201).json(await sectionAuditService.addFinding(req.user!, req.params.sectionId, req.params.auditId, AuditFindingSchema.parse(req.body))); } catch (error) { handleError(error, res); } }
  async updateAuditFinding(req: AuthRequest, res: Response): Promise<void> { try { res.json(await sectionAuditService.updateFinding(req.user!, req.params.sectionId, req.params.auditId, req.params.findingId, UpdateAuditFindingSchema.parse(req.body))); } catch (error) { handleError(error, res); } }
  /**
   * GET /api/v2/sections/:sectionId/finance/dashboard
   */
  async getDashboard(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { sectionId } = req.params;
      const dashboard = await sectionFinanceService.getSectionFinanceDashboard(sectionId, req.user!);

      res.json(dashboard);
    } catch (error) {
      handleError(error, res);
    }
  }

  /**
   * POST /api/v2/sections/:sectionId/finance/receipts
   * Create section receipt
   */
  async createReceipt(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { sectionId } = req.params;
      const validated = CreateSectionReceiptSchema.parse({
        ...req.body,
        sectionId,
      });

      const receipt = await sectionFinanceService.createSectionReceipt(validated, req.user!);

      res.status(201).json(receipt);
    } catch (error) {
      handleError(error, res);
    }
  }

  /**
   * POST /api/v2/sections/:sectionId/finance/expenditures
   * Create section expenditure request
   */
  async createExpenditure(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { sectionId } = req.params;
      const validated = CreateSectionExpenditureSchema.parse({
        ...req.body,
        sectionId,
      });

      const expenditure = await sectionFinanceService.createSectionExpenditure(validated, req.user!);

      res.status(201).json(expenditure);
    } catch (error) {
      handleError(error, res);
    }
  }

  /**
   * GET /api/v2/sections/:sectionId/finance/expenditures/pending
   * List pending expenditures for approval
   */
  async listPendingExpenditures(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { sectionId } = req.params;
      const page = PendingListQuerySchema.parse(req.query);

      const pending = await sectionFinanceService.listPendingExpenditures(
        sectionId,
        req.user!,
        page
      );

      res.json(pending);
    } catch (error) {
      handleError(error, res);
    }
  }

  /**
   * POST /api/v2/sections/:sectionId/finance/expenditures/:expenditureId/approve
   * Approve or reject section expenditure
   */
  async approveExpenditure(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { sectionId, expenditureId } = req.params;
      const { approved, approverNotes } = req.body;

      if (typeof approved !== 'boolean') {
        res.status(400).json({ error: 'approved field required (true or false)' });
        return;
      }

      const result = await sectionFinanceService.approveSectionExpenditure(
        expenditureId,
        approved,
        approverNotes,
        req.user!,
        sectionId
      );

      res.json(result);
    } catch (error) {
      handleError(error, res);
    }
  }

  /**
   * POST /api/v2/sections/:sectionId/finance/expenditures/:expenditureId/pay
   * Record payment for approved expenditure
   */
  async paymentExpenditure(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { sectionId, expenditureId } = req.params;
      const { paymentMethod } = req.body;

      if (!paymentMethod) {
        res.status(400).json({ error: 'paymentMethod required' });
        return;
      }

      const result = await sectionFinanceService.paymentSectionExpenditure(
        expenditureId,
        paymentMethod,
        req.user!,
        sectionId
      );

      res.json(result);
    } catch (error) {
      handleError(error, res);
    }
  }
}

export const sectionFinanceController = new SectionFinanceController();
