import { NextFunction, Request, Response, Router } from 'express';
import { authenticate } from '@/middleware/auth';
import { authorizeOrScoped } from '@/middleware/authorization';
import { documentController as c } from '../controller';

const router = Router();
router.use(authenticate, (_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

const view = authorizeOrScoped('document:view');
const manage = authorizeOrScoped('document:template:manage');
router.get('/files', view, c.files);
router.post('/files', authorizeOrScoped('document:manage'), c.uploadFile);
router.get('/files/:id/content', view, c.fileContent);
router.put('/files/:id', authorizeOrScoped('document:manage'), c.updateFile);
router.delete('/files/:id', authorizeOrScoped('document:manage'), c.archiveFile);
router.get('/templates', view, c.templates);
router.post('/templates', manage, c.createTemplate);
router.put('/templates/:id', manage, c.updateTemplate);
router.post('/generate', authorizeOrScoped('document:generate'), c.generate);
router.get('/', view, c.list);
router.get('/:id', view, c.get);
router.get('/:id/pdf', view, c.pdf);
router.post('/:id/void', authorizeOrScoped('document:generate'), c.void);

export default router;
