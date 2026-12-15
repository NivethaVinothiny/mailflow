import cors from 'cors';
import express from 'express';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import mailRoutes from './routes/mailRoutes.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
  app.use(express.json({ limit: '200kb' }));

  app.use('/api/auth', authRoutes);
  app.use('/api/mail', mailRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
