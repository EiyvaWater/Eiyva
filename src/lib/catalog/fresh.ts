import { db } from "@/lib/db";
import type { PriceItem, PricingSettings } from "../pricing";
import { parseSameDayRule, SAME_DAY_KEY, type SameDayRule } from "../checkout/slots";

/*
 * Свіжі дані з бази без кешу Next.js — для розрахунку суми замовлення на сервері.
 * Окремий файл без імпорту next/cache: його можна використовувати й поза Next.js (тести роботи з базою).
 */

const DEFAULT_PRICING: PricingSettings = { deliveryFeeKop: 6000, freeDeliveryFromKop: 30000, maxQty: 99 };

/**
 * Ціни для розрахунку суми під час оформлення — завжди свіжі з бази (без кешу):
 * сума замовлення не має залежати від того, чи встиг оновитися кеш.
 */
export async function getPriceMapFresh(): Promise<
  Map<string, PriceItem & { productId: number; name: string }>
> {
  const rows = await db.product.findMany({
    where: { isActive: true },
    select: { id: true, sku: true, priceKop: true, depositKop: true, nameUk: true },
  });
  return new Map(
    rows.map((r) => [
      r.sku,
      { sku: r.sku, priceKop: r.priceKop, depositKop: r.depositKop, productId: r.id, name: r.nameUk },
    ]),
  );
}

export async function getPricingSettingsFresh(): Promise<PricingSettings> {
  const row = await db.setting.findUnique({ where: { key: "pricing" } });
  return { ...DEFAULT_PRICING, ...((row?.value ?? {}) as Partial<PricingSettings>) };
}

/** Правило «доставка день у день» — свіже, для перевірки замовлення на сервері й форми оформлення. */
export async function getSameDayRuleFresh(): Promise<SameDayRule> {
  const row = await db.setting.findUnique({ where: { key: SAME_DAY_KEY } });
  return parseSameDayRule(row?.value);
}
