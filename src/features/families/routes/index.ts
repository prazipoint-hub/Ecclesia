import { Router } from 'express';
import { familyController } from '../controller';
import { authenticate } from '@/middleware/auth';
import { authorizeOrScoped } from '@/middleware/authorization';

const router = Router();

router.use(authenticate);

/**
 * GET /api/v2/families
 */
router.get('/', familyController.listFamilies.bind(familyController));

/**
 * POST /api/v2/families
 * Required permission: family:create
 */
router.post('/', authorizeOrScoped('family:create'), familyController.createFamily.bind(familyController));

/**
 * GET /api/v2/families/:id
 */
router.get('/:id', familyController.getFamily.bind(familyController));

/**
 * GET /api/v2/families/:id/members
 */
router.get('/:id/members', familyController.getFamilyMembers.bind(familyController));

/**
 * POST /api/v2/families/:id/members
 * Required permission: family:update
 */
router.post(
  '/:id/members',
  authorizeOrScoped('family:update'),
  familyController.addMemberToFamily.bind(familyController)
);

export default router;
