/**
 * Розрахунок суми замовлення — чисті функції без залежностей (працюють однаково в браузері й на сервері).
 * Усі суми — у копійках (цілі числа), щоб не було помилок округлення.
 *
 * Правила (значення — у налаштуваннях, зараз ЗАГЛУШКИ, див. catalog/data.ts):
 *  - сума товарів = ціна × кількість;
 *  - застава: за кожен бутель 19 л (товар із depositKop > 0), для якого клієнт НЕ віддає порожній на обмін;
 *  - доставка: безкоштовна, якщо в замовленні щонайменше N бутлів води 19 л (товарів із заставою), інакше фіксована;
 *  - кількість кожного товару — ціле 1…maxQty; невідомі товари відкидаються (і повертаються окремо).
 * Браузер рахує суму для показу, а сервер перед оформленням рахує її заново зі своїх даних — довіряємо лише йому.
 */

export type PriceItem = { sku: string; priceKop: number; depositKop: number };
export type CartLine = { sku: string; qty: number };
export type PricingSettings = {
  deliveryFeeKop: number;
  /** Безкоштовна доставка від цієї кількості бутлів води 19 л у замовленні. */
  freeDeliveryFromBottles: number;
  maxQty: number;
};

export const DEFAULT_PRICING: PricingSettings = {
  deliveryFeeKop: 6000,
  freeDeliveryFromBottles: 2,
  maxQty: 99,
};

/** Значення з бази (JSON) → налаштування; відсутнє чи невалідне поле — типове значення. */
export function parsePricing(value: unknown): PricingSettings {
  const v = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const int = (x: unknown, min: number, fallback: number) =>
    typeof x === "number" && Number.isInteger(x) && x >= min ? x : fallback;
  return {
    deliveryFeeKop: int(v.deliveryFeeKop, 0, DEFAULT_PRICING.deliveryFeeKop),
    freeDeliveryFromBottles: int(v.freeDeliveryFromBottles, 1, DEFAULT_PRICING.freeDeliveryFromBottles),
    maxQty: int(v.maxQty, 1, DEFAULT_PRICING.maxQty),
  };
}

export type QuoteLine = { sku: string; qty: number; unitKop: number; totalKop: number; depositKop: number };
export type Quote = {
  lines: QuoteLine[];
  unknownSkus: string[];
  itemCount: number;
  goodsKop: number;
  /** Скільки бутлів 19 л із заставою в замовленні. */
  returnable: number;
  /** Скільки порожніх бутлів клієнт віддає на обмін (не більше, ніж returnable). */
  returnBottles: number;
  depositKop: number;
  deliveryKop: number;
  totalKop: number;
  /** Скільки ще бутлів води додати до безкоштовної доставки (0 — вже безкоштовно). */
  freeDeliveryLeftBottles: number;
};

/** Об'єднує однакові товари, приводить кількість до цілого 1…maxQty, відкидає порожні рядки. */
export function normalizeLines(lines: readonly CartLine[], maxQty = 99): CartLine[] {
  const merged = new Map<string, number>();
  for (const line of lines) {
    if (!line || typeof line.sku !== "string" || !Number.isFinite(line.qty)) continue;
    const qty = Math.trunc(line.qty);
    if (qty < 1) continue;
    merged.set(line.sku, (merged.get(line.sku) ?? 0) + qty);
  }
  return [...merged].map(([sku, qty]) => ({ sku, qty: Math.min(qty, maxQty) }));
}

export function priceCart(
  lines: readonly CartLine[],
  catalog: ReadonlyMap<string, PriceItem>,
  options: { returnBottles?: number },
  settings: PricingSettings,
): Quote {
  const quoteLines: QuoteLine[] = [];
  const unknownSkus: string[] = [];
  let goodsKop = 0;
  let returnable = 0;
  let itemCount = 0;

  for (const line of normalizeLines(lines, settings.maxQty)) {
    const item = catalog.get(line.sku);
    if (!item) {
      unknownSkus.push(line.sku);
      continue;
    }
    const totalKop = item.priceKop * line.qty;
    goodsKop += totalKop;
    itemCount += line.qty;
    if (item.depositKop > 0) returnable += line.qty;
    quoteLines.push({
      sku: line.sku,
      qty: line.qty,
      unitKop: item.priceKop,
      totalKop,
      depositKop: item.depositKop,
    });
  }

  const wanted = Math.trunc(Number(options.returnBottles) || 0);
  const returnBottles = Math.max(0, Math.min(wanted, returnable));

  // застава — за бутлі без обміну; якщо в замовленні різні товари із заставою, беремо найдешевшу заставу першою для обміну
  let depositKop = 0;
  let exchangeLeft = returnBottles;
  const deposits = quoteLines
    .filter((l) => l.depositKop > 0)
    .flatMap((l) => Array.from({ length: l.qty }, () => l.depositKop))
    .sort((a, b) => b - a);
  for (const d of deposits) {
    if (exchangeLeft > 0) exchangeLeft -= 1;
    else depositKop += d;
  }

  const empty = quoteLines.length === 0;
  const freeDelivery = returnable >= settings.freeDeliveryFromBottles;
  const deliveryKop = empty || freeDelivery ? 0 : settings.deliveryFeeKop;

  return {
    lines: quoteLines,
    unknownSkus,
    itemCount,
    goodsKop,
    returnable,
    returnBottles,
    depositKop,
    deliveryKop,
    totalKop: goodsKop + depositKop + deliveryKop,
    freeDeliveryLeftBottles: empty || freeDelivery ? 0 : settings.freeDeliveryFromBottles - returnable,
  };
}
