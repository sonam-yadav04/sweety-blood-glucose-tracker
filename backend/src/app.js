import express from 'express';
import cors from 'cors';
import { checkDbConnection } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import readingRoutes from './routes/readingRoutes.js';
import reportRoutes from './routes/reportRoutes.js';

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/readings', readingRoutes);
app.use('/api/reports', reportRoutes);

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', message: 'Sweety backend is running' });
});

app.get('/api/health/db', async (req, res) => {
  const result = await checkDbConnection();

  if (!result.ok) {
    return res.status(503).json({
      status: 'error',
      database: 'disconnected',
      message: result.error,
    });
  }

  return res.status(200).json({
    status: 'ok',
    database: 'connected',
    timestamp: result.timestamp,
  });
});

export default app;
