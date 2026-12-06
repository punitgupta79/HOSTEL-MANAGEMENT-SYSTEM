# Security Architecture — HostelOS (Local-First)

- **Password Hashing**: `bcrypt` (cost factor 12) for all local user accounts; plaintext passwords are never stored or logged.
- **HTTP-Only Cookie Sessions**: Opaque 32-byte random tokens hashed with HMAC-SHA256 (`SESSION_SECRET`) and stored in SQLite `sessions` table; delivered in `HttpOnly`, `SameSite=Lax` cookies (`hostelos_sid`).
- **Backend RBAC Enforcement**: Every `/api/*` endpoint uses `requireAuth` and `requireRoles(...)` middleware. Resident portal endpoints scope queries strictly to `req.auth.residentId`.
- **Static Isolation of Database & Uploads**: Express only serves compiled frontend assets (`dist/`). `data/hostel.db`, `backups/`, `logs/`, and `uploads/` are never statically exposed.
- **Path Traversal Prevention**: `server/routes/files.routes.ts` validates storage bucket names against an allowlist and verifies `path.resolve(bucketRoot, relPath).startsWith(bucketRoot + path.sep)`.
- **File Upload Validation**: `multer` enforces a 10 MB limit and strict MIME allowlist (`image/webp`, `image/png`, `image/jpeg`, `application/pdf`).
- **Safe Error Handling & Logging**: Full stack traces are written to `logs/error.log` (`server/utils/logger.ts`), while API responses return sanitized HTTP error messages.
