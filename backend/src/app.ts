import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import { checkDatabaseHealth } from './config/db';
import { authRouter } from './routes/auth';
import { catalogRouter } from './routes/catalog';
import { sessionsRouter } from './routes/sessions';
import { dashboardRouter } from './routes/dashboard';
import { leaderboardRouter } from './routes/leaderboard';
import { profileRouter } from './routes/profile';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: [env.frontendOrigin, 'http://127.0.0.1:5173', 'http://localhost:4173'],
      credentials: true,
    })
  );
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/v1/health', async (_req, res) => {
    const database = await checkDatabaseHealth();
    res.json({
      status: 'ok',
      service: 'ASTRA Backend API',
      database,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/catalog', catalogRouter);
  app.use('/api/v1/sessions', sessionsRouter);
  app.use('/api/v1/dashboard', dashboardRouter);
  app.use('/api/v1/leaderboard', leaderboardRouter);
  app.use('/api/v1/profile', profileRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Internal server error';
    if (env.nodeEnv !== 'test') {
      console.error('[ASTRA API Error]', err);
    }
    res.status(500).json({ error: message });
  });

  return app;
}
