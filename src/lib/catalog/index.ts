import { cacheLife, cacheTag } from "next/cache";
import { parseSameDayRule, SAME_DAY_KEY, type SameDayRule } from "@/lib/checkout/slots";
import type { Locale } from "@/i18n/config";
import { db } from "@/lib/db";
import type { PricingSettings } from "../pricing";
import type { Category, Product, ProductArtKind } from "./types";

/**
 * Доступ до каталогу. Дані — у PostgreSQL (таблиці categories, products, settings).
 * Результати кешуються ("use cache") з тегом "catalog": сторінки каталогу лишаються статичними й швидкими.
 * Коли в адмінці (Етап 7) змінять товар чи ціну — викликати updateTag("catalog"), і сайт оновиться.
 */

export type { Category, Product, L10n, ProductArtKind } from "./types";

export const CATALOG_TAG = "catalog";

/** Якщо в базі ще немає налаштувань (не запускали seed) — безпечні значення за замовчуванням. */
const DEFAULT_PRICING: PricingSettings = { deliveryFeeKop: 6000, freeDeliveryFromKop: 30000, maxQty: 99 };

type ProductRow = Awaited<ReturnType<typeof loadProductRows>>[number];

async function loadProductRows() {
  return db.product.findMany({
    where: { isActive: true },
    include: { category: { select: { slug: true } } },
    orderBy: [{ category: { sort: "asc" } }, { sort: "asc" }],
  });
}

function toProduct(row: ProductRow): Product {
  return {
    sku: row.sku,
    slug: row.slug,
    category: row.category.slug,
    name: { uk: row.nameUk, ru: row.nameRu },
    short: { uk: row.shortUk, ru: row.shortRu },
    description: { uk: row.descriptionUk, ru: row.descriptionRu },
    priceKop: row.priceKop,
    depositKop: row.depositKop,
    unit: { uk: row.unitUk, ru: row.unitRu },
    art: row.art as ProductArtKind,
    specs: Array.isArray(row.specs) ? (row.specs as Product["specs"]) : [],
    placeholder: row.placeholder,
  };
}

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  const rows = await db.category.findMany({ orderBy: { sort: "asc" } });
  return rows.map((c) => ({
    slug: c.slug,
    name: { uk: c.nameUk, ru: c.nameRu },
    description: { uk: c.descriptionUk, ru: c.descriptionRu },
  }));
}

export async function getProducts(): Promise<Product[]> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  return (await loadProductRows()).map(toProduct);
}

export async function getProduct(slug: string): Promise<Product | undefined> {
  return (await getProducts()).find((p) => p.slug === slug);
}

export async function getProductBySku(sku: string): Promise<Product | undefined> {
  return (await getProducts()).find((p) => p.sku === sku);
}

export async function getPricingSettings(): Promise<PricingSettings> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  const row = await db.setting.findUnique({ where: { key: "pricing" } });
  const value = (row?.value ?? {}) as Partial<PricingSettings>;
  return { ...DEFAULT_PRICING, ...value };
}

/** Правило «доставка день у день» для текстів на сайті (кеш скидається при збереженні налаштувань). */
export async function getSameDayRule(): Promise<SameDayRule> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  const row = await db.setting.findUnique({ where: { key: SAME_DAY_KEY } });
  return parseSameDayRule(row?.value);
}

export { getPriceMapFresh, getPricingSettingsFresh, getSameDayRuleFresh } from "./fresh";

/**
 * Легкий «знімок» каталогу для кошика в браузері: назва потрібною мовою, ціна, застава, адреса, ілюстрація.
 * Ціни тут лише для показу — перед оформленням сервер рахує суму заново.
 */
export type CartProduct = {
  sku: string;
  slug: string;
  name: string;
  unit: string;
  priceKop: number;
  depositKop: number;
  art: Product["art"];
};

export async function getCartSnapshot(locale: Locale): Promise<CartProduct[]> {
  return (await getProducts()).map((p) => ({
    sku: p.sku,
    slug: p.slug,
    name: p.name[locale],
    unit: p.unit[locale],
    priceKop: p.priceKop,
    depositKop: p.depositKop,
    art: p.art,
  }));
}
