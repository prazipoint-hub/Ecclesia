import { Router } from 'express';
import { sectionController } from '../controller';
import { authenticate } from '@/middleware/auth';
import { authorizeOrScoped } from '@/middleware/authorization';

const router = Router();

router.use(authenticate);

/**
 * GET /api/v2/sections
 */
router.get('/', sectionController.listSections.bind(sectionController));

/**
 * POST /api/v2/sections
 * Required permission: section:create
 */
router.post('/', authorizeOrScoped('section:create'), sectionController.createSection.bind(sectionController));

/**
 * GET /api/v2/sections/:id
 */
router.get('/:id', sectionController.getSection.bind(sectionController));

/**
 * GET /api/v2/sections/:id/members
 */
router.get('/:id/members', authorizeOrScoped('member:view'), sectionController.getSectionMembers.bind(sectionController));

/**
 * GET /api/v2/sections/:id/leadership
 */
router.get('/:id/leadership', authorizeOrScoped('member:view'), sectionController.getSectionLeadership.bind(sectionController));

/**
 * POST /api/v2/sections/leadership
 * Assign section leadership
 * Required permission: section:manage
 */
router.post(
  '/leadership',
  authorizeOrScoped('section:manage'),
  sectionController.assignLeadership.bind(sectionController)
);

export default router;
