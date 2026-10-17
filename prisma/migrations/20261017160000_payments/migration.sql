-- CreateEnum
CREATE TYPE "PaymentState" AS ENUM ('PENDING', 'PAID', 'FAILED', 'REFUNDED');

-- CreateTable
CREATE TABLE "payments" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "provider" VARCHAR(20) NOT NULL DEFAULT 'liqpay',
    "providerOrderId" VARCHAR(64) NOT NULL,
    "providerPaymentId" VARCHAR(40) NOT NULL DEFAULT '',
    "amountKop" INTEGER NOT NULL,
    "state" "PaymentState" NOT NULL DEFAULT 'PENDING',
    "providerStatus" VARCHAR(40) NOT NULL DEFAULT '',
    "paytype" VARCHAR(30) NOT NULL DEFAULT '',
    "cardMask" VARCHAR(30) NOT NULL DEFAULT '',
    "paidAt" TIMESTAMPTZ(3),
    "refundedAt" TIMESTAMPTZ(3),
    "lastCheckedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_events" (
    "id" SERIAL NOT NULL,
    "paymentId" UUID NOT NULL,
    "source" VARCHAR(20) NOT NULL,
    "providerStatus" VARCHAR(40) NOT NULL,
    "data" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "payments_providerOrderId_key" ON "payments"("providerOrderId");

-- CreateIndex
CREATE INDEX "payments_orderId_createdAt_idx" ON "payments"("orderId", "createdAt");

-- CreateIndex
CREATE INDEX "payments_state_createdAt_idx" ON "payments"("state", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "payment_events_paymentId_source_providerStatus_key" ON "payment_events"("paymentId", "source", "providerStatus");

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_events" ADD CONSTRAINT "payment_events_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ─────────────────────────────────────────────────────────────
-- Обмеження й захист (доповнення вручну)
-- ─────────────────────────────────────────────────────────────

ALTER TABLE "payments"
  ADD CONSTRAINT "payments_amount_positive" CHECK ("amountKop" > 0),
  ADD CONSTRAINT "payments_provider_known" CHECK ("provider" IN ('liqpay')),
  ADD CONSTRAINT "payments_paid_has_date" CHECK ("state" NOT IN ('PAID', 'REFUNDED') OR "paidAt" IS NOT NULL),
  ADD CONSTRAINT "payments_refunded_has_date" CHECK ("state" <> 'REFUNDED' OR "refundedAt" IS NOT NULL);

ALTER TABLE "payment_events"
  ADD CONSTRAINT "payment_events_source_known" CHECK ("source" IN ('callback', 'status', 'refund'));

-- Відповіді LiqPay не змінюються (видалення — лише разом із тестовим замовленням)
CREATE FUNCTION payment_events_no_update() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'payment_events: записи про оплату не можна змінювати';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER payment_events_no_update
  BEFORE UPDATE ON "payment_events"
  FOR EACH ROW EXECUTE FUNCTION payment_events_no_update();
