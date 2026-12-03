import { Router } from 'express';
import { authenticate } from '@/middleware/auth';
import { authorizeOrScoped } from '@/middleware/authorization';
import { pastoralCaseController } from '../controller';

const router = Router();
router.use(authenticate);

router.get('/', authorizeOrScoped('pastoral:case:view'), pastoralCaseController.list.bind(pastoralCaseController));
router.post('/', authorizeOrScoped('pastoral:case:create'), pastoralCaseController.create.bind(pastoralCaseController));
router.get('/:caseId', authorizeOrScoped('pastoral:case:view'), pastoralCaseController.get.bind(pastoralCaseController));
router.put('/:caseId', authorizeOrScoped('pastoral:case:update'), pastoralCaseController.update.bind(pastoralCaseController));
router.post('/:caseId/close', authorizeOrScoped('pastoral:case:close'), pastoralCaseController.close.bind(pastoralCaseController));
router.post('/:caseId/activities', authorizeOrScoped('pastoral:case:update'), pastoralCaseController.addActivity.bind(pastoralCaseController));
router.get('/:caseId/timeline', authorizeOrScoped('pastoral:case:view'), pastoralCaseController.timeline.bind(pastoralCaseController));

export default router;
