import { Router } from 'express';
import { getHistory, sendMail } from '../controllers/mailController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.post('/send', sendMail);
router.get('/history', getHistory);

export default router;
