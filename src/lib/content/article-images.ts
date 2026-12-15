/**
 * Обкладинки статей блогу (public/images/blog, 1672×941, WebP). Ключ — slug статті.
 * Статті без картинки показують обкладинку-іконку (ArticleCover).
 * Нова версія картинки — новий файл (.v2.webp), щоб браузери не тримали старе в кеші.
 */
const img = (slug: string) => `/images/blog/${slug}.v1.webp`;

export const ARTICLE_IMAGE_SIZE = { width: 1672, height: 941 } as const;

export const ARTICLE_IMAGES: Record<string, string> = {
  "yaku-vodu-my-pyemo-shchodnia": img("yaku-vodu-my-pyemo-shchodnia"),
  "tsikavi-fakty-pro-vodu": img("tsikavi-fakty-pro-vodu"),
  "voda-dlia-kavomashyny": img("voda-dlia-kavomashyny"),
  "yak-vstanovyty-butel-na-kuler": img("yak-vstanovyty-butel-na-kuler"),
  "pompa-chy-kuler": img("pompa-chy-kuler"),
  "yak-zberihaty-butli-z-vodoiu": img("yak-zberihaty-butli-z-vodoiu"),
  "chomu-butel-18-9-l": img("chomu-butel-18-9-l"),
  "yak-chytaty-etyketku-pytnoi-vody": img("yak-chytaty-etyketku-pytnoi-vody"),
  "skilky-butliv-zamovlyaty-v-ofis": img("skilky-butliv-zamovlyaty-v-ofis"),
  "yak-pratsiuie-zastava-za-butel": img("yak-pratsiuie-zastava-za-butel"),
  "dohliad-za-kulerom": img("dohliad-za-kulerom"),
};

export function articleImage(slug: string): string | undefined {
  return ARTICLE_IMAGES[slug];
}

/** srcSet обкладинки: зменшені копії 800 і 1200 px (у 2–5 разів легші) + повна 1672 px */
export function articleImageSrcSet(slug: string): string | undefined {
  const full = ARTICLE_IMAGES[slug];
  if (!full) return undefined;
  const at = (w: number) => full.replace(/\.v(\d+)\.webp$/, `-${w}.v$1.webp`);
  return `${at(800)} 800w, ${at(1200)} 1200w, ${full} 1672w`;
}
