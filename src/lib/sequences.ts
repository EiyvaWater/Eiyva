/**
 * Реєстр scroll-сцен (кадрових секвенцій) для компонента ScrollSequence.
 *
 * Кадри лежать у public/media/sequences/<scene>/<set>/0001.webp, 0002.webp…,
 * де <set> = desktop-day | desktop-night | mobile-day | mobile-night (окремі набори для телефона й теми).
 * count = 0 — кадрів ще немає (чекаємо AI-відео): сцена малює плиту-постер на canvas
 * з повільним «наїздом» камери за прокруткою. Коли кадри з'являться — достатньо вписати count і розмір.
 */
export type SequenceDevice = "desktop" | "mobile";
export type SequenceTheme = "day" | "night";
export type SequenceSetKey = `${SequenceDevice}-${SequenceTheme}`;

export type SequenceSet = {
  /** кількість кадрів; 0 — режим заглушки (лише постер) */
  count: number;
  /** розмір кадру в пікселях (для пропорцій до завантаження) */
  width: number;
  height: number;
  /** статичний кадр: перший екран, без JS і при prefers-reduced-motion */
  poster: string;
};

export type SequenceScene = Record<SequenceSetKey, SequenceSet>;

const plates: SequenceScene = {
  "desktop-day": { count: 0, width: 2560, height: 1440, poster: "/media/blue/day-desktop.v1.webp" },
  "desktop-night": { count: 0, width: 2400, height: 1340, poster: "/media/blue/night-desktop.v1.webp" },
  "mobile-day": { count: 0, width: 1080, height: 1920, poster: "/media/blue/day-mobile.v1.webp" },
  "mobile-night": { count: 0, width: 1080, height: 1935, poster: "/media/blue/night-mobile.v1.webp" },
};

/** Сцени головної. Поки всі — на плитах-заглушках. */
export const sequences = {
  /** розділи «Чистота / Баланс / Поруч» — одна закріплена сцена з трьома кроками тексту */
  chapters: plates,
  /** фінальний заклик перед підвалом */
  closing: plates,
} satisfies Record<string, SequenceScene>;

export type SequenceName = keyof typeof sequences;

/** Адреса кадру i (з нуля) набору set сцени scene. */
export function sequenceFrame(scene: SequenceName, set: SequenceSetKey, i: number) {
  return `/media/sequences/${scene}/${set}/${String(i + 1).padStart(4, "0")}.webp`;
}
