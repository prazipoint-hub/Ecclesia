import { NextFunction, Request, Response, Router } from 'express';
import { authenticate } from '@/middleware/auth';
import { authorizeOrScoped } from '@/middleware/authorization';
import { meetingController as c } from '../controller/meetings';

const router = Router();
router.use(authenticate, (_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

// Fixed "meetings"/"decisions" segments come first so they are not read as committee ids.
router.get('/meetings/:meetingId', authorizeOrScoped('committee:view'), c.get);
router.put('/meetings/:meetingId', authorizeOrScoped('committee:meeting:manage'), c.update);
router.post('/meetings/:meetingId/held', authorizeOrScoped('committee:meeting:manage'), c.markHeld);
router.post('/meetings/:meetingId/cancel', authorizeOrScoped('committee:meeting:manage'), c.cancel);
router.post('/meetings/:meetingId/lock-minutes', authorizeOrScoped('committee:meeting:manage'), c.lockMinutes);
router.post('/meetings/:meetingId/decisions', authorizeOrScoped('committee:meeting:manage'), c.addDecision);
router.put('/decisions/:decisionId', authorizeOrScoped('committee:meeting:manage'), c.updateDecision);
router.delete('/decisions/:decisionId', authorizeOrScoped('committee:meeting:manage'), c.deleteDecision);

router.get('/:committeeId/meetings', authorizeOrScoped('committee:view'), c.list);
router.post('/:committeeId/meetings', authorizeOrScoped('committee:meeting:create'), c.create);

export default router;
