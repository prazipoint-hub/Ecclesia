import { Router } from 'express';
import { authenticate } from '@/middleware/auth';
import { handleError } from '@/utils/errorHandler';
import { accessDirectoryService } from '@/features/access/service/directory';
import { circuitController, hierarchyController } from '../controller';
import { miniConferenceService, MiniCreateSchema, ProgrammeSchema } from '../service/miniConference';

const router = Router();
router.use(authenticate);
router.get('/me', hierarchyController.getCurrentWorkspace.bind(hierarchyController));
router.get('/churches/:churchId', hierarchyController.getChurchWorkspace.bind(hierarchyController));

router.get('/units', async (req, res) => { try { res.json(await accessDirectoryService.registrableUnits((req as never as { user: never }).user)); } catch (e) { handleError(e, res); } });
router.get('/circuits', circuitController.list);
router.post('/circuits', circuitController.register);
router.put('/circuits/:circuitId/status', circuitController.changeStatus);
router.post('/circuits/:circuitId/secretary-invitation', circuitController.resendSecretaryInvite);
router.get('/circuits/:circuitId/onboarding', circuitController.onboarding);
router.post('/circuits/:circuitId/onboarding/steps/:step/confirm', circuitController.confirmStep);
router.post('/circuits/:circuitId/onboarding/complete', circuitController.completeOnboarding);
router.post('/mini-conferences', async (req, res) => { try { res.status(201).json(await miniConferenceService.create((req as never as { user: never }).user, MiniCreateSchema.parse(req.body))); } catch (e) { handleError(e, res); } });
router.get('/mini-conferences', async (req, res) => { try { res.json({ miniConferences: await miniConferenceService.list((req as never as { user: never }).user) }); } catch (e) { handleError(e, res); } });
router.get('/mini-conferences/:id/dashboard', async (req, res) => { try { res.json(await miniConferenceService.dashboard((req as never as { user: never }).user, req.params.id)); } catch (e) { handleError(e, res); } });
router.post('/mini-conferences/:id/programmes', async (req, res) => { try { res.status(201).json(await miniConferenceService.addProgramme((req as never as { user: never }).user, req.params.id, ProgrammeSchema.parse(req.body))); } catch (e) { handleError(e, res); } });

export default router;
