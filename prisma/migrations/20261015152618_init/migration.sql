-- CreateEnum
CREATE TYPE "CustomerType" AS ENUM ('HOME', 'OFFICE');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('NEW', 'CONFIRMED', 'DELIVERING', 'DELIVERED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'ONLINE');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('UNPAID', 'PAID', 'REFUNDED');

-- CreateTable
CREATE TABLE "categories" (
    "id" SERIAL NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "nameUk" VARCHAR(120) NOT NULL,
    "nameRu" VARCHAR(120) NOT NULL,
    "descriptionUk" TEXT NOT NULL DEFAULT '',
    "descriptionRu" TEXT NOT NULL DEFAULT '',
    "sort" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" SERIAL NOT NULL,
    "sku" VARCHAR(40) NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "categoryId" INTEGER NOT NULL,
    "nameUk" VARCHAR(160) NOT NULL,
    "nameRu" VARCHAR(160) NOT NULL,
    "shortUk" TEXT NOT NULL DEFAULT '',
    "shortRu" TEXT NOT NULL DEFAULT '',
    "descriptionUk" TEXT NOT NULL DEFAULT '',
    "descriptionRu" TEXT NOT NULL DEFAULT '',
    "unitUk" VARCHAR(30) NOT NULL,
    "unitRu" VARCHAR(30) NOT NULL,
    "priceKop" INTEGER NOT NULL,
    "depositKop" INTEGER NOT NULL DEFAULT 0,
    "art" VARCHAR(40) NOT NULL,
    "specs" JSONB NOT NULL DEFAULT '[]',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "placeholder" BOOLEAN NOT NULL DEFAULT false,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "settings" (
    "key" VARCHAR(80) NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "settings_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" UUID NOT NULL,
    "phone" VARCHAR(9) NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "addresses" (
    "id" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "type" "CustomerType" NOT NULL DEFAULT 'HOME',
    "company" VARCHAR(100) NOT NULL DEFAULT '',
    "street" VARCHAR(120) NOT NULL,
    "house" VARCHAR(20) NOT NULL,
    "apartment" VARCHAR(20) NOT NULL DEFAULT '',
    "entrance" VARCHAR(10) NOT NULL DEFAULT '',
    "floor" VARCHAR(10) NOT NULL DEFAULT '',
    "lastUsedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "addresses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "slot_bookings" (
    "date" DATE NOT NULL,
    "slot" VARCHAR(5) NOT NULL,
    "booked" INTEGER NOT NULL DEFAULT 0,
    "capacity" INTEGER NOT NULL,

    CONSTRAINT "slot_bookings_pkey" PRIMARY KEY ("date","slot")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" UUID NOT NULL,
    "number" VARCHAR(20) NOT NULL,
    "publicToken" VARCHAR(64) NOT NULL,
    "idempotencyKey" VARCHAR(64) NOT NULL,
    "customerId" UUID NOT NULL,
    "addressId" UUID,
    "status" "OrderStatus" NOT NULL DEFAULT 'NEW',
    "locale" VARCHAR(2) NOT NULL DEFAULT 'uk',
    "contactName" VARCHAR(60) NOT NULL,
    "contactPhone" VARCHAR(9) NOT NULL,
    "customerType" "CustomerType" NOT NULL,
    "company" VARCHAR(100) NOT NULL DEFAULT '',
    "street" VARCHAR(120) NOT NULL,
    "house" VARCHAR(20) NOT NULL,
    "apartment" VARCHAR(20) NOT NULL DEFAULT '',
    "entrance" VARCHAR(10) NOT NULL DEFAULT '',
    "floor" VARCHAR(10) NOT NULL DEFAULT '',
    "comment" VARCHAR(500) NOT NULL DEFAULT '',
    "deliveryDate" DATE NOT NULL,
    "slot" VARCHAR(5) NOT NULL,
    "paymentMethod" "PaymentMethod" NOT NULL DEFAULT 'CASH',
    "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'UNPAID',
    "goodsKop" INTEGER NOT NULL,
    "depositKop" INTEGER NOT NULL,
    "deliveryKop" INTEGER NOT NULL,
    "totalKop" INTEGER NOT NULL,
    "returnBottles" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "id" SERIAL NOT NULL,
    "orderId" UUID NOT NULL,
    "productId" INTEGER NOT NULL,
    "sku" VARCHAR(40) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "unitKop" INTEGER NOT NULL,
    "depositKop" INTEGER NOT NULL,
    "qty" INTEGER NOT NULL,
    "totalKop" INTEGER NOT NULL,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_events" (
    "id" SERIAL NOT NULL,
    "orderId" UUID NOT NULL,
    "fromStatus" "OrderStatus",
    "toStatus" "OrderStatus" NOT NULL,
    "actor" VARCHAR(60) NOT NULL,
    "note" VARCHAR(500) NOT NULL DEFAULT '',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bottle_movements" (
    "id" SERIAL NOT NULL,
    "customerId" UUID NOT NULL,
    "orderId" UUID,
    "delta" INTEGER NOT NULL,
    "note" VARCHAR(200) NOT NULL DEFAULT '',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bottle_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "otp_codes" (
    "id" SERIAL NOT NULL,
    "phone" VARCHAR(9) NOT NULL,
    "codeHash" VARCHAR(64) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "consumedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "otp_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" VARCHAR(64) NOT NULL,
    "customerId" UUID NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rate_limits" (
    "key" VARCHAR(120) NOT NULL,
    "windowStart" TIMESTAMPTZ(3) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "rate_limits_pkey" PRIMARY KEY ("key","windowStart")
);

-- CreateIndex
CREATE UNIQUE INDEX "categories_slug_key" ON "categories"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "products_sku_key" ON "products"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "products_slug_key" ON "products"("slug");

-- CreateIndex
CREATE INDEX "products_categoryId_isActive_sort_idx" ON "products"("categoryId", "isActive", "sort");

-- CreateIndex
CREATE UNIQUE INDEX "customers_phone_key" ON "customers"("phone");

-- CreateIndex
CREATE INDEX "addresses_customerId_lastUsedAt_idx" ON "addresses"("customerId", "lastUsedAt");

-- CreateIndex
CREATE UNIQUE INDEX "orders_number_key" ON "orders"("number");

-- CreateIndex
CREATE UNIQUE INDEX "orders_publicToken_key" ON "orders"("publicToken");

-- CreateIndex
CREATE UNIQUE INDEX "orders_idempotencyKey_key" ON "orders"("idempotencyKey");

-- CreateIndex
CREATE INDEX "orders_customerId_createdAt_idx" ON "orders"("customerId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "orders_deliveryDate_slot_idx" ON "orders"("deliveryDate", "slot");

-- CreateIndex
CREATE INDEX "orders_status_createdAt_idx" ON "orders"("status", "createdAt");

-- CreateIndex
CREATE INDEX "order_items_orderId_idx" ON "order_items"("orderId");

-- CreateIndex
CREATE INDEX "order_events_orderId_createdAt_idx" ON "order_events"("orderId", "createdAt");

-- CreateIndex
CREATE INDEX "bottle_movements_customerId_idx" ON "bottle_movements"("customerId");

-- CreateIndex
CREATE INDEX "otp_codes_phone_createdAt_idx" ON "otp_codes"("phone", "createdAt");

-- CreateIndex
CREATE INDEX "sessions_customerId_idx" ON "sessions"("customerId");

-- CreateIndex
CREATE INDEX "sessions_expiresAt_idx" ON "sessions"("expiresAt");

-- CreateIndex
CREATE INDEX "rate_limits_windowStart_idx" ON "rate_limits"("windowStart");

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "addresses" ADD CONSTRAINT "addresses_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_addressId_fkey" FOREIGN KEY ("addressId") REFERENCES "addresses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_events" ADD CONSTRAINT "order_events_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bottle_movements" ADD CONSTRAINT "bottle_movements_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bottle_movements" ADD CONSTRAINT "bottle_movements_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ─────────────────────────────────────────────────────────────
-- Обмеження цілісності (CHECK), яких немає в мові Prisma.
-- Остання лінія захисту: навіть помилка в коді не запише в базу від'ємну ціну чи нульову кількість.
-- ─────────────────────────────────────────────────────────────

ALTER TABLE "products"
  ADD CONSTRAINT "products_price_nonneg" CHECK ("priceKop" >= 0),
  ADD CONSTRAINT "products_deposit_nonneg" CHECK ("depositKop" >= 0),
  ADD CONSTRAINT "products_sku_format" CHECK ("sku" ~ '^[A-Z0-9][A-Z0-9.x-]*$'),
  ADD CONSTRAINT "products_slug_format" CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

ALTER TABLE "categories"
  ADD CONSTRAINT "categories_slug_format" CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

ALTER TABLE "customers"
  ADD CONSTRAINT "customers_phone_format" CHECK ("phone" ~ '^[1-9][0-9]{8}$'),
  ADD CONSTRAINT "customers_name_not_blank" CHECK (length(btrim("name")) >= 2);

ALTER TABLE "slot_bookings"
  ADD CONSTRAINT "slot_bookings_slot_format" CHECK ("slot" ~ '^[0-2][0-9]-[0-2][0-9]$'),
  ADD CONSTRAINT "slot_bookings_capacity" CHECK ("capacity" >= 0 AND "booked" >= 0 AND "booked" <= "capacity");

ALTER TABLE "orders"
  ADD CONSTRAINT "orders_phone_format" CHECK ("contactPhone" ~ '^[1-9][0-9]{8}$'),
  ADD CONSTRAINT "orders_slot_format" CHECK ("slot" ~ '^[0-2][0-9]-[0-2][0-9]$'),
  ADD CONSTRAINT "orders_locale" CHECK ("locale" IN ('uk', 'ru')),
  ADD CONSTRAINT "orders_amounts_nonneg" CHECK ("goodsKop" >= 0 AND "depositKop" >= 0 AND "deliveryKop" >= 0 AND "returnBottles" >= 0),
  ADD CONSTRAINT "orders_total_sum" CHECK ("totalKop" = "goodsKop" + "depositKop" + "deliveryKop");

ALTER TABLE "order_items"
  ADD CONSTRAINT "order_items_qty_positive" CHECK ("qty" > 0 AND "qty" <= 99),
  ADD CONSTRAINT "order_items_amounts" CHECK ("unitKop" >= 0 AND "depositKop" >= 0 AND "totalKop" = "unitKop" * "qty");

ALTER TABLE "bottle_movements"
  ADD CONSTRAINT "bottle_movements_delta_nonzero" CHECK ("delta" <> 0);

ALTER TABLE "otp_codes"
  ADD CONSTRAINT "otp_codes_phone_format" CHECK ("phone" ~ '^[1-9][0-9]{8}$'),
  ADD CONSTRAINT "otp_codes_attempts" CHECK ("attempts" >= 0);

ALTER TABLE "rate_limits"
  ADD CONSTRAINT "rate_limits_count_nonneg" CHECK ("count" >= 0);
