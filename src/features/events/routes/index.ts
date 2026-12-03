import { Router } from 'express';
import { authenticate } from '@/middleware/auth';
import { authorizeOrScoped } from '@/middleware/authorization';
import { eventController } from '../controller';

const router = Router();
router.use(authenticate);
router.get('/', authorizeOrScoped('event:view'), eventController.list.bind(eventController));
router.post('/', authorizeOrScoped('event:create'), eventController.create.bind(eventController));
router.get('/:eventId', authorizeOrScoped('event:view'), eventController.get.bind(eventController));
router.put('/:eventId', authorizeOrScoped('event:update'), eventController.update.bind(eventController));
router.get('/:eventId/attendance', authorizeOrScoped('event:view'), eventController.listAttendance.bind(eventController));
router.post('/:eventId/attendance', authorizeOrScoped('event:attendance:record'), eventController.recordAttendance.bind(eventController));
export default router;
