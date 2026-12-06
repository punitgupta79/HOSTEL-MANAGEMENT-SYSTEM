# Changelog — HostelOS

## [2.0.0 — Local-First Edition] — 2026-12-03
### Changed
- Migrated completely from Supabase cloud infrastructure to a 100% local-first **Node.js + Express.js + Prisma ORM + SQLite (`data/hostel.db`)** backend.
- Replaced Supabase Auth with local **bcrypt** password hashing and **HTTP-only SQLite-persisted cookie sessions**, plus admin-assisted local user provisioning and password resets.
- Replaced Supabase Storage with local filesystem storage (`uploads/residents/`, `uploads/documents/`, `uploads/receipts/`, `uploads/complaints/`) protected by strict path-traversal guards and RBAC download routes.
- Removed external Google Fonts CDN dependency from `index.html` for full offline operation.
### Added
- Automated periodic SQLite `VACUUM INTO` backups (`backups/auto/`) and manual backup/restore scripts (`scripts/backup-db.sh`, `scripts/restore-db.sh`, `scripts/start.sh`, `scripts/stop.sh`).
- Database integrity endpoint (`GET /api/system/integrity`) checking `PRAGMA integrity_check`, `PRAGMA foreign_key_check`, and invoice balance reconciliation.
- Structured error logging to `logs/error.log`.
- Live Express + SQLite `supertest` integration test suite (`tests/phase6-local-api-integration.test.ts`).
