-- SQLite Partial Unique Indexes & Financial/Audit Immutability Triggers

-- Rule 1: A bed cannot have overlapping active allocations
CREATE UNIQUE INDEX IF NOT EXISTS ux_room_allocations_active_bed
  ON room_allocations(bed_id)
  WHERE status = 'active';

-- Rule 2: A resident cannot have multiple active primary bed allocations
CREATE UNIQUE INDEX IF NOT EXISTS ux_room_allocations_active_resident_primary
  ON room_allocations(resident_id)
  WHERE status = 'active' AND is_primary = 1;

-- Prevent duplicate confirmed booking on the same bed
CREATE UNIQUE INDEX IF NOT EXISTS ux_bookings_confirmed_bed
  ON bookings(bed_id)
  WHERE status = 'confirmed';

-- Rule 6 & 7: Preserve immutable financial payment & refund history
CREATE TRIGGER IF NOT EXISTS trg_payments_no_delete
BEFORE DELETE ON payments
BEGIN
  SELECT RAISE(ABORT, 'Payment records cannot be deleted; issue a refund instead');
END;

CREATE TRIGGER IF NOT EXISTS trg_payments_no_core_update
BEFORE UPDATE ON payments
WHEN OLD.amount <> NEW.amount
  OR OLD.resident_id <> NEW.resident_id
  OR COALESCE(OLD.invoice_id, '') <> COALESCE(NEW.invoice_id, '')
  OR OLD.payment_number <> NEW.payment_number
BEGIN
  SELECT RAISE(ABORT, 'Core payment fields are immutable');
END;

CREATE TRIGGER IF NOT EXISTS trg_refunds_no_update
BEFORE UPDATE ON refunds
BEGIN
  SELECT RAISE(ABORT, 'Refund records are immutable');
END;

CREATE TRIGGER IF NOT EXISTS trg_refunds_no_delete
BEFORE DELETE ON refunds
BEGIN
  SELECT RAISE(ABORT, 'Refund records cannot be deleted');
END;

CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_update
BEFORE UPDATE ON audit_logs
BEGIN
  SELECT RAISE(ABORT, 'Audit logs are immutable');
END;

CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_delete
BEFORE DELETE ON audit_logs
BEGIN
  SELECT RAISE(ABORT, 'Audit logs cannot be deleted');
END;
