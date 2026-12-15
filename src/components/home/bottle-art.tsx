import { useId } from "react";

const RIBS = [126, 142, 282, 298];
const KNURL = [88, 93, 98, 103, 108, 113, 118, 123, 128, 133];

/**
 * Ілюстрація бутля 19 л (синя, «варіант 2» — у кольорі 3D-бутля з першого екрана): форма справжнього бутля — купол, по два ребра зверху й знизу,
 * комір на горлі, рифлена кришка з язичком пломби, етикетка з назвою і справжнім логотипом.
 * Звичайний SVG — кілька кілобайт, різкий на будь-якому екрані, без 3D.
 * Попередні варіанти: мʼятний — _to_delete/bottle-art.mint.tsx.txt, найпростіший — _to_delete/bottle-art.v1.tsx.txt.
 */
export function BottleArt({ className, label }: { className?: string; label: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const body = `url(#${uid}-body)`;
  const neck = `url(#${uid}-neck)`;
  return (
    <svg
      viewBox="0 0 220 340"
      role={label ? "img" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      className={className}
    >
      <defs>
        <linearGradient id={`${uid}-body`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1f6fb8" />
          <stop offset="0.3" stopColor="#d6eefc" />
          <stop offset="0.55" stopColor="#6cb8ee" />
          <stop offset="0.85" stopColor="#3f97dc" />
          <stop offset="1" stopColor="#1f6fb8" />
        </linearGradient>
        <linearGradient id={`${uid}-neck`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7cc0ee" />
          <stop offset="0.5" stopColor="#e6f5fe" />
          <stop offset="1" stopColor="#7cc0ee" />
        </linearGradient>
        <linearGradient id={`${uid}-cap`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#072f70" />
          <stop offset="0.35" stopColor="#0a3f94" />
          <stop offset="0.55" stopColor="#ffffff" stopOpacity="0.35" />
          <stop offset="0.7" stopColor="#0a3f94" />
          <stop offset="1" stopColor="#072f70" />
        </linearGradient>
        <linearGradient id={`${uid}-label`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1c7fd0" />
          <stop offset="0.5" stopColor="#2fa3e6" />
          <stop offset="1" stopColor="#0f5fae" />
        </linearGradient>
        <linearGradient id={`${uid}-dome`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Тінь */}
      <ellipse cx="110" cy="331" rx="84" ry="6.5" fill="#0a3a6a" opacity="0.16" />

      {/* Корпус і світлий купол */}
      <path
        d="M90 62 C62 66 26 80 26 114 L26 304 Q26 326 48 327 L172 327 Q194 326 194 304 L194 114 C194 80 158 66 130 62 Z"
        fill={body}
      />
      <path
        d="M92 66 C72 70 44 82 40 104 C70 92 100 88 130 92 C150 94 168 98 180 104 C176 84 150 70 128 66 Z"
        fill={`url(#${uid}-dome)`}
      />

      {/* Ребра жорсткості: по два зверху й знизу */}
      {RIBS.map((y) => (
        <g key={y}>
          <rect x="23.5" y={y - 4} width="173" height="8" rx="4" fill={body} />
          <path d={`M30 ${y - 2.5} H190`} stroke="#e8f6ff" strokeOpacity="0.75" strokeWidth="1.6" />
          <path d={`M30 ${y + 3} H190`} stroke="#0f4d8a" strokeOpacity="0.28" strokeWidth="1.6" />
        </g>
      ))}

      {/* Етикетка з назвою і логотипом */}
      <rect x="26" y="162" width="168" height="104" fill={`url(#${uid}-label)`} />
      <rect x="26" y="162" width="168" height="104" fill={body} opacity="0.16" />
      <text
        x="110"
        y="200"
        textAnchor="middle"
        fontSize="19"
        fontWeight="700"
        fill="#ffffff"
        fontFamily="var(--font-inter), sans-serif"
      >
        Eiyva
      </text>
      <text
        x="110"
        y="215"
        textAnchor="middle"
        fontSize="9.5"
        fill="#d9f1ff"
        fontFamily="var(--font-inter), sans-serif"
      >
        19 л
      </text>
      <circle cx="110" cy="245" r="17.5" fill="#ffffff" opacity="0.95" />
      <image href="/images/logo-mark.v2.webp" x="95" y="230" width="30" height="30" />

      {/* Відблиски і край дна */}
      <path d="M44 118 C44 100 54 92 62 88 L62 304 C52 304 44 298 44 290 Z" fill="#ffffff" opacity="0.42" />
      <path d="M170 100 L176 106 L176 300 L170 304 Z" fill="#ffffff" opacity="0.3" />
      <path
        d="M30 316 Q34 324 48 325 L172 325 Q186 324 190 316"
        fill="none"
        stroke="#0f4d8a"
        strokeOpacity="0.25"
        strokeWidth="2"
      />

      {/* Комір, горло, пломба з язичком і рифлена кришка */}
      <rect x="76" y="56" width="68" height="8" rx="3" fill={neck} />
      <rect x="90" y="40" width="40" height="18" fill={neck} />
      <rect x="84" y="38" width="52" height="7" rx="2" fill="#0a3f94" />
      <rect x="128" y="39" width="16" height="4" rx="2" fill="#0a3f94" />
      <rect x="84" y="10" width="52" height="30" rx="5" fill={`url(#${uid}-cap)`} />
      {KNURL.map((x) => (
        <path key={x} d={`M${x} 15 V37`} stroke="#072f70" strokeOpacity="0.55" strokeWidth="1.4" />
      ))}
      <rect x="84" y="10" width="52" height="5" rx="2.5" fill="#072f70" opacity="0.6" />
    </svg>
  );
}
