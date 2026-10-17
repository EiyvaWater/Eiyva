-- CreateEnum
CREATE TYPE "StaffRole" AS ENUM ('ADMIN', 'MANAGER', 'COURIER');

-- AlterEnum
ALTER TYPE "OrderStatus" ADD VALUE 'FAILED';

-- AlterTable
ALTER TABLE "bottle_movements" ADD COLUMN     "staffId" UUID;

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "courierId" UUID,
ADD COLUMN     "deliveredAt" TIMESTAMPTZ(3),
ADD COLUMN     "staffNote" VARCHAR(500) NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "staff" (
    "id" UUID NOT NULL,
    "email" VARCHAR(120) NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "phone" VARCHAR(9) NOT NULL DEFAULT '',
    "role" "StaffRole" NOT NULL,
    "passwordHash" VARCHAR(200) NOT NULL,
    "totpSecretEnc" VARCHAR(200),
    "totpEnabled" BOOLEAN NOT NULL DEFAULT false,
    "lastTotpStep" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "failedLogins" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMPTZ(3),
    "lastLoginAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_sessions" (
    "id" VARCHAR(64) NOT NULL,
    "staffId" UUID NOT NULL,
    "mfaPassed" BOOLEAN NOT NULL DEFAULT false,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip" VARCHAR(64) NOT NULL DEFAULT '',
    "userAgent" VARCHAR(300) NOT NULL DEFAULT '',

    CONSTRAINT "staff_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" SERIAL NOT NULL,
    "staffId" UUID,
    "action" VARCHAR(60) NOT NULL,
    "entity" VARCHAR(40) NOT NULL,
    "entityId" VARCHAR(64) NOT NULL DEFAULT '',
    "data" JSONB NOT NULL DEFAULT '{}',
    "ip" VARCHAR(64) NOT NULL DEFAULT '',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "staff_email_key" ON "staff"("email");

-- CreateIndex
CREATE INDEX "staff_sessions_staffId_idx" ON "staff_sessions"("staffId");

-- CreateIndex
CREATE INDEX "staff_sessions_expiresAt_idx" ON "staff_sessions"("expiresAt");

-- CreateIndex
CREATE INDEX "audit_logs_createdAt_idx" ON "audit_logs"("createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_entity_entityId_idx" ON "audit_logs"("entity", "entityId");

-- CreateIndex
CREATE INDEX "audit_logs_staffId_createdAt_idx" ON "audit_logs"("staffId", "createdAt");

-- CreateIndex
CREATE INDEX "orders_courierId_deliveryDate_idx" ON "orders"("courierId", "deliveryDate");

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_courierId_fkey" FOREIGN KEY ("courierId") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bottle_movements" ADD CONSTRAINT "bottle_movements_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_sessions" ADD CONSTRAINT "staff_sessions_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ─────────────────────────────────────────────────────────────
-- Обмеження й захист (доповнення вручну)
-- ─────────────────────────────────────────────────────────────

ALTER TABLE "staff"
  ADD CONSTRAINT "staff_email_format" CHECK ("email" = lower("email") AND "email" ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  ADD CONSTRAINT "staff_phone_format" CHECK ("phone" = '' OR "phone" ~ '^[1-9][0-9]{8}$'),
  ADD CONSTRAINT "staff_name_not_blank" CHECK (length(btrim("name")) >= 2),
  ADD CONSTRAINT "staff_failed_logins" CHECK ("failedLogins" >= 0),
  ADD CONSTRAINT "staff_totp_requires_secret" CHECK (NOT "totpEnabled" OR "totpSecretEnc" IS NOT NULL);

-- Журнал дій лише доповнюється: змінити чи видалити запис не може навіть застосунок
CREATE FUNCTION audit_logs_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs: записи журналу не можна змінювати чи видаляти';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_logs_no_update_delete
  BEFORE UPDATE OR DELETE ON "audit_logs"
  FOR EACH ROW EXECUTE FUNCTION audit_logs_append_only();

-- Користувач «лише читання» (якщо створений) не бачить хешів паролів, секретів і сесій співробітників
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eiva_readonly') THEN
    REVOKE SELECT ON "staff", "staff_sessions" FROM eiva_readonly;
  END IF;
END $$;
