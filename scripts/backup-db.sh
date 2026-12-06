#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

DB_FILE="$ROOT_DIR/data/hostel.db"
BACKUP_DIR="$ROOT_DIR/backups/manual"
mkdir -p "$BACKUP_DIR"

if [ ! -f "$DB_FILE" ]; then
  echo "Error: Database not found at $DB_FILE" >&2
  exit 1
fi

STAMP="$(date +%Y%m%d-%H%M%S)"
OUT_FILE="${1:-$BACKUP_DIR/hostel-manual-$STAMP.db}"

if command -v sqlite3 >/dev/null 2>&1; then
  sqlite3 "$DB_FILE" "PRAGMA wal_checkpoint(TRUNCATE); VACUUM INTO '$OUT_FILE';"
else
  cp "$DB_FILE" "$OUT_FILE"
fi

echo "Backup created: $OUT_FILE"
