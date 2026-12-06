# Project Overview — HostelOS

## Purpose
HostelOS unifies hostel property inventory, resident onboarding, bed allocations, financial billing & immutable payment ledgers, complaint resolution, maintenance tracking, staff attendance, notifications, and reporting into a single role-based SaaS platform.

## Supported Roles
1. **Super Admin** (`super_admin`): Multi-hostel governance, hostel creation, full system & security access.
2. **Hostel Admin** (`hostel_admin`): Full operational, admission approval, financial, and staff authority within assigned hostels.
3. **Warden** (`warden`): Rooms, beds, resident check-in/transfer/checkout, complaints, maintenance, and staff attendance.
4. **Accountant** (`accountant`): Fee structures, invoice generation, payment recording, refunds, expenses, and financial reports.
5. **Receptionist** (`receptionist`): Resident onboarding, applications, bookings, allocations, and front-desk notices.
6. **Maintenance Staff** (`maintenance_staff`): Assigned complaints and facility maintenance tasks.
7. **Resident** (`resident`): Isolated self-service portal (`/portal`) for stay details, invoices, payment receipts, complaints, notices, and room-change/checkout requests.

## Core Modules
- **Operational Dashboard**: Real-time KPIs, Recharts revenue/expense and bed occupancy charts, recent transactions, upcoming checkouts, and date filters.
- **Property Hierarchy**: Hostel → Building → Floor → Room → Bed with derived occupancy and maintenance holds.
- **Admissions & Bookings**: Submitted → Verification → Approved → Booking Confirmed → Check-in, plus waitlist and cancellation.
- **Residents**: Full KYC profiles, private WebP/PDF document storage via signed URLs, check-in, transfer, checkout, and activity history.
- **Finance & Billing**: Multi-line invoices, batch monthly rent, partial payments, idempotency protection, immutable payments/refunds, expenses, and printable receipts.
- **Operations**: Complaint workflow, maintenance tasks, staff roster & attendance, announcements, and Realtime notifications.
- **Reports**: 11 live reports with RFC-4180 CSV and `.xlsx` Excel export.
