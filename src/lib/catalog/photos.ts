/**
 * Фото товарів (public/images/products) — показуються на сторінці товару «як є», без обрізання й перестиснення.
 * У каталозі лишаються ілюстрації. Нова версія фото — новий файл (.v3…), щоб браузери не тримали старе в кеші.
 */
type Photo = { src: string; width: number; height: number };

/** Товар без фону (прозорий WebP): показується в квадратному блоці, вписаним по центру. */
const t = (name: string, width: number, height: number): Photo => ({
  src: `/images/products/${name}-transparent.v2.webp`,
  width,
  height,
});

export const PRODUCT_PHOTOS: Record<string, Photo> = {
  "CLOVER-M4": t("clover-m4", 291, 447),
  "LILU-MAX-ELIT": t("lilu-maksymum-elit", 556, 579),
  "CLOVER-K7": t("clover-k7", 588, 742),
  "CLOVER-K7-BLACK": t("clover-k7-chorna", 720, 922),
  "CLOVER-K20": t("clover-k20", 756, 833),
  "CLOVER-K3": t("clover-k3", 1237, 1271),
  "CLOVER-LB-TWB-5T88": t("clover-lb-twb-5t88", 367, 562),
  "CLOVER-LB-TWB-05-5T88": t("clover-lb-twb-0-5-5t88", 603, 1729),
  // Напольні 5X88 (0,5 і 1,5) — спільне фото; 5X77 — своє
  "CLOVER-LB-LWB-05-5X88": t("clover-lb-lwb-5x88", 941, 1370),
  "CLOVER-LB-LWB-15-5X88": t("clover-lb-lwb-5x88", 941, 1370),
  "CLOVER-LB-LWB-15-5X77": t("clover-lb-floor", 341, 972),
};

export function productPhoto(sku: string): Photo | undefined {
  return PRODUCT_PHOTOS[sku];
}
