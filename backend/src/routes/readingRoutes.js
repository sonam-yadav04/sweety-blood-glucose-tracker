import { Router } from 'express';
import { addReading, getReadings } from '../controllers/readingController.js';
import { authenticate } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', authenticate, getReadings);
router.post('/', authenticate, addReading);

export default router;
