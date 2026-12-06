# API & Database Operations — HostelOS (Local REST API)

All endpoints live under `/api` and authenticate via HTTP-only `hostelos_sid` cookie:

- **Auth**: `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/profile`, `POST /api/auth/change-password`, `GET/POST /api/auth/users`, `POST /api/auth/users/:id/reset-password`
- **Property**: `GET/POST /api/hostels`, `GET/POST /api/buildings`, `GET/POST /api/floors`, `GET/POST /api/rooms`, `POST /api/beds`, `PATCH /api/beds/:id/status`
- **Residents & Admissions**: `GET/POST /api/residents`, `POST /api/residents/:id/verify`, `GET /api/residents/:id/documents`, `GET /api/residents/:id/history`, `GET/POST /api/applications`, `PATCH /api/applications/:id/status`, `POST /api/applications/:id/approve`, `GET /api/bookings`, `POST /api/bookings/:id/cancel`
- **Allocations**: `POST /api/allocations/allocate`, `POST /api/allocations/transfer`, `POST /api/allocations/checkout`, `GET /api/allocations`
- **Finance**: `GET/POST /api/finance/fee-structures`, `GET/POST /api/finance/invoices`, `GET/POST /api/finance/payments`, `GET/POST /api/finance/refunds`, `GET/POST /api/finance/expenses`
- **Operations & Portal**: `GET /api/dashboard`, `GET/POST /api/complaints`, `PATCH /api/complaints/:id/workflow`, `GET/POST /api/complaints/:id/comments`, `GET/POST /api/maintenance`, `PATCH /api/maintenance/:id/status`, `GET/POST /api/staff`, `GET/POST /api/staff-attendance`, `GET/POST /api/announcements`, `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all`, `GET/PATCH /api/portal/me`
- **Files & System**: `POST /api/files/upload/resident-avatar/:residentId`, `POST /api/files/upload/resident-document/:residentId`, `POST /api/files/upload/complaint-attachment`, `GET /api/files/:bucket/:filename`, `GET/POST /api/settings`, `GET/POST /api/system/backups`, `GET /api/system/integrity`
