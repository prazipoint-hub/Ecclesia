import { Router } from 'express';
import { organizationController } from '../controller';
import { authenticate } from '@/middleware/auth';
import { authorizeOrScoped } from '@/middleware/authorization';
import { organizationFinanceService } from '../service/finance';
import { handleError } from '@/utils/errorHandler';
import type { AuthRequest } from '@/types';
import { CreateOrganizationExpenditureSchema, CreateOrganizationReceiptSchema } from '../types';

const router = Router();

router.use(authenticate);

/**
 * GET /api/v2/organizations
 */
router.get('/', organizationController.listOrganizations.bind(organizationController));

/**
 * POST /api/v2/organizations
 * Required permission: organization:create
 */
router.post('/', authorizeOrScoped('organization:create'), organizationController.createOrganization.bind(organizationController));

/**
 * GET /api/v2/organizations/:id
 */
router.get('/:id', organizationController.getOrganization.bind(organizationController));

/**
 * GET /api/v2/organizations/:id/dashboard
 */
router.get('/:id/dashboard', organizationController.getOrganizationDashboard.bind(organizationController));

/**
 * GET /api/v2/organizations/:id/members
 */
router.get('/:id/members', organizationController.getOrganizationMembers.bind(organizationController));

/**
 * POST /api/v2/organizations/:id/members
 * Add member to organization
 * Required permission: organization:manage
 */
router.post(
  '/:id/members',
  authorizeOrScoped('organization:manage'),
  organizationController.addMemberToOrganization.bind(organizationController)
);

// Organisation finance is explicitly scoped in its service; these routes never
// use Circuit membership or a flat church permission as an authority source.
router.post('/:id/finance/sessions', async (req, res) => { try { const body = req.body as { openingBalance: number; currency?: string }; res.status(201).json(await organizationFinanceService.open((req as AuthRequest).user!, req.params.id, body.openingBalance, body.currency)); } catch (e) { handleError(e, res); } });
router.post('/:id/finance/receipts', async (req, res) => { try { const key = typeof req.header('Idempotency-Key') === 'string' ? req.header('Idempotency-Key')! : undefined; res.status(201).json(await organizationFinanceService.receipt((req as AuthRequest).user!, req.params.id, CreateOrganizationReceiptSchema.parse(req.body), key)); } catch (e) { handleError(e, res); } });
router.get('/:id/finance/receipts/:receiptId/print', async (req, res) => { try { res.json(await organizationFinanceService.receiptForPrint((req as AuthRequest).user!, req.params.id, req.params.receiptId)); } catch (e) { handleError(e, res); } });
router.post('/:id/finance/sessions/:sessionId/submit', async (req, res) => { try { const body = req.body as { counts: Array<{ currency: string; counted: number; denominations?: Record<string, number> }>; note?: string }; res.json(await organizationFinanceService.submit((req as AuthRequest).user!, req.params.id, req.params.sessionId, body.counts, body.note)); } catch (e) { handleError(e, res); } });
router.post('/:id/finance/sessions/:sessionId/review', async (req, res) => { try { const body = req.body as { approved: boolean; note: string }; res.json(await organizationFinanceService.review((req as AuthRequest).user!, req.params.id, req.params.sessionId, body.approved, body.note)); } catch (e) { handleError(e, res); } });
router.get('/:id/finance/summary', async (req, res) => { try { res.json(await organizationFinanceService.summary((req as AuthRequest).user!, req.params.id)); } catch (e) { handleError(e, res); } });
router.post('/:id/finance/expenditures', async (req, res) => { try { const body = CreateOrganizationExpenditureSchema.parse(req.body); res.status(201).json(await organizationFinanceService.createExpenditure((req as AuthRequest).user!, req.params.id, body)); } catch (e) { handleError(e, res); } });
router.get('/:id/finance/expenditures', async (req, res) => { try { res.json({ expenditures: await organizationFinanceService.listExpenditures((req as AuthRequest).user!, req.params.id) }); } catch (e) { handleError(e, res); } });
router.post('/:id/finance/expenditures/:expenditureId/approve', async (req, res) => { try { if (typeof req.body.approved !== 'boolean') { res.status(400).json({ error: 'approved field required (true or false)' }); return; } res.json(await organizationFinanceService.decideExpenditure((req as AuthRequest).user!, req.params.id, req.params.expenditureId, req.body.approved, typeof req.body.comments === 'string' ? req.body.comments : undefined)); } catch (e) { handleError(e, res); } });

/**
 * POST /api/v2/organizations/:id/roles
 * Assign organization leadership role
 * Required permission: organization:manage
 */
router.post(
  '/:id/roles',
  authorizeOrScoped('organization:manage'),
  organizationController.assignOrganizationRole.bind(organizationController)
);

export default router;
