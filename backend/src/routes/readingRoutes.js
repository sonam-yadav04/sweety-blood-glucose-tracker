import { Router } from 'express';
import { addReading } from '../controllers/readingController.js';
import { authenticate } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/', authenticate, addReading);

export default router;
