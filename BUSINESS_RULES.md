# Business Rules — HostelOS (Local-First)

1. **No Overlapping Active Bed Allocations**: Enforced inside `prisma.$transaction` in `POST /api/allocations/allocate` & `transfer`, plus SQLite partial unique index `ux_room_allocations_active_bed`.
2. **Single Primary Active Allocation per Resident**: Enforced via `prisma.$transaction` and SQLite partial unique index `ux_room_allocations_active_resident_primary`.
3. **Room Capacity Enforcement**: Enforced transactionally on bed creation (`POST /api/beds`), room capacity updates (`POST /api/rooms`), and bed allocation/transfer.
4. **Checkout Deactivation**: `POST /api/allocations/checkout` atomically marks active allocations `checked_out`, updates `residents.status` to `checked_out`, and cancels open bookings.
5. **Invoice Balance Integrity**: `balance_due = max(0, total_amount - (paid_amount - refunded_amount))` verified inside transactions and checked by `GET /api/system/integrity`.
6. **Immutable Payment History**: Enforced by SQLite triggers `trg_payments_no_delete` and `trg_payments_no_core_update`.
7. **Immutable Refunds & Audit Trail**: Enforced by SQLite triggers `trg_refunds_no_*` and `trg_audit_logs_no_*`.
8. **Authorized Admission Approvals**: `POST /api/applications/:id/approve` strictly requires `super_admin` or `hostel_admin`.
9. **Authorized Financial Operations**: Invoice generation, payment recording, and refund processing strictly require `super_admin`, `hostel_admin`, or `accountant`.
10. **Idempotent Payment Recording**: Unique `payments.idempotency_key` prevents duplicate charges on retries.
