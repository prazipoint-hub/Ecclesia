import { NextFunction, Request, Response, Router } from 'express';
import { authenticate } from '@/middleware/auth';
import { authorizeOrScoped } from '@/middleware/authorization';
import { pastoralCareController as c } from '../controller';

const router = Router();
router.use(authenticate, (_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

router.get('/dashboard', authorizeOrScoped('pastoral:dashboard:view'), c.dashboard);
router.get('/members/:memberId/care-profile', authorizeOrScoped('pastoral:case:view'), c.careProfile);

router.get('/visits', authorizeOrScoped('pastoral:visit:view'), c.listVisits);
router.post('/visits', authorizeOrScoped('pastoral:visit:create'), c.createVisit);
router.get('/visits/:id', authorizeOrScoped('pastoral:visit:view'), c.getVisit);
router.put('/visits/:id', authorizeOrScoped('pastoral:visit:update'), c.updateVisit);

router.get('/counseling', authorizeOrScoped('pastoral:counseling:view'), c.listCounseling);
router.post('/counseling', authorizeOrScoped('pastoral:counseling:create'), c.createCounseling);
router.get('/counseling/:id', authorizeOrScoped('pastoral:counseling:view'), c.getCounseling);
router.put('/counseling/:id', authorizeOrScoped('pastoral:counseling:update'), c.updateCounseling);

// Any signed-in member can ask for prayer and see their own requests and the church-wide wall.
router.post('/prayer', c.submitPrayer);
router.get('/prayer/mine', c.myPrayer);
router.get('/prayer/wall', c.prayerWall);
router.get('/prayer', authorizeOrScoped('pastoral:prayer:view'), c.listPrayer);
router.get('/prayer/:id', c.getPrayer); // owner, or prayer:view (checked in the service)
router.put('/prayer/:id/status', authorizeOrScoped('pastoral:prayer:manage'), c.updatePrayerStatus);

router.get('/referrals', authorizeOrScoped('pastoral:referral:view'), c.listReferrals);
router.post('/referrals', authorizeOrScoped('pastoral:referral:create'), c.createReferral);
router.get('/referrals/:id', authorizeOrScoped('pastoral:referral:view'), c.getReferral);
router.put('/referrals/:id', authorizeOrScoped('pastoral:referral:update'), c.updateReferral);

router.get('/followups', authorizeOrScoped('pastoral:followup:view'), c.listFollowUps);
router.post('/followups', authorizeOrScoped('pastoral:followup:manage'), c.createFollowUp);
router.post('/followups/:id/complete', authorizeOrScoped('pastoral:followup:manage'), c.completeFollowUp);
router.post('/followups/:id/cancel', authorizeOrScoped('pastoral:followup:manage'), c.cancelFollowUp);

router.get('/assessments', authorizeOrScoped('pastoral:assessment:view'), c.listAssessments);
router.post('/assessments', authorizeOrScoped('pastoral:assessment:update'), c.createAssessment);

const sacrament = authorizeOrScoped('pastoral:sacrament:manage');
router.get('/sacraments/baptisms', sacrament, c.listBaptisms);
router.post('/sacraments/baptisms', sacrament, c.createBaptism);
router.put('/sacraments/baptisms/:id', sacrament, c.advanceBaptism);
router.get('/sacraments/confirmations', sacrament, c.listConfirmations);
router.post('/sacraments/confirmations', sacrament, c.createConfirmation);
router.put('/sacraments/confirmations/:id', sacrament, c.advanceConfirmation);
router.get('/sacraments/marriages', sacrament, c.listMarriages);
router.post('/sacraments/marriages', sacrament, c.createMarriage);
router.put('/sacraments/marriages/:id', sacrament, c.advanceMarriage);
router.get('/sacraments/funerals', sacrament, c.listFunerals);
router.post('/sacraments/funerals', sacrament, c.createFuneral);
router.put('/sacraments/funerals/:id', sacrament, c.updateFuneral);

export default router;
