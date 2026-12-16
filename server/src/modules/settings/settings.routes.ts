import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { requireAdmin } from '../../middleware/roleGuard';
import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth';
import { prisma } from '../../config/prisma';

const router = Router();
router.use(authenticate);

router.get('/', async (_req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const settings = await prisma.setting.findMany();
    const map = Object.fromEntries(settings.map((s) => [s.key, s.value]));
    res.json({ success: true, data: map });
  } catch (err) { next(err); }
});

router.patch('/', requireAdmin, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const updates = Object.entries(req.body as Record<string, string>);
    await Promise.all(
      updates.map(([key, value]) =>
        prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } })
      )
    );
    res.json({ success: true, message: 'Settings updated' });
  } catch (err) { next(err); }
});

// Message templates
router.get('/templates', async (_req: AuthRequest, res: Response, next: NextFunction) => {
  try { res.json({ success: true, data: await prisma.messageTemplate.findMany({ orderBy: { name: 'asc' } }) }); } catch (err) { next(err); }
});

router.post('/templates', requireAdmin, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try { res.status(201).json({ success: true, data: await prisma.messageTemplate.create({ data: req.body }) }); } catch (err) { next(err); }
});

router.patch('/templates/:id', requireAdmin, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try { res.json({ success: true, data: await prisma.messageTemplate.update({ where: { id: req.params.id }, data: req.body }) }); } catch (err) { next(err); }
});

router.delete('/templates/:id', requireAdmin, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try { await prisma.messageTemplate.delete({ where: { id: req.params.id } }); res.json({ success: true }); } catch (err) { next(err); }
});

export default router;
