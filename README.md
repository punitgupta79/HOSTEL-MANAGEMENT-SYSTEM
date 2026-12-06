# HostelOS — Local-First Hostel Management System

**HostelOS** is a 100% local-first, offline-capable Hostel Management System built with React, TypeScript, Vite, Express.js, Prisma ORM, and SQLite (`data/hostel.db`). No cloud database or external internet connection is required after installation.

## Local Installation & Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure local environment**:
   ```bash
   cp .env.example .env
   ```
3. **Run SQLite migrations and seed the initial Super Admin**:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
   - Default initial Super Admin (seeded locally): `admin@hostelos.local` / `Admin@12345` (change immediately after first login via **My Profile → Change Password**).
4. **Development mode** (Express API on `:4000` + Vite on `:5173`):
   ```bash
   npm run dev
   ```
5. **Production build & local server**:
   ```bash
   npm run build
   ./scripts/start.sh
   ```
   Open `http://localhost:4000` (or your LAN server IP on port `4000`).
6. **Stop local server**:
   ```bash
   ./scripts/stop.sh
   ```
7. **Manual database backup & restore**:
   ```bash
   npm run db:backup
   npm run db:restore -- backups/manual/hostel-manual-<timestamp>.db
   ```
8. **Run typecheck & automated tests**:
   ```bash
   npm run typecheck
   npm run test:run
   ```

## Documentation Index
- [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md)
- [ARCHITECTURE.md](./ARCHITECTURE.md)
- [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md)
- [BUSINESS_RULES.md](./BUSINESS_RULES.md)
- [SECURITY.md](./SECURITY.md)
- [API_AND_DATABASE_OPERATIONS.md](./API_AND_DATABASE_OPERATIONS.md)
- [DEPLOYMENT.md](./DEPLOYMENT.md)
- [CHANGELOG.md](./CHANGELOG.md)
