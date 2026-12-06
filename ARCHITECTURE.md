# System Architecture — HostelOS (Local-First)

## Architectural Style
HostelOS is a self-contained **local-first full-stack web application** running on Node.js + Express.js + SQLite (via Prisma ORM). In production, the Express server (`dist-server/index.js`) serves both the `/api/*` REST backend and the compiled Vite SPA (`dist/`) on a single port (`4000`), enabling 100% offline localhost or local LAN operation.

## Directory Structure
```text
data/                  # Local SQLite database (data/hostel.db, never statically served)
uploads/
  residents/           # Resident WebP profile avatars
  documents/           # Restricted resident KYC/agreement documents
  receipts/            # Payment receipt files
  complaints/          # Complaint image attachments
backups/
  auto/                # Automatic periodic WAL-checkpointed SQLite snapshots
  manual/              # Operator-triggered backups & pre-restore safety copies
logs/                  # Application & structured error logs (logs/error.log)
prisma/
  schema.prisma        # 28 SQLite models
  migrations/          # Versioned SQL migrations + partial unique indexes & triggers
  seed.ts              # Initial hostel & bcrypt Super Admin seeder
scripts/
  start.sh             # Production startup script
  stop.sh              # Graceful SIGTERM stop script
  backup-db.sh         # Hot SQLite VACUUM INTO manual backup script
  restore-db.sh        # Verified SQLite restore script with pre-restore snapshot
server/
  app.ts               # Express app, Helmet, cookie-parser, session auth, API + SPA routes
  index.ts             # Server bootstrap, SQLite PRAGMAs, auto-backup scheduler
  config/              # Environment paths & PrismaClient singleton
  middleware/          # HTTP-only session auth, RBAC role guards, safe error handler
  routes/              # REST API routes (auth, hostels, residents, finance, operations, files)
  services/            # SQLite hot backup & PRAGMA integrity check engine
  utils/               # Structured file logger & DTO serializers
src/                   # React + TypeScript + Vite + TanStack Query + Plain CSS frontend
```
