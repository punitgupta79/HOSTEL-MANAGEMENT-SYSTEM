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
