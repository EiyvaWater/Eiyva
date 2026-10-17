-- CreateEnum
CREATE TYPE "PriceField" AS ENUM ('PRICE', 'DEPOSIT');

-- CreateEnum
CREATE TYPE "ContentStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateTable
CREATE TABLE "price_changes" (
    "id" SERIAL NOT NULL,
    "productId" INTEGER NOT NULL,
    "field" "PriceField" NOT NULL,
    "oldKop" INTEGER NOT NULL,
    "newKop" INTEGER NOT NULL,
    "staffId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "price_changes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "site_pages" (
    "key" VARCHAR(40) NOT NULL,
    "titleUk" VARCHAR(160) NOT NULL,
    "titleRu" VARCHAR(160) NOT NULL,
    "bodyUk" TEXT NOT NULL DEFAULT '',
    "bodyRu" TEXT NOT NULL DEFAULT '',
    "seoTitleUk" VARCHAR(70) NOT NULL DEFAULT '',
    "seoTitleRu" VARCHAR(70) NOT NULL DEFAULT '',
    "seoDescriptionUk" VARCHAR(200) NOT NULL DEFAULT '',
    "seoDescriptionRu" VARCHAR(200) NOT NULL DEFAULT '',
    "placeholder" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "site_pages_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "articles" (
    "id" SERIAL NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
    "titleUk" VARCHAR(160) NOT NULL,
    "titleRu" VARCHAR(160) NOT NULL,
    "excerptUk" VARCHAR(300) NOT NULL DEFAULT '',
    "excerptRu" VARCHAR(300) NOT NULL DEFAULT '',
    "bodyUk" TEXT NOT NULL DEFAULT '',
    "bodyRu" TEXT NOT NULL DEFAULT '',
    "seoTitleUk" VARCHAR(70) NOT NULL DEFAULT '',
    "seoTitleRu" VARCHAR(70) NOT NULL DEFAULT '',
    "seoDescriptionUk" VARCHAR(200) NOT NULL DEFAULT '',
    "seoDescriptionRu" VARCHAR(200) NOT NULL DEFAULT '',
    "publishedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "articles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promotions" (
    "id" SERIAL NOT NULL,
    "titleUk" VARCHAR(120) NOT NULL,
    "titleRu" VARCHAR(120) NOT NULL,
    "textUk" VARCHAR(1000) NOT NULL DEFAULT '',
    "textRu" VARCHAR(1000) NOT NULL DEFAULT '',
    "badgeUk" VARCHAR(30) NOT NULL DEFAULT '',
    "badgeRu" VARCHAR(30) NOT NULL DEFAULT '',
    "startsOn" DATE,
    "endsOn" DATE,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "promotions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seo_meta" (
    "path" VARCHAR(120) NOT NULL,
    "titleUk" VARCHAR(70) NOT NULL DEFAULT '',
    "titleRu" VARCHAR(70) NOT NULL DEFAULT '',
    "descriptionUk" VARCHAR(200) NOT NULL DEFAULT '',
    "descriptionRu" VARCHAR(200) NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "seo_meta_pkey" PRIMARY KEY ("path")
);

-- CreateTable
CREATE TABLE "documents" (
    "id" UUID NOT NULL,
    "titleUk" VARCHAR(160) NOT NULL,
    "titleRu" VARCHAR(160) NOT NULL,
    "fileName" VARCHAR(160) NOT NULL,
    "mimeType" VARCHAR(40) NOT NULL,
    "size" INTEGER NOT NULL,
    "sha256" VARCHAR(64) NOT NULL,
    "data" BYTEA NOT NULL,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "price_changes_productId_createdAt_idx" ON "price_changes"("productId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "price_changes_createdAt_idx" ON "price_changes"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "articles_slug_key" ON "articles"("slug");

-- CreateIndex
CREATE INDEX "articles_status_publishedAt_idx" ON "articles"("status", "publishedAt" DESC);

-- CreateIndex
CREATE INDEX "promotions_isActive_sort_idx" ON "promotions"("isActive", "sort");

-- CreateIndex
CREATE INDEX "documents_isPublished_sort_idx" ON "documents"("isPublished", "sort");

-- AddForeignKey
ALTER TABLE "price_changes" ADD CONSTRAINT "price_changes_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_changes" ADD CONSTRAINT "price_changes_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ─────────────────────────────────────────────────────────────
-- Обмеження й захист (доповнення вручну)
-- ─────────────────────────────────────────────────────────────

ALTER TABLE "price_changes"
  ADD CONSTRAINT "price_changes_amounts" CHECK ("oldKop" >= 0 AND "newKop" >= 0 AND "oldKop" <> "newKop");

ALTER TABLE "site_pages"
  ADD CONSTRAINT "site_pages_key_known" CHECK ("key" IN ('about', 'contacts', 'privacy', 'terms')),
  ADD CONSTRAINT "site_pages_title_not_blank" CHECK (length(btrim("titleUk")) > 0 AND length(btrim("titleRu")) > 0);

ALTER TABLE "articles"
  ADD CONSTRAINT "articles_slug_format" CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  ADD CONSTRAINT "articles_title_not_blank" CHECK (length(btrim("titleUk")) > 0 AND length(btrim("titleRu")) > 0),
  ADD CONSTRAINT "articles_published_has_date" CHECK ("status" <> 'PUBLISHED' OR "publishedAt" IS NOT NULL);

ALTER TABLE "promotions"
  ADD CONSTRAINT "promotions_title_not_blank" CHECK (length(btrim("titleUk")) > 0 AND length(btrim("titleRu")) > 0),
  ADD CONSTRAINT "promotions_period" CHECK ("startsOn" IS NULL OR "endsOn" IS NULL OR "startsOn" <= "endsOn");

ALTER TABLE "seo_meta"
  ADD CONSTRAINT "seo_meta_path_format" CHECK ("path" ~ '^/[a-z0-9/-]*$');

ALTER TABLE "documents"
  ADD CONSTRAINT "documents_mime" CHECK ("mimeType" IN ('application/pdf', 'image/png', 'image/jpeg', 'image/webp')),
  ADD CONSTRAINT "documents_size" CHECK ("size" > 0 AND "size" <= 8388608 AND "size" = octet_length("data")),
  ADD CONSTRAINT "documents_title_not_blank" CHECK (length(btrim("titleUk")) > 0 AND length(btrim("titleRu")) > 0);

-- Історія цін лише доповнюється (товари не видаляються — їх ховають, тож видаляти записи теж нема потреби)
CREATE FUNCTION price_changes_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'price_changes: історію цін не можна змінювати чи видаляти';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER price_changes_no_update_delete
  BEFORE UPDATE OR DELETE ON "price_changes"
  FOR EACH ROW EXECUTE FUNCTION price_changes_append_only();

-- Зміни цін, зроблені до появи історії, — з журналу дій (product.update: {"priceKop": [старе, нове], ...})
INSERT INTO "price_changes" ("productId", "field", "oldKop", "newKop", "staffId", "createdAt")
SELECT p."id", c.field::"PriceField", (a."data" -> c.key ->> 0)::int, (a."data" -> c.key ->> 1)::int, a."staffId", a."createdAt"
FROM "audit_logs" a
JOIN "products" p ON p."sku" = replace(a."entityId", 'EIVA', 'EIYVA')
CROSS JOIN (VALUES ('priceKop', 'PRICE'), ('depositKop', 'DEPOSIT')) AS c(key, field)
WHERE a."action" = 'product.update'
  AND jsonb_typeof(a."data" -> c.key) = 'array'
  AND (a."data" -> c.key ->> 0) IS DISTINCT FROM (a."data" -> c.key ->> 1)
ORDER BY a."id";
