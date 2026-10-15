import type { Locale } from "@/i18n/config";
import type { PriceItem } from "../pricing";
import { categories, pricingSettings, products } from "./data";
import type { Category, Product } from "./types";

/**
 * Доступ до каталогу. Зараз дані — у коді (data.ts), на Етапі 6 тут з'являться запити до бази,
 * а решта сайту не зміниться (функції вже асинхронні).
 */

export type { Category, Product, L10n, ProductArtKind } from "./types";
export { pricingSettings };

export async function getCategories(): Promise<Category[]> {
  return categories;
}

export async function getProducts(): Promise<Product[]> {
  return products;
}

export async function getProduct(slug: string): Promise<Product | undefined> {
  return products.find((p) => p.slug === slug);
}

export async function getProductBySku(sku: string): Promise<Product | undefined> {
  return products.find((p) => p.sku === sku);
}

/** Ціни для розрахунку суми (pricing.ts). */
export async function getPriceMap(): Promise<Map<string, PriceItem>> {
  return new Map(
    products.map((p) => [p.sku, { sku: p.sku, priceKop: p.priceKop, depositKop: p.depositKop }]),
  );
}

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
  return products.map((p) => ({
    sku: p.sku,
    slug: p.slug,
    name: p.name[locale],
    unit: p.unit[locale],
    priceKop: p.priceKop,
    depositKop: p.depositKop,
    art: p.art,
  }));
}
