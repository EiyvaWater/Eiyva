import { useId } from "react";

/** Тимчасова ілюстрація бутля 19 л — до появи фото товару. */
export function BottleArt({ className, label }: { className?: string; label: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg
      viewBox="0 0 220 340"
      role={label ? "img" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      className={className}
    >
      <defs>
        <linearGradient id={`${uid}-water`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7fbfdf" />
          <stop offset="0.35" stopColor="#cfe5ef" />
          <stop offset="0.6" stopColor="#a9d6e8" />
          <stop offset="1" stopColor="#5fa6cf" />
        </linearGradient>
        <linearGradient id={`${uid}-neck`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#a9d6e8" />
          <stop offset="0.5" stopColor="#e7f2f7" />
          <stop offset="1" stopColor="#8cc6e2" />
        </linearGradient>
      </defs>

      {/* Тінь */}
      <ellipse cx="110" cy="330" rx="78" ry="7" fill="#082b47" opacity="0.12" />

      {/* Корпус */}
      <path
        d="M70 62 C70 82 30 92 30 120 L30 300 C30 316 42 324 58 324 L162 324 C178 324 190 316 190 300 L190 120 C190 92 150 82 150 62 Z"
        fill={`url(#${uid}-water)`}
      />
      {/* Ребра жорсткості */}
      <path d="M30 168 H190 M30 252 H190" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="3" />
      <path d="M30 172 H190 M30 256 H190" stroke="#1673b0" strokeOpacity="0.18" strokeWidth="2" />
      {/* Відблиск */}
      <path d="M52 128 C52 112 66 102 76 98 L76 300 C64 300 52 292 52 282 Z" fill="#ffffff" opacity="0.45" />

      {/* Етикетка */}
      <rect x="62" y="190" width="96" height="44" rx="6" fill="#ffffff" opacity="0.92" />
      <text
        x="110"
        y="216"
        textAnchor="middle"
        fontSize="15"
        fontWeight="650"
        fill="#0f5e94"
        fontFamily="var(--font-onest), sans-serif"
      >
        Eiyva
      </text>
      <text
        x="110"
        y="229"
        textAnchor="middle"
        fontSize="9"
        fill="#465565"
        fontFamily="var(--font-onest), sans-serif"
      >
        19 л
      </text>

      {/* Горловина і пробка */}
      <rect x="84" y="30" width="52" height="34" rx="4" fill={`url(#${uid}-neck)`} />
      <rect x="80" y="12" width="60" height="24" rx="5" fill="#0f5e94" />
      <rect x="80" y="30" width="60" height="5" fill="#0b4a78" />
    </svg>
  );
}
