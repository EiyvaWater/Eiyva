/**
 * Файли айсберга першого екрана (генерує scripts/art/prepare.py).
 * Номер версії в імені — щоб браузер не показував стару картинку з кешу після заміни.
 * Кожна картинка є у двох форматах: AVIF (на ~40% легший, усі сучасні браузери) і WebP (запасний).
 */
export const ICEBERG = {
  width: 768,
  height: 1322,
  /** Лінія води — 29.02% висоти зображення (див. .scene-art у globals.css). */
  src: "/images/hero-iceberg-768.v7.webp",
  /** Телефон і планшет: максимум 768 px — навіть на екранах 3x (різниця непомітна, а файл легший). */
  mobile: {
    media: "(max-width: 1023px)",
    srcSet: "/images/hero-iceberg-600.v7.webp 600w, /images/hero-iceberg-768.v7.webp 768w",
    avifSrcSet: "/images/hero-iceberg-600.v7.avif 600w, /images/hero-iceberg-768.v7.avif 768w",
    sizes: "min(82vw, 440px)",
  },
  /** Комп'ютер. */
  desktop: {
    media: "(min-width: 1024px)",
    srcSet: "/images/hero-iceberg-768.v7.webp 768w, /images/hero-iceberg-1024.v7.webp 1024w",
    avifSrcSet: "/images/hero-iceberg-768.v7.avif 768w, /images/hero-iceberg-1024.v7.avif 1024w",
    sizes: "min(42vw, 580px)",
  },
  /** Анімація (відео без прозорості; форму дає маска зі статичної картинки). */
  motion: {
    small: { video: "/images/hero-iceberg-anim-560.v7.mp4", mask: "/images/hero-iceberg-768.v7.webp" },
    large: { video: "/images/hero-iceberg-anim-880.v7.mp4", mask: "/images/hero-iceberg-1024.v7.webp" },
  },
} as const;
