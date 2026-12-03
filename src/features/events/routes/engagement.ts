import { NextFunction, Request, Response, Router } from 'express';
import { authenticate } from '@/middleware/auth';
import { authorizeOrScoped } from '@/middleware/authorization';
import { eventEngagementController as c } from '../controller/engagement';

/** Mounted before the core events router so these fixed paths are never read as an event id. */
const router = Router();
router.use(authenticate, (_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

// Any signed-in member
router.get('/upcoming', c.upcoming);
router.get('/members/me/badge', c.myBadge);
router.post('/checkin/self', c.selfCheckIn);
router.get('/volunteers/mine', c.myVolunteering);
router.post('/volunteers/:id/respond', c.respondVolunteer);
router.post('/:eventId/register', c.registerSelf);
router.delete('/:eventId/register', c.cancelSelf);

// Staff
router.get('/analytics/attendance', authorizeOrScoped('attendance:analytics:view'), c.attendanceAnalytics);

router.get('/volunteers', authorizeOrScoped('volunteer:schedule:view'), c.listVolunteers);
router.post('/volunteers', authorizeOrScoped('volunteer:schedule:manage'), c.assignVolunteer);
router.put('/volunteers/:id', authorizeOrScoped('volunteer:schedule:manage'), c.updateVolunteer);

router.get('/absences', authorizeOrScoped('absence:followup:manage'), c.listAbsences);
router.post('/absences/detect', authorizeOrScoped('absence:followup:manage'), c.detectAbsences);
router.put('/absences/:id/assign', authorizeOrScoped('absence:followup:manage'), c.assignAbsence);
router.put('/absences/:id', authorizeOrScoped('absence:followup:manage'), c.updateAbsence);

router.get('/:eventId/qr', authorizeOrScoped('event:qr:generate'), c.eventQr);
router.get('/:eventId/checkins', authorizeOrScoped('event:checkin:manage'), c.listCheckIns);
router.post('/:eventId/checkin', authorizeOrScoped('event:checkin:manage'), c.manualCheckIn);
router.post('/:eventId/checkin/scan', authorizeOrScoped('event:checkin:manage'), c.scanBadge);
router.get('/:eventId/registrations', authorizeOrScoped('event:registration:manage'), c.listRegistrations);
router.post('/:eventId/registrations', authorizeOrScoped('event:registration:manage'), c.registerByStaff);
router.delete('/:eventId/registrations/:registrationId', authorizeOrScoped('event:registration:manage'), c.cancelByStaff);

export default router;
