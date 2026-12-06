# Database Schema — HostelOS (SQLite + Prisma ORM)

Database file location: `data/hostel.db` with `PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA synchronous = NORMAL;`.

## Migrations (`prisma/migrations/`)
1. `20261203103558_init/migration.sql`:
   - 28 normalized tables: `profiles`, `sessions`, `hostels`, `user_roles`, `buildings`, `floors`, `rooms`, `beds`, `residents`, `resident_documents`, `applications`, `bookings`, `room_allocations`, `fee_structures`, `invoices`, `invoice_items`, `payments`, `refunds`, `expenses`, `staff`, `staff_attendance`, `complaints`, `complaint_comments`, `maintenance_tasks`, `announcements`, `notifications`, `audit_logs`, `settings`.
2. `20261203103608_sqlite_constraints/migration.sql`:
   - Partial unique indexes: `ux_room_allocations_active_bed`, `ux_room_allocations_active_resident_primary`, `ux_bookings_confirmed_bed`.
   - Immutability triggers: `trg_payments_no_delete`, `trg_payments_no_core_update`, `trg_refunds_no_update`, `trg_refunds_no_delete`, `trg_audit_logs_no_update`, `trg_audit_logs_no_delete`.
