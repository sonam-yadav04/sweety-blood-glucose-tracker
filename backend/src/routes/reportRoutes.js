import { Router } from 'express';
import {
  getDailyReport,
  getMonthlyReadingsReport,
  getMonthlyReport,
  getMonthToDateReport,
} from '../controllers/reportController.js';
import { authenticate } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/daily', authenticate, getDailyReport);
router.get('/month-to-date', authenticate, getMonthToDateReport);
router.get('/monthly', authenticate, getMonthlyReport);
router.get('/monthly-readings', authenticate, getMonthlyReadingsReport);

export default router;
