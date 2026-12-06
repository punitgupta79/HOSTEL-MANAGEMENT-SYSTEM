-- Add local authentication security & offline recovery fields without rebuilding table
ALTER TABLE "profiles" ADD COLUMN "recovery_code_hash" TEXT;
ALTER TABLE "profiles" ADD COLUMN "failed_login_attempts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "profiles" ADD COLUMN "locked_until" DATETIME;
ALTER TABLE "profiles" ADD COLUMN "last_login_at" DATETIME;
