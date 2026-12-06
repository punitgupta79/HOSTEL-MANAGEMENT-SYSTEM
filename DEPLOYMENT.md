# Local Deployment & Operations Guide — HostelOS

## 1. Prerequisites
- Node.js 20+ and npm
- Optional: `sqlite3` CLI (for shell backup/restore `VACUUM INTO` / `PRAGMA integrity_check`)

## 2. Production Build & Startup
```bash
cp .env.example .env
# Edit .env and set a strong 64-character SESSION_SECRET
npm install
npm run db:migrate
npm run db:seed
npm run build
./scripts/start.sh
```
The local server binds to `0.0.0.0:4000` (configurable via `HOST` and `PORT` in `.env`), allowing access at `http://localhost:4000` or across your local LAN (`http://<server-lan-ip>:4000`).

## 3. Stopping the Server
```bash
./scripts/stop.sh
```

## 4. Automatic & Manual Backups
- **Automatic Backups**: On startup and every `AUTO_BACKUP_INTERVAL_MINUTES` (default 360 min), `backupService.ts` runs `PRAGMA wal_checkpoint(TRUNCATE)` and `VACUUM INTO` into `backups/auto/`, keeping the newest `BACKUP_RETENTION_COUNT` snapshots.
- **Manual Backup**:
  ```bash
  ./scripts/backup-db.sh
  ```
  Or trigger a manual backup directly from **Settings → SQLite Backup & Integrity Check**.

## 5. Restoring from Backup
```bash
./scripts/stop.sh
./scripts/restore-db.sh backups/manual/hostel-manual-<timestamp>.db
./scripts/start.sh
```
`restore-db.sh` verifies backup integrity (`PRAGMA integrity_check`), saves a pre-restore safety copy of the current `data/hostel.db`, replaces the DB cleanly, and runs `prisma migrate deploy`.
