import type { Locale } from "@/i18n/config";

/** Текст двома мовами. */
export type L10n = Record<Locale, string>;

/** Яку ілюстрацію малювати для товару (components/catalog/product-art.tsx), поки немає фото. */
export type ProductArtKind =
  | "bottle19"
  | "bottle6"
  | "pack15"
  | "pack05"
  | "pumpManual"
  | "pumpManualTap"
  | "pumpElectric"
  | "pumpElectricBlack"
  | "pumpElectricDual"
  | "pumpDesk"
  | "coolerDesk"
  | "coolerDeskCold"
  | "coolerFloor"
  | "coolerFloorCompressor"
  | "coolerFloorTall"
  | "handle";

export type Category = {
  slug: string;
  name: L10n;
  description: L10n;
};

/**
 * Товар. Ця ж форма стане моделлю Product у базі даних (Етап 6) — тоді зміниться лише джерело даних
 * (src/lib/catalog/index.ts), а сторінки й кошик залишаться як є.
 */
export type Product = {
  sku: string;
  slug: string;
  category: string;
  name: L10n;
  /** Коротко — для картки в каталозі. */
  short: L10n;
  description: L10n;
  /** Ціна в копійках. */
  priceKop: number;
  /** Застава за зворотну тару в копійках (0 — без застави). */
  depositKop: number;
  /** Одиниця: «бутель», «упаковка», «шт.». */
  unit: L10n;
  art: ProductArtKind;
  specs: Array<{ label: L10n; value: L10n }>;
  /** true — ціни й характеристики є заглушками, замінити до запуску. */
  placeholder: boolean;
};
