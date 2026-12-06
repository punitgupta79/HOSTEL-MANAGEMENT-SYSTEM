-- ============================================================================
-- HostelOS — Complete Supabase / PostgreSQL Schema (Idempotent SQL Editor Script)
-- Run this entire script in: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- ============================================================================

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE IF NOT EXISTS "profiles" (
    "id" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "recovery_code_hash" TEXT,
    "phone" TEXT,
    "avatar_url" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "failed_login_attempts" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMP(3),
    "last_login_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "sessions" (
    "id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "user_agent" TEXT,
    "ip_address" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "hostels" (
    "id" TEXT NOT NULL,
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
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hostels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "user_roles" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "hostel_id" TEXT,
    "role" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "buildings" (
    "id" TEXT NOT NULL,
    "hostel_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "gender_policy" TEXT NOT NULL DEFAULT 'co_ed',
    "floors_count" INTEGER NOT NULL DEFAULT 1,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "buildings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "floors" (
    "id" TEXT NOT NULL,
    "hostel_id" TEXT NOT NULL,
    "building_id" TEXT NOT NULL,
    "floor_number" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "floors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "rooms" (
    "id" TEXT NOT NULL,
    "hostel_id" TEXT NOT NULL,
    "building_id" TEXT NOT NULL,
    "floor_id" TEXT NOT NULL,
    "room_number" TEXT NOT NULL,
    "room_type" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL,
    "monthly_rent" DOUBLE PRECISION NOT NULL,
    "security_deposit" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "facilities_json" TEXT NOT NULL DEFAULT '[]',
    "operational_status" TEXT NOT NULL DEFAULT 'operational',
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rooms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "beds" (
    "id" TEXT NOT NULL,
    "hostel_id" TEXT NOT NULL,
    "room_id" TEXT NOT NULL,
    "bed_code" TEXT NOT NULL,
    "monthly_rent_override" DOUBLE PRECISION,
    "operational_status" TEXT NOT NULL DEFAULT 'operational',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "beds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "residents" (
    "id" TEXT NOT NULL,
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
    "monthly_rent" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "security_deposit" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "agreement_start" TEXT,
    "agreement_end" TEXT,
    "agreement_notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "verified_by" TEXT,
    "verified_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "residents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "resident_documents" (
    "id" TEXT NOT NULL,
    "hostel_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "document_type" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "storage_path" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "file_size_bytes" INTEGER NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "uploaded_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "resident_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "applications" (
    "id" TEXT NOT NULL,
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
    "monthly_rent_agreed" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "security_deposit_agreed" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "document_storage_path" TEXT,
    "status" TEXT NOT NULL DEFAULT 'submitted',
    "rejection_reason" TEXT,
    "reviewed_by" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "bookings" (
    "id" TEXT NOT NULL,
    "hostel_id" TEXT NOT NULL,
    "application_id" TEXT,
    "resident_id" TEXT,
    "bed_id" TEXT NOT NULL,
    "check_in_scheduled_date" TEXT NOT NULL,
    "check_out_expected_date" TEXT,
    "booking_amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "notes" TEXT,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "room_allocations" (
    "id" TEXT NOT NULL,
    "hostel_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "room_id" TEXT NOT NULL,
    "bed_id" TEXT NOT NULL,
    "start_date" TEXT NOT NULL,
    "end_date" TEXT,
    "expected_checkout_date" TEXT,
    "monthly_rent" DOUBLE PRECISION NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT true,
    "status" TEXT NOT NULL DEFAULT 'active',
    "transfer_reason" TEXT,
    "allocated_by" TEXT,
    "checked_out_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "room_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "fee_structures" (
    "id" TEXT NOT NULL,
    "hostel_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "room_type" TEXT NOT NULL,
    "monthly_rent" DOUBLE PRECISION NOT NULL,
    "security_deposit" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "admission_fee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "electricity_charge" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "water_charge" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "mess_charge" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "late_fee_per_day" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fee_structures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "invoices" (
    "id" TEXT NOT NULL,
    "hostel_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "allocation_id" TEXT,
    "invoice_number" TEXT NOT NULL,
    "billing_period_start" TEXT NOT NULL,
    "billing_period_end" TEXT NOT NULL,
    "due_date" TEXT NOT NULL,
    "subtotal" DOUBLE PRECISION NOT NULL,
    "discount_amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "late_fee_amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "total_amount" DOUBLE PRECISION NOT NULL,
    "paid_amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "refunded_amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "balance_due" DOUBLE PRECISION NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'issued',
    "notes" TEXT,
    "issued_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "invoice_items" (
    "id" TEXT NOT NULL,
    "invoice_id" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "unit_price" DOUBLE PRECISION NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "invoice_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "payments" (
    "id" TEXT NOT NULL,
    "hostel_id" TEXT NOT NULL,
    "invoice_id" TEXT,
    "resident_id" TEXT NOT NULL,
    "payment_number" TEXT NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "payment_method" TEXT NOT NULL,
    "gateway_reference" TEXT,
    "transaction_reference" TEXT,
    "receipt_file_path" TEXT,
    "status" TEXT NOT NULL DEFAULT 'verified',
    "paid_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recorded_by" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "refunds" (
    "id" TEXT NOT NULL,
    "hostel_id" TEXT NOT NULL,
    "payment_id" TEXT NOT NULL,
    "invoice_id" TEXT,
    "resident_id" TEXT NOT NULL,
    "refund_number" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "reason" TEXT NOT NULL,
    "refund_method" TEXT NOT NULL,
    "reference_number" TEXT,
    "processed_by" TEXT,
    "processed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refunds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "expenses" (
    "id" TEXT NOT NULL,
    "hostel_id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "vendor_name" TEXT,
    "amount" DOUBLE PRECISION NOT NULL,
    "expense_date" TEXT NOT NULL,
    "payment_method" TEXT NOT NULL DEFAULT 'bank_transfer',
    "receipt_reference" TEXT,
    "recorded_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "expenses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "staff" (
    "id" TEXT NOT NULL,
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
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "staff_attendance" (
    "id" TEXT NOT NULL,
    "hostel_id" TEXT NOT NULL,
    "staff_id" TEXT NOT NULL,
    "attendance_date" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "check_in_time" TEXT,
    "check_out_time" TEXT,
    "notes" TEXT,
    "recorded_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_attendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "complaints" (
    "id" TEXT NOT NULL,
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
    "resolved_at" TIMESTAMP(3),
    "closed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "complaints_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "complaint_comments" (
    "id" TEXT NOT NULL,
    "complaint_id" TEXT NOT NULL,
    "author_id" TEXT NOT NULL,
    "author_name" TEXT NOT NULL,
    "author_role" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "is_internal" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "complaint_comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "maintenance_tasks" (
    "id" TEXT NOT NULL,
    "hostel_id" TEXT NOT NULL,
    "room_id" TEXT,
    "complaint_id" TEXT,
    "assigned_staff_id" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "priority" TEXT NOT NULL DEFAULT 'medium',
    "status" TEXT NOT NULL DEFAULT 'open',
    "scheduled_date" TEXT,
    "completed_at" TIMESTAMP(3),
    "cost_estimate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "actual_cost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "maintenance_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "announcements" (
    "id" TEXT NOT NULL,
    "hostel_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "audience" TEXT NOT NULL DEFAULT 'all',
    "priority" TEXT NOT NULL DEFAULT 'normal',
    "published_by" TEXT,
    "expires_at" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "announcements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "notifications" (
    "id" TEXT NOT NULL,
    "hostel_id" TEXT,
    "user_id" TEXT NOT NULL,
    "channel" TEXT NOT NULL DEFAULT 'in_app',
    "category" TEXT NOT NULL DEFAULT 'general',
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "link_url" TEXT,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "audit_logs" (
    "id" TEXT NOT NULL,
    "hostel_id" TEXT,
    "actor_id" TEXT,
    "actor_role" TEXT,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT,
    "metadata_json" TEXT NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "settings" (
    "id" TEXT NOT NULL,
    "hostel_id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value_json" TEXT NOT NULL DEFAULT '{}',
    "updated_by" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "profiles_email_key" ON "profiles"("email");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "sessions_token_hash_key" ON "sessions"("token_hash");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "sessions_expires_at_idx" ON "sessions"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "hostels_code_key" ON "hostels"("code");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "user_roles_user_id_idx" ON "user_roles"("user_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "user_roles_hostel_id_idx" ON "user_roles"("hostel_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "user_roles_user_id_hostel_id_role_key" ON "user_roles"("user_id", "hostel_id", "role");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "buildings_hostel_id_idx" ON "buildings"("hostel_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "buildings_hostel_id_code_key" ON "buildings"("hostel_id", "code");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "floors_building_id_idx" ON "floors"("building_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "floors_building_id_floor_number_key" ON "floors"("building_id", "floor_number");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "rooms_hostel_id_idx" ON "rooms"("hostel_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "rooms_floor_id_idx" ON "rooms"("floor_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "rooms_building_id_room_number_key" ON "rooms"("building_id", "room_number");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "beds_hostel_id_idx" ON "beds"("hostel_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "beds_room_id_idx" ON "beds"("room_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "beds_room_id_bed_code_key" ON "beds"("room_id", "bed_code");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "residents_profile_id_key" ON "residents"("profile_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "residents_resident_code_key" ON "residents"("resident_code");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "residents_hostel_id_status_idx" ON "residents"("hostel_id", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "residents_email_idx" ON "residents"("email");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "resident_documents_resident_id_idx" ON "resident_documents"("resident_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "applications_application_number_key" ON "applications"("application_number");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "applications_hostel_id_status_idx" ON "applications"("hostel_id", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "bookings_hostel_id_status_idx" ON "bookings"("hostel_id", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "bookings_bed_id_status_idx" ON "bookings"("bed_id", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "room_allocations_hostel_id_status_idx" ON "room_allocations"("hostel_id", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "room_allocations_resident_id_status_idx" ON "room_allocations"("resident_id", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "room_allocations_room_id_status_idx" ON "room_allocations"("room_id", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "fee_structures_hostel_id_idx" ON "fee_structures"("hostel_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "invoices_invoice_number_key" ON "invoices"("invoice_number");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "invoices_hostel_id_status_idx" ON "invoices"("hostel_id", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "invoices_resident_id_status_idx" ON "invoices"("resident_id", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "invoices_due_date_idx" ON "invoices"("due_date");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "invoice_items_invoice_id_idx" ON "invoice_items"("invoice_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "payments_payment_number_key" ON "payments"("payment_number");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "payments_idempotency_key_key" ON "payments"("idempotency_key");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "payments_hostel_id_paid_at_idx" ON "payments"("hostel_id", "paid_at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "payments_resident_id_idx" ON "payments"("resident_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "payments_invoice_id_idx" ON "payments"("invoice_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "refunds_refund_number_key" ON "refunds"("refund_number");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "refunds_hostel_id_processed_at_idx" ON "refunds"("hostel_id", "processed_at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "refunds_payment_id_idx" ON "refunds"("payment_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "expenses_hostel_id_expense_date_idx" ON "expenses"("hostel_id", "expense_date");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "staff_profile_id_key" ON "staff"("profile_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "staff_hostel_id_is_active_idx" ON "staff"("hostel_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "staff_hostel_id_staff_code_key" ON "staff"("hostel_id", "staff_code");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "staff_attendance_hostel_id_attendance_date_idx" ON "staff_attendance"("hostel_id", "attendance_date");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "staff_attendance_staff_id_attendance_date_key" ON "staff_attendance"("staff_id", "attendance_date");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "complaints_ticket_number_key" ON "complaints"("ticket_number");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "complaints_hostel_id_status_idx" ON "complaints"("hostel_id", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "complaints_resident_id_idx" ON "complaints"("resident_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "complaint_comments_complaint_id_created_at_idx" ON "complaint_comments"("complaint_id", "created_at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "maintenance_tasks_hostel_id_status_idx" ON "maintenance_tasks"("hostel_id", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "announcements_hostel_id_is_active_created_at_idx" ON "announcements"("hostel_id", "is_active", "created_at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "notifications_user_id_is_read_created_at_idx" ON "notifications"("user_id", "is_read", "created_at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "audit_logs_hostel_id_created_at_idx" ON "audit_logs"("hostel_id", "created_at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "settings_hostel_id_key_key" ON "settings"("hostel_id", "key");

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sessions_user_id_fkey') THEN
    ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_roles_user_id_fkey') THEN
    ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_roles_hostel_id_fkey') THEN
    ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'buildings_hostel_id_fkey') THEN
    ALTER TABLE "buildings" ADD CONSTRAINT "buildings_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'floors_hostel_id_fkey') THEN
    ALTER TABLE "floors" ADD CONSTRAINT "floors_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'floors_building_id_fkey') THEN
    ALTER TABLE "floors" ADD CONSTRAINT "floors_building_id_fkey" FOREIGN KEY ("building_id") REFERENCES "buildings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rooms_hostel_id_fkey') THEN
    ALTER TABLE "rooms" ADD CONSTRAINT "rooms_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rooms_building_id_fkey') THEN
    ALTER TABLE "rooms" ADD CONSTRAINT "rooms_building_id_fkey" FOREIGN KEY ("building_id") REFERENCES "buildings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rooms_floor_id_fkey') THEN
    ALTER TABLE "rooms" ADD CONSTRAINT "rooms_floor_id_fkey" FOREIGN KEY ("floor_id") REFERENCES "floors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'beds_hostel_id_fkey') THEN
    ALTER TABLE "beds" ADD CONSTRAINT "beds_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'beds_room_id_fkey') THEN
    ALTER TABLE "beds" ADD CONSTRAINT "beds_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'residents_hostel_id_fkey') THEN
    ALTER TABLE "residents" ADD CONSTRAINT "residents_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'residents_profile_id_fkey') THEN
    ALTER TABLE "residents" ADD CONSTRAINT "residents_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'resident_documents_resident_id_fkey') THEN
    ALTER TABLE "resident_documents" ADD CONSTRAINT "resident_documents_resident_id_fkey" FOREIGN KEY ("resident_id") REFERENCES "residents"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'applications_hostel_id_fkey') THEN
    ALTER TABLE "applications" ADD CONSTRAINT "applications_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'applications_preferred_bed_id_fkey') THEN
    ALTER TABLE "applications" ADD CONSTRAINT "applications_preferred_bed_id_fkey" FOREIGN KEY ("preferred_bed_id") REFERENCES "beds"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bookings_hostel_id_fkey') THEN
    ALTER TABLE "bookings" ADD CONSTRAINT "bookings_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bookings_application_id_fkey') THEN
    ALTER TABLE "bookings" ADD CONSTRAINT "bookings_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bookings_resident_id_fkey') THEN
    ALTER TABLE "bookings" ADD CONSTRAINT "bookings_resident_id_fkey" FOREIGN KEY ("resident_id") REFERENCES "residents"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bookings_bed_id_fkey') THEN
    ALTER TABLE "bookings" ADD CONSTRAINT "bookings_bed_id_fkey" FOREIGN KEY ("bed_id") REFERENCES "beds"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'room_allocations_hostel_id_fkey') THEN
    ALTER TABLE "room_allocations" ADD CONSTRAINT "room_allocations_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'room_allocations_resident_id_fkey') THEN
    ALTER TABLE "room_allocations" ADD CONSTRAINT "room_allocations_resident_id_fkey" FOREIGN KEY ("resident_id") REFERENCES "residents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'room_allocations_room_id_fkey') THEN
    ALTER TABLE "room_allocations" ADD CONSTRAINT "room_allocations_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'room_allocations_bed_id_fkey') THEN
    ALTER TABLE "room_allocations" ADD CONSTRAINT "room_allocations_bed_id_fkey" FOREIGN KEY ("bed_id") REFERENCES "beds"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fee_structures_hostel_id_fkey') THEN
    ALTER TABLE "fee_structures" ADD CONSTRAINT "fee_structures_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'invoices_hostel_id_fkey') THEN
    ALTER TABLE "invoices" ADD CONSTRAINT "invoices_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'invoices_resident_id_fkey') THEN
    ALTER TABLE "invoices" ADD CONSTRAINT "invoices_resident_id_fkey" FOREIGN KEY ("resident_id") REFERENCES "residents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'invoices_allocation_id_fkey') THEN
    ALTER TABLE "invoices" ADD CONSTRAINT "invoices_allocation_id_fkey" FOREIGN KEY ("allocation_id") REFERENCES "room_allocations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'invoice_items_invoice_id_fkey') THEN
    ALTER TABLE "invoice_items" ADD CONSTRAINT "invoice_items_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_hostel_id_fkey') THEN
    ALTER TABLE "payments" ADD CONSTRAINT "payments_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_invoice_id_fkey') THEN
    ALTER TABLE "payments" ADD CONSTRAINT "payments_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_resident_id_fkey') THEN
    ALTER TABLE "payments" ADD CONSTRAINT "payments_resident_id_fkey" FOREIGN KEY ("resident_id") REFERENCES "residents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'refunds_hostel_id_fkey') THEN
    ALTER TABLE "refunds" ADD CONSTRAINT "refunds_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'refunds_payment_id_fkey') THEN
    ALTER TABLE "refunds" ADD CONSTRAINT "refunds_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'refunds_invoice_id_fkey') THEN
    ALTER TABLE "refunds" ADD CONSTRAINT "refunds_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'refunds_resident_id_fkey') THEN
    ALTER TABLE "refunds" ADD CONSTRAINT "refunds_resident_id_fkey" FOREIGN KEY ("resident_id") REFERENCES "residents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'expenses_hostel_id_fkey') THEN
    ALTER TABLE "expenses" ADD CONSTRAINT "expenses_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'staff_hostel_id_fkey') THEN
    ALTER TABLE "staff" ADD CONSTRAINT "staff_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'staff_profile_id_fkey') THEN
    ALTER TABLE "staff" ADD CONSTRAINT "staff_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'staff_attendance_staff_id_fkey') THEN
    ALTER TABLE "staff_attendance" ADD CONSTRAINT "staff_attendance_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'complaints_hostel_id_fkey') THEN
    ALTER TABLE "complaints" ADD CONSTRAINT "complaints_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'complaints_resident_id_fkey') THEN
    ALTER TABLE "complaints" ADD CONSTRAINT "complaints_resident_id_fkey" FOREIGN KEY ("resident_id") REFERENCES "residents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'complaints_room_id_fkey') THEN
    ALTER TABLE "complaints" ADD CONSTRAINT "complaints_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'complaints_assigned_staff_id_fkey') THEN
    ALTER TABLE "complaints" ADD CONSTRAINT "complaints_assigned_staff_id_fkey" FOREIGN KEY ("assigned_staff_id") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'complaint_comments_complaint_id_fkey') THEN
    ALTER TABLE "complaint_comments" ADD CONSTRAINT "complaint_comments_complaint_id_fkey" FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'maintenance_tasks_hostel_id_fkey') THEN
    ALTER TABLE "maintenance_tasks" ADD CONSTRAINT "maintenance_tasks_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'maintenance_tasks_room_id_fkey') THEN
    ALTER TABLE "maintenance_tasks" ADD CONSTRAINT "maintenance_tasks_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'maintenance_tasks_complaint_id_fkey') THEN
    ALTER TABLE "maintenance_tasks" ADD CONSTRAINT "maintenance_tasks_complaint_id_fkey" FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'maintenance_tasks_assigned_staff_id_fkey') THEN
    ALTER TABLE "maintenance_tasks" ADD CONSTRAINT "maintenance_tasks_assigned_staff_id_fkey" FOREIGN KEY ("assigned_staff_id") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'announcements_hostel_id_fkey') THEN
    ALTER TABLE "announcements" ADD CONSTRAINT "announcements_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notifications_user_id_fkey') THEN
    ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'settings_hostel_id_fkey') THEN
    ALTER TABLE "settings" ADD CONSTRAINT "settings_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "hostels"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- PostgreSQL Partial Unique Indexes, Financial/Audit Immutability Triggers, and Supabase RLS Lockdown

-- Rule 1: A bed cannot have overlapping active allocations
CREATE UNIQUE INDEX IF NOT EXISTS "ux_room_allocations_active_bed"
  ON "room_allocations"("bed_id")
  WHERE "status" = 'active';

-- Rule 2: A resident cannot have multiple active primary bed allocations
CREATE UNIQUE INDEX IF NOT EXISTS "ux_room_allocations_active_resident_primary"
  ON "room_allocations"("resident_id")
  WHERE "status" = 'active' AND "is_primary" = true;

-- Prevent duplicate confirmed booking on the same bed
CREATE UNIQUE INDEX IF NOT EXISTS "ux_bookings_confirmed_bed"
  ON "bookings"("bed_id")
  WHERE "status" = 'confirmed';

-- Rule 6 & 7: Preserve immutable financial payment, refund, and audit log history
CREATE OR REPLACE FUNCTION "prevent_payment_delete"()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Payment records cannot be deleted; issue a refund instead';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_payments_no_delete" ON "payments";
CREATE TRIGGER "trg_payments_no_delete"
BEFORE DELETE ON "payments"
FOR EACH ROW EXECUTE FUNCTION "prevent_payment_delete"();

CREATE OR REPLACE FUNCTION "prevent_payment_core_update"()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD."amount" IS DISTINCT FROM NEW."amount"
     OR OLD."resident_id" IS DISTINCT FROM NEW."resident_id"
     OR COALESCE(OLD."invoice_id", '') IS DISTINCT FROM COALESCE(NEW."invoice_id", '')
     OR OLD."payment_number" IS DISTINCT FROM NEW."payment_number" THEN
    RAISE EXCEPTION 'Core payment fields are immutable';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_payments_no_core_update" ON "payments";
CREATE TRIGGER "trg_payments_no_core_update"
BEFORE UPDATE ON "payments"
FOR EACH ROW EXECUTE FUNCTION "prevent_payment_core_update"();

CREATE OR REPLACE FUNCTION "prevent_refund_mutation"()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Refund records cannot be deleted';
  END IF;
  RAISE EXCEPTION 'Refund records are immutable';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_refunds_no_update" ON "refunds";
CREATE TRIGGER "trg_refunds_no_update"
BEFORE UPDATE ON "refunds"
FOR EACH ROW EXECUTE FUNCTION "prevent_refund_mutation"();

DROP TRIGGER IF EXISTS "trg_refunds_no_delete" ON "refunds";
CREATE TRIGGER "trg_refunds_no_delete"
BEFORE DELETE ON "refunds"
FOR EACH ROW EXECUTE FUNCTION "prevent_refund_mutation"();

CREATE OR REPLACE FUNCTION "prevent_audit_log_mutation"()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Audit logs cannot be deleted';
  END IF;
  RAISE EXCEPTION 'Audit logs are immutable';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_audit_logs_no_update" ON "audit_logs";
CREATE TRIGGER "trg_audit_logs_no_update"
BEFORE UPDATE ON "audit_logs"
FOR EACH ROW EXECUTE FUNCTION "prevent_audit_log_mutation"();

DROP TRIGGER IF EXISTS "trg_audit_logs_no_delete" ON "audit_logs";
CREATE TRIGGER "trg_audit_logs_no_delete"
BEFORE DELETE ON "audit_logs"
FOR EACH ROW EXECUTE FUNCTION "prevent_audit_log_mutation"();

-- Supabase PostgREST Security: Enable RLS on all public tables without public anon policies
-- (Prisma connects via the server PostgreSQL role which bypasses RLS automatically)
ALTER TABLE "profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hostels" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user_roles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "buildings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "floors" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "rooms" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "beds" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "residents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "resident_documents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "applications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "bookings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "room_allocations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "fee_structures" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "invoices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "invoice_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "payments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "refunds" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "expenses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "staff" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "staff_attendance" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "complaints" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "complaint_comments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "maintenance_tasks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "announcements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notifications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "settings" ENABLE ROW LEVEL SECURITY;
