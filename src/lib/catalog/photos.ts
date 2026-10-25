/**
 * Фото товарів (public/images/products) — показуються на сторінці товару «як є», без обрізання й перестиснення.
 * У каталозі лишаються ілюстрації. Нова версія фото — новий файл (.v4…), щоб браузери не тримали старе в кеші.
 */
type Photo = { src: string; width: number; height: number; transparent?: boolean };

/** Вертикальні фото на «сцені» 1122×1402 (PNG) — попередній варіант, зараз не використовується. */
const v3 = (name: string): Photo => ({ src: `/images/products/${name}.v3.png`, width: 1122, height: 1402 });

/** Товар без фону (прозорий PNG): показується в квадратному блоці, вписаним по центру. */
const t = (name: string, width: number, height: number): Photo => ({
  src: `/images/products/${name}-transparent.v1.png`,
  width,
  height,
  transparent: true,
});

/** Фото на сцені — щоб повернути, підставте PHOTOS_SCENE замість PHOTOS_TRANSPARENT у PRODUCT_PHOTOS. */
export const PHOTOS_SCENE: Record<string, Photo> = {
  "CLOVER-M4": v3("clover-m4"),
  "LILU-MAX-ELIT": v3("lilu-maksymum-elit"),
  "CLOVER-K7": v3("clover-k7"),
  "CLOVER-K7-BLACK": v3("clover-k7-chorna"),
  "CLOVER-K20": v3("clover-k20"),
  "CLOVER-K3": { src: "/images/products/clover-k3.v5.png", width: 1122, height: 1402 },
  "CLOVER-LB-TWB-5T88": v3("clover-lb-twb-5t88"),
  "CLOVER-LB-TWB-05-5T88": v3("clover-lb-twb-0-5-5t88"),
  "CLOVER-LB-LWB-05-5X88": v3("clover-lb-floor"),
  "CLOVER-LB-LWB-15-5X88": v3("clover-lb-floor"),
  "CLOVER-LB-LWB-15-5X77": v3("clover-lb-floor"),
};

export const PHOTOS_TRANSPARENT: Record<string, Photo> = {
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

export const PRODUCT_PHOTOS: Record<string, Photo> = PHOTOS_TRANSPARENT;

/**
 * Фото без фону (прозорий WebP): показуються на анімованій «сцені» (ProductStage) замість готового фото.
 * Ширина/висота — розмір файлу.
 */
export const PRODUCT_CUTOUTS: Record<string, { src: string; width: number; height: number }> = {
  // "CLOVER-K3": { src: "/images/products/clover-k3-cut.v1.webp", width: 939, height: 1000 },
};

export function productCutout(sku: string) {
  return PRODUCT_CUTOUTS[sku];
}

export function productPhoto(sku: string): Photo | undefined {
  return PRODUCT_PHOTOS[sku];
}
