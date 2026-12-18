import cors from 'cors';
import express from 'express';
import mongoose from 'mongoose';
import { getAllowedOrigins } from './config/env.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import mailRoutes from './routes/mailRoutes.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  // Behind Render's proxy, this lets the login rate limiter see each visitor's real IP.
  const proxyHops = Number(process.env.TRUST_PROXY);
  if (Number.isInteger(proxyHops) && proxyHops > 0) app.set('trust proxy', proxyHops);

  app.use(cors({ origin: getAllowedOrigins() }));
  app.use(express.json({ limit: '200kb' }));

  // Used by Render's health check. It never reveals secrets or data.
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/mail', mailRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
