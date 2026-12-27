/**
 * Обкладинки товарів для карток каталогу: студійні кадри 4:3 (травертин, світлові відблиски води).
 * Якщо обкладинки немає — картка показує ілюстрацію, як раніше. Нова версія фото — новий суфікс (.v2…).
 */
const cover = (name: string, v = 1) => ({
  src: `/images/covers/${name}-1200.v${v}.webp`,
  srcMd: `/images/covers/${name}-800.v${v}.webp`,
  srcSm: `/images/covers/${name}-640.v${v}.webp`,
});

export const COVERS: Record<string, { src: string; srcMd: string; srcSm: string }> = {
  // вода в малій тарі: вирізані пляшки на прозорому тлі (під ними — фон картки теми)
  "EIYVA-0.33": cover("eiyva-033", 4),
  "EIYVA-0.33x12": cover("eiyva-033-12", 3),
  "EIYVA-1": cover("eiyva-1l", 4),
  "EIYVA-1x6": cover("eiyva-1l-6", 3),
  "EIYVA-5": cover("eiyva-5l", 4),
  "CLOVER-M4": cover("clover-m4"),
  "LILU-MAX-ELIT": cover("lilu-maksymum-elit"),
  "CLOVER-K7": cover("clover-k7"),
  "CLOVER-K7-BLACK": cover("clover-k7-chorna"),
  "CLOVER-K20": cover("clover-k20"),
  "CLOVER-K3": cover("clover-k3"),
  "CLOVER-LB-TWB-5T88": cover("clover-lb-twb-5t88"),
  "CLOVER-LB-TWB-05-5T88": cover("clover-lb-twb-0-5-5t88"),
  "CLOVER-LB-LWB-05-5X88": cover("clover-lb-lwb-5x88"),
  "CLOVER-LB-LWB-15-5X88": cover("clover-lb-lwb-5x88"),
  // 5X77 зовні такий самий підлоговий кулер — та сама обкладинка
  "CLOVER-LB-LWB-15-5X77": cover("clover-lb-lwb-5x88"),
  "HANDLE-BLUE-RAIN": cover("handle-blue-rain", 2),
};

/** Обкладинка на всю площу медіа-блоку картки (4:3, обрізається по краях за потреби). */
export function ProductCover({
  sku,
  label,
  className = "",
  sizes = "(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, calc(100vw - 32px)",
}: {
  sku: string;
  label: string;
  className?: string;
  /** За замовчуванням — одна колонка на телефоні */
  sizes?: string;
}) {
  const c = COVERS[sku];
  if (!c) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={c.src}
      srcSet={`${c.srcSm} 640w, ${c.srcMd} 800w, ${c.src} 1200w`}
      sizes={sizes}
      alt={label}
      loading="lazy"
      decoding="async"
      className={`absolute inset-0 h-full w-full object-cover ${className}`}
    />
  );
}
