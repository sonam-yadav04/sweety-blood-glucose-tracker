import { Router } from 'express';
import {
  getDailyReport,
  getMonthlyReport,
  getMonthToDateReport,
} from '../controllers/reportController.js';
import { authenticate } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/daily', authenticate, getDailyReport);
router.get('/month-to-date', authenticate, getMonthToDateReport);
router.get('/monthly', authenticate, getMonthlyReport);

export default router;
