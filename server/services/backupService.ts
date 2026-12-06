import fs from 'node:fs';
import path from 'node:path';
import { BACKUPS_DIR, DATA_DIR, env } from '../config/env.js';
import { isPostgresDatabase, prisma } from '../config/prisma.js';
import { logger } from '../utils/logger.js';

export interface BackupEntry {
  filename: string;
  mode: 'auto' | 'manual';
  sizeBytes: number;
  createdAt: string;
}

const isBackupFile = (name: string) => name.endsWith('.db') || name.endsWith('.json');

async function createPostgresLogicalSnapshot(targetPath: string): Promise<void> {
  const [
    profiles,
    hostels,
    userRoles,
    buildings,
    floors,
    rooms,
    beds,
    residents,
    residentDocuments,
    applications,
    bookings,
    roomAllocations,
    feeStructures,
    invoices,
    invoiceItems,
    payments,
    refunds,
    expenses,
    staff,
    staffAttendance,
    complaints,
    complaintComments,
    maintenanceTasks,
    announcements,
    notifications,
    auditLogs,
    settings,
  ] = await Promise.all([
    prisma.profile.findMany({
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        avatarUrl: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.hostel.findMany(),
    prisma.userRole.findMany(),
    prisma.building.findMany(),
    prisma.floor.findMany(),
    prisma.room.findMany(),
    prisma.bed.findMany(),
    prisma.resident.findMany(),
    prisma.residentDocument.findMany(),
    prisma.application.findMany(),
    prisma.booking.findMany(),
    prisma.roomAllocation.findMany(),
    prisma.feeStructure.findMany(),
    prisma.invoice.findMany(),
    prisma.invoiceItem.findMany(),
    prisma.payment.findMany(),
    prisma.refund.findMany(),
    prisma.expense.findMany(),
    prisma.staff.findMany(),
    prisma.staffAttendance.findMany(),
    prisma.complaint.findMany(),
    prisma.complaintComment.findMany(),
    prisma.maintenanceTask.findMany(),
    prisma.announcement.findMany(),
    prisma.notification.findMany(),
    prisma.auditLog.findMany(),
    prisma.setting.findMany(),
  ]);

  const snapshot = {
    engine: 'postgresql',
    exportedAt: new Date().toISOString(),
    tables: {
      profiles,
      hostels,
      userRoles,
      buildings,
      floors,
      rooms,
      beds,
      residents,
      residentDocuments,
      applications,
      bookings,
      roomAllocations,
      feeStructures,
      invoices,
      invoiceItems,
      payments,
      refunds,
      expenses,
      staff,
      staffAttendance,
      complaints,
      complaintComments,
      maintenanceTasks,
      announcements,
      notifications,
      auditLogs,
      settings,
    },
  };

  fs.writeFileSync(targetPath, JSON.stringify(snapshot, null, 2), 'utf8');
}

export async function createDatabaseBackup(
  mode: 'auto' | 'manual',
  label?: string
): Promise<BackupEntry> {
  const targetDir = path.join(BACKUPS_DIR, mode);
  fs.mkdirSync(targetDir, { recursive: true });

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const safeLabel = label ? `-${label.replace(/[^a-zA-Z0-9_-]/g, '')}` : '';
  const postgresMode = isPostgresDatabase();
  const filename = postgresMode
    ? `hostel-pg-${stamp}${safeLabel}.json`
    : `hostel-${stamp}${safeLabel}.db`;
  const targetPath = path.join(targetDir, filename);

  if (postgresMode) {
    await createPostgresLogicalSnapshot(targetPath);
  } else {
    // Flush WAL and create transactionally consistent snapshot using SQLite VACUUM INTO
    await prisma.$queryRawUnsafe('PRAGMA wal_checkpoint(TRUNCATE);');
    const escaped = targetPath.replace(/'/g, "''");
    await prisma.$executeRawUnsafe(`VACUUM INTO '${escaped}';`);
  }

  const stats = fs.statSync(targetPath);

  if (mode === 'auto') {
    pruneOldAutoBackups(targetDir, env.backupRetentionCount);
  }

  logger.info(`Database ${mode} backup created`, {
    engine: postgresMode ? 'postgresql' : 'sqlite',
    filename,
    sizeBytes: stats.size,
  });

  return {
    filename,
    mode,
    sizeBytes: stats.size,
    createdAt: stats.birthtime.toISOString(),
  };
}

function pruneOldAutoBackups(dir: string, keepCount: number): void {
  const files = fs
    .readdirSync(dir)
    .filter(isBackupFile)
    .map((f) => ({
      name: f,
      mtime: fs.statSync(path.join(dir, f)).mtimeMs,
    }))
    .sort((a, b) => b.mtime - a.mtime);

  for (const stale of files.slice(keepCount)) {
    fs.unlinkSync(path.join(dir, stale.name));
  }
}

export function listBackups(): BackupEntry[] {
  const results: BackupEntry[] = [];
  for (const mode of ['manual', 'auto'] as const) {
    const dir = path.join(BACKUPS_DIR, mode);
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir)) {
      if (!isBackupFile(file)) continue;
      const stats = fs.statSync(path.join(dir, file));
      results.push({
        filename: file,
        mode,
        sizeBytes: stats.size,
        createdAt: stats.mtime.toISOString(),
      });
    }
  }
  return results.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function runDatabaseIntegrityCheck(): Promise<{
  databaseEngine: 'sqlite' | 'postgresql';
  sqliteIntegrity: string;
  foreignKeyViolations: number;
  balanceMismatches: number;
  dbSizeBytes: number;
  checkedAt: string;
}> {
  const postgresMode = isPostgresDatabase();

  let integrityStatus = 'unknown';
  let foreignKeyViolations = 0;
  let dbSizeBytes = 0;

  if (postgresMode) {
    await prisma.$queryRawUnsafe('SELECT 1 AS ok;');
    integrityStatus = 'ok';
    const [fkRows, sizeRows] = await Promise.all([
      prisma.$queryRawUnsafe<{ unvalidated: number }[]>(
        "SELECT COUNT(*)::int AS unvalidated FROM pg_constraint WHERE contype = 'f' AND NOT convalidated;"
      ),
      prisma.$queryRawUnsafe<{ size_bytes: number }[]>(
        'SELECT pg_database_size(current_database())::float8 AS size_bytes;'
      ),
    ]);
    foreignKeyViolations = Number(fkRows[0]?.unvalidated ?? 0);
    dbSizeBytes = Math.round(Number(sizeRows[0]?.size_bytes ?? 0));
  } else {
    const integrityRows = await prisma.$queryRawUnsafe<{ integrity_check: string }[]>(
      'PRAGMA integrity_check;'
    );
    const fkRows = await prisma.$queryRawUnsafe<unknown[]>('PRAGMA foreign_key_check;');
    integrityStatus = integrityRows[0]?.integrity_check ?? 'unknown';
    foreignKeyViolations = fkRows.length;
    const dbPath = path.join(DATA_DIR, 'hostel.db');
    dbSizeBytes = fs.existsSync(dbPath) ? fs.statSync(dbPath).size : 0;
  }

  const invoices = await prisma.invoice.findMany({
    select: {
      totalAmount: true,
      paidAmount: true,
      refundedAmount: true,
      balanceDue: true,
    },
  });

  let balanceMismatches = 0;
  for (const inv of invoices) {
    const expected = Math.max(
      0,
      Math.round((inv.totalAmount - (inv.paidAmount - inv.refundedAmount)) * 100) / 100
    );
    if (Math.abs(expected - inv.balanceDue) > 0.01) {
      balanceMismatches += 1;
    }
  }

  return {
    databaseEngine: postgresMode ? 'postgresql' : 'sqlite',
    sqliteIntegrity: integrityStatus,
    foreignKeyViolations,
    balanceMismatches,
    dbSizeBytes,
    checkedAt: new Date().toISOString(),
  };
}

let backupTimer: NodeJS.Timeout | null = null;

export function startAutomaticBackupScheduler(): void {
  if (isPostgresDatabase()) {
    logger.info('PostgreSQL server database active; local SQLite auto-backup scheduler skipped.');
    return;
  }
  if (backupTimer) return;
  const intervalMs = Math.max(5, env.autoBackupIntervalMinutes) * 60_000;

  // Initial delayed startup backup + periodic schedule
  setTimeout(() => {
    void createDatabaseBackup('auto', 'startup').catch((err) =>
      logger.error('Startup auto-backup failed', err)
    );
  }, 5000);

  backupTimer = setInterval(() => {
    void createDatabaseBackup('auto', 'scheduled').catch((err) =>
      logger.error('Scheduled auto-backup failed', err)
    );
  }, intervalMs);
}

export function stopAutomaticBackupScheduler(): void {
  if (backupTimer) {
    clearInterval(backupTimer);
    backupTimer = null;
  }
}
