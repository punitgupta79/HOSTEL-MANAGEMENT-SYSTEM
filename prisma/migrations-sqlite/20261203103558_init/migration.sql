-- CreateTable
CREATE TABLE "profiles" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "full_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "phone" TEXT,
    "avatar_url" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "token_hash" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "expires_at" DATETIME NOT NULL,
    "user_agent" TEXT,
    "ip_address" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "hostels" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "postal_code" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "total_capacity" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "user_roles" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "hostel_id" TEXT,
    "role" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "user_roles_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "buildings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hostel_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "gender_policy" TEXT NOT NULL DEFAULT 'co_ed',
    "floors_count" INTEGER NOT NULL DEFAULT 1,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "buildings_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "floors" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hostel_id" TEXT NOT NULL,
    "building_id" TEXT NOT NULL,
    "floor_number" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "floors_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "floors_building_id_fkey" FOREIGN KEY ("building_id") REFERENCES "buildings" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "rooms" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hostel_id" TEXT NOT NULL,
    "building_id" TEXT NOT NULL,
    "floor_id" TEXT NOT NULL,
    "room_number" TEXT NOT NULL,
    "room_type" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL,
    "monthly_rent" REAL NOT NULL,
    "security_deposit" REAL NOT NULL DEFAULT 0,
    "facilities_json" TEXT NOT NULL DEFAULT '[]',
    "operational_status" TEXT NOT NULL DEFAULT 'operational',
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "rooms_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "rooms_building_id_fkey" FOREIGN KEY ("building_id") REFERENCES "buildings" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "rooms_floor_id_fkey" FOREIGN KEY ("floor_id") REFERENCES "floors" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "beds" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hostel_id" TEXT NOT NULL,
    "room_id" TEXT NOT NULL,
    "bed_code" TEXT NOT NULL,
    "monthly_rent_override" REAL,
    "operational_status" TEXT NOT NULL DEFAULT 'operational',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "beds_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "beds_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "residents" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hostel_id" TEXT NOT NULL,
    "profile_id" TEXT,
    "resident_code" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "profile_image_path" TEXT,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "date_of_birth" TEXT,
    "address" TEXT,
    "guardian_name" TEXT,
    "guardian_contact" TEXT,
    "emergency_contact" TEXT,
    "identity_doc_type" TEXT,
    "identity_doc_number_masked" TEXT,
    "organization_or_college" TEXT,
    "joining_date" TEXT,
    "monthly_rent" REAL NOT NULL DEFAULT 0,
    "security_deposit" REAL NOT NULL DEFAULT 0,
    "agreement_start" TEXT,
    "agreement_end" TEXT,
    "agreement_notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "verified_by" TEXT,
    "verified_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "residents_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "residents_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "profiles" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "resident_documents" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hostel_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "document_type" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "storage_path" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "file_size_bytes" INTEGER NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "uploaded_by" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "resident_documents_resident_id_fkey" FOREIGN KEY ("resident_id") REFERENCES "residents" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "applications" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hostel_id" TEXT NOT NULL,
    "application_number" TEXT NOT NULL,
    "applicant_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "date_of_birth" TEXT,
    "address" TEXT,
    "guardian_name" TEXT,
    "guardian_contact" TEXT,
    "emergency_contact" TEXT,
    "organization_or_college" TEXT,
    "preferred_room_type" TEXT,
    "preferred_bed_id" TEXT,
    "expected_move_in_date" TEXT NOT NULL,
    "monthly_rent_agreed" REAL NOT NULL DEFAULT 0,
    "security_deposit_agreed" REAL NOT NULL DEFAULT 0,
    "document_storage_path" TEXT,
    "status" TEXT NOT NULL DEFAULT 'submitted',
    "rejection_reason" TEXT,
    "reviewed_by" TEXT,
    "reviewed_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "applications_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "applications_preferred_bed_id_fkey" FOREIGN KEY ("preferred_bed_id") REFERENCES "beds" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "bookings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hostel_id" TEXT NOT NULL,
    "application_id" TEXT,
    "resident_id" TEXT,
    "bed_id" TEXT NOT NULL,
    "check_in_scheduled_date" TEXT NOT NULL,
    "check_out_expected_date" TEXT,
    "booking_amount" REAL NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "notes" TEXT,
    "created_by" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "bookings_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "bookings_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "bookings_resident_id_fkey" FOREIGN KEY ("resident_id") REFERENCES "residents" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "bookings_bed_id_fkey" FOREIGN KEY ("bed_id") REFERENCES "beds" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "room_allocations" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hostel_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "room_id" TEXT NOT NULL,
    "bed_id" TEXT NOT NULL,
    "start_date" TEXT NOT NULL,
    "end_date" TEXT,
    "expected_checkout_date" TEXT,
    "monthly_rent" REAL NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT true,
    "status" TEXT NOT NULL DEFAULT 'active',
    "transfer_reason" TEXT,
    "allocated_by" TEXT,
    "checked_out_by" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "room_allocations_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "room_allocations_resident_id_fkey" FOREIGN KEY ("resident_id") REFERENCES "residents" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "room_allocations_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "room_allocations_bed_id_fkey" FOREIGN KEY ("bed_id") REFERENCES "beds" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "fee_structures" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hostel_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "room_type" TEXT NOT NULL,
    "monthly_rent" REAL NOT NULL,
    "security_deposit" REAL NOT NULL DEFAULT 0,
    "admission_fee" REAL NOT NULL DEFAULT 0,
    "electricity_charge" REAL NOT NULL DEFAULT 0,
    "water_charge" REAL NOT NULL DEFAULT 0,
    "mess_charge" REAL NOT NULL DEFAULT 0,
    "late_fee_per_day" REAL NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "fee_structures_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "invoices" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hostel_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "allocation_id" TEXT,
    "invoice_number" TEXT NOT NULL,
    "billing_period_start" TEXT NOT NULL,
    "billing_period_end" TEXT NOT NULL,
    "due_date" TEXT NOT NULL,
    "subtotal" REAL NOT NULL,
    "discount_amount" REAL NOT NULL DEFAULT 0,
    "late_fee_amount" REAL NOT NULL DEFAULT 0,
    "total_amount" REAL NOT NULL,
    "paid_amount" REAL NOT NULL DEFAULT 0,
    "refunded_amount" REAL NOT NULL DEFAULT 0,
    "balance_due" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'issued',
    "notes" TEXT,
    "issued_by" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "invoices_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "invoices_resident_id_fkey" FOREIGN KEY ("resident_id") REFERENCES "residents" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "invoices_allocation_id_fkey" FOREIGN KEY ("allocation_id") REFERENCES "room_allocations" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "invoice_items" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "invoice_id" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "quantity" REAL NOT NULL DEFAULT 1,
    "unit_price" REAL NOT NULL,
    "amount" REAL NOT NULL,
    CONSTRAINT "invoice_items_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "payments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hostel_id" TEXT NOT NULL,
    "invoice_id" TEXT,
    "resident_id" TEXT NOT NULL,
    "payment_number" TEXT NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "payment_method" TEXT NOT NULL,
    "gateway_reference" TEXT,
    "transaction_reference" TEXT,
    "receipt_file_path" TEXT,
    "status" TEXT NOT NULL DEFAULT 'verified',
    "paid_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recorded_by" TEXT,
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "payments_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "payments_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "payments_resident_id_fkey" FOREIGN KEY ("resident_id") REFERENCES "residents" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "refunds" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hostel_id" TEXT NOT NULL,
    "payment_id" TEXT NOT NULL,
    "invoice_id" TEXT,
    "resident_id" TEXT NOT NULL,
    "refund_number" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "reason" TEXT NOT NULL,
    "refund_method" TEXT NOT NULL,
    "reference_number" TEXT,
    "processed_by" TEXT,
    "processed_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "refunds_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "refunds_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "refunds_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "refunds_resident_id_fkey" FOREIGN KEY ("resident_id") REFERENCES "residents" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "expenses" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hostel_id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "vendor_name" TEXT,
    "amount" REAL NOT NULL,
    "expense_date" TEXT NOT NULL,
    "payment_method" TEXT NOT NULL DEFAULT 'bank_transfer',
    "receipt_reference" TEXT,
    "recorded_by" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "expenses_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "staff" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hostel_id" TEXT NOT NULL,
    "profile_id" TEXT,
    "staff_code" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "designation" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "shift_schedule" TEXT,
    "duty_area" TEXT,
    "joined_date" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "staff_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "staff_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "profiles" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "staff_attendance" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hostel_id" TEXT NOT NULL,
    "staff_id" TEXT NOT NULL,
    "attendance_date" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "check_in_time" TEXT,
    "check_out_time" TEXT,
    "notes" TEXT,
    "recorded_by" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "staff_attendance_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "staff" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "complaints" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hostel_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "room_id" TEXT,
    "ticket_number" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "priority" TEXT NOT NULL DEFAULT 'medium',
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "image_paths_json" TEXT NOT NULL DEFAULT '[]',
    "status" TEXT NOT NULL DEFAULT 'submitted',
    "assigned_staff_id" TEXT,
    "resolution_notes" TEXT,
    "resolved_at" DATETIME,
    "closed_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "complaints_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "complaints_resident_id_fkey" FOREIGN KEY ("resident_id") REFERENCES "residents" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "complaints_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "complaints_assigned_staff_id_fkey" FOREIGN KEY ("assigned_staff_id") REFERENCES "staff" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "complaint_comments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "complaint_id" TEXT NOT NULL,
    "author_id" TEXT NOT NULL,
    "author_name" TEXT NOT NULL,
    "author_role" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "is_internal" BOOLEAN NOT NULL DEFAULT false,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "complaint_comments_complaint_id_fkey" FOREIGN KEY ("complaint_id") REFERENCES "complaints" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "maintenance_tasks" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hostel_id" TEXT NOT NULL,
    "room_id" TEXT,
    "complaint_id" TEXT,
    "assigned_staff_id" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "priority" TEXT NOT NULL DEFAULT 'medium',
    "status" TEXT NOT NULL DEFAULT 'open',
    "scheduled_date" TEXT,
    "completed_at" DATETIME,
    "cost_estimate" REAL NOT NULL DEFAULT 0,
    "actual_cost" REAL NOT NULL DEFAULT 0,
    "created_by" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "maintenance_tasks_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "maintenance_tasks_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "maintenance_tasks_complaint_id_fkey" FOREIGN KEY ("complaint_id") REFERENCES "complaints" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "maintenance_tasks_assigned_staff_id_fkey" FOREIGN KEY ("assigned_staff_id") REFERENCES "staff" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "announcements" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hostel_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "audience" TEXT NOT NULL DEFAULT 'all',
    "priority" TEXT NOT NULL DEFAULT 'normal',
    "published_by" TEXT,
    "expires_at" DATETIME,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "announcements_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hostel_id" TEXT,
    "user_id" TEXT NOT NULL,
    "channel" TEXT NOT NULL DEFAULT 'in_app',
    "category" TEXT NOT NULL DEFAULT 'general',
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "link_url" TEXT,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hostel_id" TEXT,
    "actor_id" TEXT,
    "actor_role" TEXT,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT,
    "metadata_json" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "settings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hostel_id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value_json" TEXT NOT NULL DEFAULT '{}',
    "updated_by" TEXT,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "settings_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "profiles_email_key" ON "profiles"("email");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_hash_key" ON "sessions"("token_hash");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE INDEX "sessions_expires_at_idx" ON "sessions"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "hostels_code_key" ON "hostels"("code");

-- CreateIndex
CREATE INDEX "user_roles_user_id_idx" ON "user_roles"("user_id");

-- CreateIndex
CREATE INDEX "user_roles_hostel_id_idx" ON "user_roles"("hostel_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_roles_user_id_hostel_id_role_key" ON "user_roles"("user_id", "hostel_id", "role");

-- CreateIndex
CREATE INDEX "buildings_hostel_id_idx" ON "buildings"("hostel_id");

-- CreateIndex
CREATE UNIQUE INDEX "buildings_hostel_id_code_key" ON "buildings"("hostel_id", "code");

-- CreateIndex
CREATE INDEX "floors_building_id_idx" ON "floors"("building_id");

-- CreateIndex
CREATE UNIQUE INDEX "floors_building_id_floor_number_key" ON "floors"("building_id", "floor_number");

-- CreateIndex
CREATE INDEX "rooms_hostel_id_idx" ON "rooms"("hostel_id");

-- CreateIndex
CREATE INDEX "rooms_floor_id_idx" ON "rooms"("floor_id");

-- CreateIndex
CREATE UNIQUE INDEX "rooms_building_id_room_number_key" ON "rooms"("building_id", "room_number");

-- CreateIndex
CREATE INDEX "beds_hostel_id_idx" ON "beds"("hostel_id");

-- CreateIndex
CREATE INDEX "beds_room_id_idx" ON "beds"("room_id");

-- CreateIndex
CREATE UNIQUE INDEX "beds_room_id_bed_code_key" ON "beds"("room_id", "bed_code");

-- CreateIndex
CREATE UNIQUE INDEX "residents_profile_id_key" ON "residents"("profile_id");

-- CreateIndex
CREATE UNIQUE INDEX "residents_resident_code_key" ON "residents"("resident_code");

-- CreateIndex
CREATE INDEX "residents_hostel_id_status_idx" ON "residents"("hostel_id", "status");

-- CreateIndex
CREATE INDEX "residents_email_idx" ON "residents"("email");

-- CreateIndex
CREATE INDEX "resident_documents_resident_id_idx" ON "resident_documents"("resident_id");

-- CreateIndex
CREATE UNIQUE INDEX "applications_application_number_key" ON "applications"("application_number");

-- CreateIndex
CREATE INDEX "applications_hostel_id_status_idx" ON "applications"("hostel_id", "status");

-- CreateIndex
CREATE INDEX "bookings_hostel_id_status_idx" ON "bookings"("hostel_id", "status");

-- CreateIndex
CREATE INDEX "bookings_bed_id_status_idx" ON "bookings"("bed_id", "status");

-- CreateIndex
CREATE INDEX "room_allocations_hostel_id_status_idx" ON "room_allocations"("hostel_id", "status");

-- CreateIndex
CREATE INDEX "room_allocations_resident_id_status_idx" ON "room_allocations"("resident_id", "status");

-- CreateIndex
CREATE INDEX "room_allocations_room_id_status_idx" ON "room_allocations"("room_id", "status");

-- CreateIndex
CREATE INDEX "fee_structures_hostel_id_idx" ON "fee_structures"("hostel_id");

-- CreateIndex
CREATE UNIQUE INDEX "invoices_invoice_number_key" ON "invoices"("invoice_number");

-- CreateIndex
CREATE INDEX "invoices_hostel_id_status_idx" ON "invoices"("hostel_id", "status");

-- CreateIndex
CREATE INDEX "invoices_resident_id_status_idx" ON "invoices"("resident_id", "status");

-- CreateIndex
CREATE INDEX "invoices_due_date_idx" ON "invoices"("due_date");

-- CreateIndex
CREATE INDEX "invoice_items_invoice_id_idx" ON "invoice_items"("invoice_id");

-- CreateIndex
CREATE UNIQUE INDEX "payments_payment_number_key" ON "payments"("payment_number");

-- CreateIndex
CREATE UNIQUE INDEX "payments_idempotency_key_key" ON "payments"("idempotency_key");

-- CreateIndex
CREATE INDEX "payments_hostel_id_paid_at_idx" ON "payments"("hostel_id", "paid_at");

-- CreateIndex
CREATE INDEX "payments_resident_id_idx" ON "payments"("resident_id");

-- CreateIndex
CREATE INDEX "payments_invoice_id_idx" ON "payments"("invoice_id");

-- CreateIndex
CREATE UNIQUE INDEX "refunds_refund_number_key" ON "refunds"("refund_number");

-- CreateIndex
CREATE INDEX "refunds_hostel_id_processed_at_idx" ON "refunds"("hostel_id", "processed_at");

-- CreateIndex
CREATE INDEX "refunds_payment_id_idx" ON "refunds"("payment_id");

-- CreateIndex
CREATE INDEX "expenses_hostel_id_expense_date_idx" ON "expenses"("hostel_id", "expense_date");

-- CreateIndex
CREATE UNIQUE INDEX "staff_profile_id_key" ON "staff"("profile_id");

-- CreateIndex
CREATE INDEX "staff_hostel_id_is_active_idx" ON "staff"("hostel_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "staff_hostel_id_staff_code_key" ON "staff"("hostel_id", "staff_code");

-- CreateIndex
CREATE INDEX "staff_attendance_hostel_id_attendance_date_idx" ON "staff_attendance"("hostel_id", "attendance_date");

-- CreateIndex
CREATE UNIQUE INDEX "staff_attendance_staff_id_attendance_date_key" ON "staff_attendance"("staff_id", "attendance_date");

-- CreateIndex
CREATE UNIQUE INDEX "complaints_ticket_number_key" ON "complaints"("ticket_number");

-- CreateIndex
CREATE INDEX "complaints_hostel_id_status_idx" ON "complaints"("hostel_id", "status");

-- CreateIndex
CREATE INDEX "complaints_resident_id_idx" ON "complaints"("resident_id");

-- CreateIndex
CREATE INDEX "complaint_comments_complaint_id_created_at_idx" ON "complaint_comments"("complaint_id", "created_at");

-- CreateIndex
CREATE INDEX "maintenance_tasks_hostel_id_status_idx" ON "maintenance_tasks"("hostel_id", "status");

-- CreateIndex
CREATE INDEX "announcements_hostel_id_is_active_created_at_idx" ON "announcements"("hostel_id", "is_active", "created_at");

-- CreateIndex
CREATE INDEX "notifications_user_id_is_read_created_at_idx" ON "notifications"("user_id", "is_read", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_hostel_id_created_at_idx" ON "audit_logs"("hostel_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE UNIQUE INDEX "settings_hostel_id_key_key" ON "settings"("hostel_id", "key");
