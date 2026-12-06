import 'dotenv/config';
import { ensureLocalDirectories, env } from './config/env.js';
import { configureDatabase, isPostgresDatabase, prisma } from './config/prisma.js';
import { createApp } from './app.js';
import {
  startAutomaticBackupScheduler,
  stopAutomaticBackupScheduler,
} from './services/backupService.js';
import { logger } from './utils/logger.js';

async function bootstrap() {
  ensureLocalDirectories();
  await configureDatabase();

  const dbMode = isPostgresDatabase() ? 'PostgreSQL (Server DB)' : 'SQLite (Local DB)';
  const app = createApp();
  const server = app.listen(env.port, env.host, () => {
    logger.info(`HostelOS server listening on http://${env.host}:${env.port} [${dbMode}]`);
    console.log(`HostelOS server running at http://localhost:${env.port} [${dbMode}]`);
  });

  startAutomaticBackupScheduler();

  const shutdown = async () => {
    stopAutomaticBackupScheduler();
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  logger.error('Failed to start HostelOS server', err);
  console.error(err);
  process.exit(1);
});
