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

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found.',
  });
});

app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON request body.',
    });
  }

  console.error('Unhandled server error:', err);
  return res.status(500).json({
    success: false,
    message: 'Internal server error.',
  });
});

export default app;
