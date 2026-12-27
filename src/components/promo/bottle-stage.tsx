import type { CSSProperties } from "react";

/*
 * Фото над умовами акції — декоративний шар: кількість і подарунок написані текстом поруч.
 * Розміри в частках ширини сцени (cqw), тож зміна кількості рухає лише transform.
 */
const SIX = { src: "/images/promo/shist-butliv-800.v1.webp", width: 800, height: 553 };
const STARTER = { src: "/images/promo/nabir-760.v2.webp", width: 760, height: 624 };

const BASE_W = 62; // ширина групи, коли вона одна
/** Де стоять групи по 6 бутлів, коли їх 1, 2, 3 чи 4: [зліва, знизу]; перша група — найближча. */
const LAYOUTS: Array<{ width: number; at: Array<[number, number]> }> = [
  { width: BASE_W, at: [[20.5, 0]] },
  {
    width: 47,
    at: [
      [4, 5],
      [50, 5],
    ],
  },
  {
    width: 42,
    at: [
      [30, 0],
      [51.5, 15.5],
      [9.5, 15.5],
    ],
  },
  {
    width: 42,
    at: [
      [8, 0],
      [49, 0],
      [13, 15.5],
      [54, 15.5],
    ],
  },
];

/** Кожна група — 5 оплачених бутлів і один подарунковий з бантом. Нові групи з'являються разом із кількістю. */
export function PackStage({ groups }: { groups: number }) {
  const layout = LAYOUTS[Math.min(groups, LAYOUTS.length) - 1]!;
  return (
    <div className="ps-stage" aria-hidden="true">
      {LAYOUTS.map((_, i) => {
        const shown = i < layout.at.length;
        // прихована група чекає там, де з'явиться
        const place = shown ? layout : LAYOUTS[i]!;
        const [x, y] = place.at[i]!;
        return (
          // eslint-disable-next-line @next/next/no-img-element -- готовий webp потрібного розміру
          <img
            key={i}
            {...SIX}
            alt=""
            className="ps-group"
            data-shown={shown}
            style={
              {
                zIndex: LAYOUTS.length - i,
                width: `${BASE_W}cqw`,
                transform: `translate(${x}cqw, ${-y}cqw) scale(${place.width / BASE_W})`,
                "--delay": shown && i > 0 ? `${60 + i * 50}ms` : "0ms",
              } as CSSProperties
            }
          />
        );
      })}
    </div>
  );
}

/** Стартовий набір: два бутлі й помпа. */
export function StarterStage() {
  return (
    <div className="ps-stage" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- готовий webp потрібного розміру */}
      <img {...STARTER} alt="" className="ps-set" />
    </div>
  );
}
