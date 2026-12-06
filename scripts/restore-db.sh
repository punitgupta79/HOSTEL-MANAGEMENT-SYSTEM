#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

BACKUP_FILE="${1:-}"
DB_FILE="$ROOT_DIR/data/hostel.db"

if [ -z "$BACKUP_FILE" ] || [ ! -f "$BACKUP_FILE" ]; then
  echo "Usage: ./scripts/restore-db.sh <path-to-backup.db>" >&2
  exit 1
fi

if [ -f .hostelos.pid ] && kill -0 "$(cat .hostelos.pid)" 2>/dev/null; then
  echo "Error: Stop HostelOS before restoring database (./scripts/stop.sh)." >&2
  exit 1
fi

if command -v sqlite3 >/dev/null 2>&1; then
  CHECK="$(sqlite3 "$BACKUP_FILE" "PRAGMA integrity_check;")"
  if [ "$CHECK" != "ok" ]; then
    echo "Error: Backup file failed integrity_check ($CHECK)" >&2
    exit 1
  fi
fi

SAFETY_COPY="$ROOT_DIR/backups/manual/pre-restore-$(date +%Y%m%d-%H%M%S).db"
if [ -f "$DB_FILE" ]; then
  cp "$DB_FILE" "$SAFETY_COPY"
  echo "Saved pre-restore snapshot: $SAFETY_COPY"
fi

rm -f "$DB_FILE-wal" "$DB_FILE-shm"
cp "$BACKUP_FILE" "$DB_FILE"
npx prisma migrate deploy >/dev/null
echo "Database restored successfully from $BACKUP_FILE"
