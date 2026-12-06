import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import { DIST_DIR, IS_VERCEL } from './config/env.js';
import { isPostgresDatabase, prisma } from './config/prisma.js';
import { authenticateSession, errorHandler } from './middleware/auth.js';
import { authRouter } from './routes/auth.routes.js';
import { hostelRouter } from './routes/hostel.routes.js';
import { residentRouter } from './routes/resident.routes.js';
import { financeRouter } from './routes/finance.routes.js';
import { operationsRouter } from './routes/operations.routes.js';
import { filesRouter } from './routes/files.routes.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
    })
  );

  app.use(
    cors({
      origin: true,
      credentials: true,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());
  app.use(authenticateSession);

  // Health probe
  app.get('/api/health', async (_req, res) => {
    const database = isPostgresDatabase() ? 'postgresql' : 'sqlite';
    const mode = database === 'postgresql' ? 'server-db' : 'local-first';
    try {
      await prisma.$queryRawUnsafe('SELECT 1');
      res.json({ ok: true, mode, database, connected: true });
    } catch (err) {
      res.status(503).json({
        ok: false,
        mode,
        database,
        connected: false,
        error: err instanceof Error ? err.message : 'Database connection failed',
      });
    }
  });

  // REST API Routes
  app.use('/api/auth', authRouter);
  app.use('/api', hostelRouter);
  app.use('/api', residentRouter);
  app.use('/api/finance', financeRouter);
  app.use('/api', operationsRouter);
  app.use('/api/files', filesRouter);

  // Serve built frontend SPA in production (single-server offline LAN deployment)
  // On Vercel, static assets and SPA routing are served by Vercel CDN via vercel.json.
  // NEVER serve data/, backups/, logs/, or uploads/ as static directories!
  if (!IS_VERCEL && fs.existsSync(DIST_DIR)) {
    app.use(express.static(DIST_DIR));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
