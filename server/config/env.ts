import fs from 'node:fs';
import path from 'node:path';

export const ROOT_DIR = path.resolve(import.meta.dirname, '../..');
export const DATA_DIR = path.join(ROOT_DIR, 'data');
export const UPLOADS_DIR = path.join(ROOT_DIR, 'uploads');
export const BACKUPS_DIR = path.join(ROOT_DIR, 'backups');
export const LOGS_DIR = path.join(ROOT_DIR, 'logs');
export const DIST_DIR = path.join(ROOT_DIR, 'dist');

export function isPostgresUrl(url: string | undefined): boolean {
  if (!url) return false;
  return /^postgres(ql)?:\/\//i.test(url.trim());
}

export const env = {
  port: Number(process.env.PORT || 4000),
  host: process.env.HOST || '0.0.0.0',
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || `file:${path.join(DATA_DIR, 'hostel.db')}`,
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabasePublishableKey: process.env.SUPABASE_PUBLISHABLE_KEY || '',
  supabaseSecretKey: process.env.SUPABASE_SECRET_KEY || '',
  sessionSecret:
    process.env.SESSION_SECRET || 'hostelos-local-dev-secret-change-in-production-32chars',
  sessionTtlHours: Number(process.env.SESSION_TTL_HOURS || 72),
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  autoBackupIntervalMinutes: Number(process.env.AUTO_BACKUP_INTERVAL_MINUTES || 360),
  backupRetentionCount: Number(process.env.BACKUP_RETENTION_COUNT || 14),
};

export function ensureLocalDirectories(): void {
  const dirs = [
    DATA_DIR,
    path.join(UPLOADS_DIR, 'residents'),
    path.join(UPLOADS_DIR, 'documents'),
    path.join(UPLOADS_DIR, 'receipts'),
    path.join(UPLOADS_DIR, 'complaints'),
    path.join(BACKUPS_DIR, 'auto'),
    path.join(BACKUPS_DIR, 'manual'),
    LOGS_DIR,
  ];
  for (const dir of dirs) {
    fs.mkdirSync(dir, { recursive: true });
  }
}
