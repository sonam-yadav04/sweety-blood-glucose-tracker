import { Router } from 'express';
import {
  addReading,
  deleteReading,
  getReadings,
  updateReading,
} from '../controllers/readingController.js';
import { authenticate } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', authenticate, getReadings);
router.post('/', authenticate, addReading);
router.put('/:id', authenticate, updateReading);
router.delete('/:id', authenticate, deleteReading);

export default router;
