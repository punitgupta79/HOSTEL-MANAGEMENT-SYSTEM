import { createRequire } from 'node:module';
import path from 'node:path';
import { PrismaClient as PostgresPrismaClient } from '@prisma/client';
import { DATA_DIR, IS_VERCEL, isPostgresUrl } from './env.js';

const require = createRequire(import.meta.url);

function normalizePostgresUrl(raw: string): string {
  try {
    const url = new URL(raw);
    const isSupabasePooler =
      url.hostname.endsWith('.pooler.supabase.com') && url.port === '6543';
    if (isSupabasePooler && !url.searchParams.has('pgbouncer')) {
      url.searchParams.set('pgbouncer', 'true');
    }
    if (
      (url.hostname.endsWith('.supabase.co') || url.hostname.endsWith('.supabase.com')) &&
      !url.searchParams.has('sslmode')
    ) {
      url.searchParams.set('sslmode', 'require');
    }
    return url.toString();
  } catch {
    return raw;
  }
}

function resolveDatabaseUrl(): string {
  const raw = process.env.DATABASE_URL?.trim();
  if (!raw || raw.startsWith('file:../data/') || raw.startsWith('file:./data/')) {
    return `file:${path.join(DATA_DIR, 'hostel.db')}`;
  }
  if (isPostgresUrl(raw)) {
    return normalizePostgresUrl(raw);
  }
  return raw;
}

export const activeDatabaseUrl = resolveDatabaseUrl();

export function isPostgresDatabase(): boolean {
  return isPostgresUrl(activeDatabaseUrl);
}

function createPrismaClient(databaseUrl: string): PostgresPrismaClient {
  const logLevels: ('error' | 'warn')[] =
    process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'];

  if (isPostgresUrl(databaseUrl)) {
    return new PostgresPrismaClient({
      datasources: { db: { url: databaseUrl } },
      log: logLevels,
      transactionOptions: {
        maxWait: 5000,
        timeout: 15000,
      },
    });
  }

  if (IS_VERCEL) {
    throw new Error(
      'DATABASE_URL on Vercel must be a postgresql://... Supabase connection string (currently resolved to local SQLite).'
    );
  }

  // Indirect require keeps Vercel serverless bundler from failing when SQLite client is omitted
  const sqliteClientModule = '@prisma/sqlite-client';
  const { PrismaClient: SqlitePrismaClient } = require(sqliteClientModule) as {
    PrismaClient: new (opts: Record<string, unknown>) => PostgresPrismaClient;
  };
  return new SqlitePrismaClient({
    datasources: { db: { url: databaseUrl } },
    log: logLevels,
  });
}

const globalForPrisma = globalThis as unknown as {
  prisma?: PostgresPrismaClient;
  prismaUrl?: string;
};

export const prisma =
  globalForPrisma.prisma && globalForPrisma.prismaUrl === activeDatabaseUrl
    ? globalForPrisma.prisma
    : createPrismaClient(activeDatabaseUrl);

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaUrl = activeDatabaseUrl;
}

export async function configureDatabase(): Promise<void> {
  if (isPostgresDatabase()) {
    await prisma.$queryRawUnsafe('SELECT 1;');
    return;
  }
  await prisma.$queryRawUnsafe('PRAGMA journal_mode = WAL;');
  await prisma.$queryRawUnsafe('PRAGMA foreign_keys = ON;');
  await prisma.$queryRawUnsafe('PRAGMA synchronous = NORMAL;');
  await prisma.$queryRawUnsafe('PRAGMA busy_timeout = 5000;');
}

export async function configureSqlitePragmas(): Promise<void> {
  await configureDatabase();
}
