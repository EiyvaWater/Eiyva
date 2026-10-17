import { useId, type ReactNode } from "react";
import type { ProductArtKind } from "@/lib/catalog";
import { BottleArt } from "@/components/home/bottle-art";

/**
 * Тимчасові ілюстрації товарів (SVG), поки немає фото. Однакове полотно 220×340 — картки рівні.
 * Кольори фіксовані (не залежать від теми): ілюстрація лежить на світлій «підкладці» картки.
 */
export function ProductArt({
  kind,
  label,
  className,
}: {
  kind: ProductArtKind;
  label: string;
  className?: string;
}) {
  // унікальні id градієнтів: на сторінці може бути кілька ілюстрацій (зокрема в прихованій шторці кошика)
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  if (kind === "bottle19") return <BottleArt label={label} className={className} />;
  const g: Grad = { water: `url(#${uid}-water)`, white: `url(#${uid}-white)`, dark: `url(#${uid}-dark)` };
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
          <stop offset="0.4" stopColor="#d6ebf3" />
          <stop offset="1" stopColor="#5fa6cf" />
        </linearGradient>
        <linearGradient id={`${uid}-white`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#dfe7ec" />
          <stop offset="0.45" stopColor="#ffffff" />
          <stop offset="1" stopColor="#c9d5dd" />
        </linearGradient>
        <linearGradient id={`${uid}-dark`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3b4754" />
          <stop offset="0.5" stopColor="#5d6b79" />
          <stop offset="1" stopColor="#2b3540" />
        </linearGradient>
      </defs>
      <ellipse cx="110" cy="330" rx="80" ry="7" fill="#082b47" opacity="0.12" />
      {ART[kind](g)}
    </svg>
  );
}

function SmallBottle({
  x,
  y,
  w,
  h,
  label,
  fill,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
  fill: string;
}) {
  const neck = w * 0.32;
  return (
    <g>
      <rect x={x + (w - neck) / 2} y={y} width={neck} height={h * 0.08} rx="2" fill="#0f5e94" />
      <path
        d={`M${x + (w - neck) / 2} ${y + h * 0.08} L${x + (w - neck) / 2} ${y + h * 0.16} Q${x} ${y + h * 0.22} ${x} ${y + h * 0.34} L${x} ${y + h - 6} Q${x} ${y + h} ${x + 6} ${y + h} L${x + w - 6} ${y + h} Q${x + w} ${y + h} ${x + w} ${y + h - 6} L${x + w} ${y + h * 0.34} Q${x + w} ${y + h * 0.22} ${x + (w + neck) / 2} ${y + h * 0.16} L${x + (w + neck) / 2} ${y + h * 0.08} Z`}
        fill={fill}
      />
      <rect
        x={x + w * 0.12}
        y={y + h * 0.5}
        width={w * 0.76}
        height={h * 0.18}
        rx="3"
        fill="#ffffff"
        opacity="0.9"
      />
      {label ? (
        <text
          x={x + w / 2}
          y={y + h * 0.62}
          textAnchor="middle"
          fontSize={Math.max(7, w * 0.2)}
          fontWeight="650"
          fill="#0f5e94"
          fontFamily="var(--font-onest), sans-serif"
        >
          {label}
        </text>
      ) : null}
      <path
        d={`M${x + w * 0.18} ${y + h * 0.36} L${x + w * 0.18} ${y + h * 0.9}`}
        stroke="#ffffff"
        strokeOpacity="0.55"
        strokeWidth={Math.max(2, w * 0.06)}
        strokeLinecap="round"
      />
    </g>
  );
}

type Grad = { water: string; white: string; dark: string };

const ART: Record<Exclude<ProductArtKind, "bottle19">, (g: Grad) => ReactNode> = {
  bottle6: (g) => (
    <g>
      <SmallBottle x={50} y={60} w={120} h={265} label="Eiyva" fill={g.water} />
      {/* ручка */}
      <path
        d="M128 92 C150 92 156 120 150 140"
        stroke="#0f5e94"
        strokeWidth="9"
        fill="none"
        strokeLinecap="round"
      />
    </g>
  ),
  pack15: (g) => (
    <g>
      <SmallBottle x={34} y={86} w={46} h={222} label="Eiyva" fill={g.water} />
      <SmallBottle x={87} y={86} w={46} h={222} label="Eiyva" fill={g.water} />
      <SmallBottle x={140} y={86} w={46} h={222} label="Eiyva" fill={g.water} />
      <rect x="26" y="230" width="168" height="94" rx="8" fill="#0f5e94" opacity="0.18" />
      <rect x="26" y="230" width="168" height="10" rx="4" fill="#0f5e94" opacity="0.35" />
    </g>
  ),
  pack05: (g) => (
    <g>
      {[0, 1, 2, 3].map((i) => (
        <SmallBottle
          key={i}
          x={30 + i * 41}
          y={150}
          w={35}
          h={160}
          label={i === 1 ? "Eiyva" : undefined}
          fill={g.water}
        />
      ))}
      <rect x="22" y="250" width="176" height="74" rx="8" fill="#0f5e94" opacity="0.18" />
      <rect x="22" y="250" width="176" height="10" rx="4" fill="#0f5e94" opacity="0.35" />
    </g>
  ),
  pumpManual: (g) => (
    <g>
      {/* горловина бутля */}
      <path
        d="M60 330 L60 300 C60 280 84 272 84 256 L136 256 C136 272 160 280 160 300 L160 330 Z"
        fill={g.water}
        opacity="0.8"
      />
      {/* помпа */}
      <rect x="78" y="226" width="64" height="34" rx="6" fill={g.white} />
      <path d="M70 150 C70 112 150 112 150 150 L150 226 L70 226 Z" fill={g.white} />
      <ellipse cx="110" cy="134" rx="26" ry="10" fill="#0f5e94" opacity="0.9" />
      {/* носик */}
      <path
        d="M140 172 L190 172 C196 172 198 178 196 184 L190 196 L180 196 L184 184 L140 184 Z"
        fill={g.white}
        stroke="#c9d5dd"
      />
      <path d="M85 160 L85 214" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" opacity="0.8" />
    </g>
  ),
  pumpElectric: (g) => (
    <g>
      <path
        d="M60 330 L60 300 C60 280 84 272 84 256 L136 256 C136 272 160 280 160 300 L160 330 Z"
        fill={g.water}
        opacity="0.8"
      />
      <rect x="70" y="120" width="80" height="140" rx="22" fill={g.white} />
      <circle cx="110" cy="152" r="13" fill="#0f5e94" />
      <circle cx="110" cy="152" r="5" fill="#a9d6e8" />
      <rect x="96" y="232" width="28" height="6" rx="3" fill="#3cc8c2" />
      <path
        d="M150 140 C176 140 188 150 188 170 L188 186 L178 186 L178 172 C178 160 170 154 150 154 Z"
        fill={g.white}
        stroke="#c9d5dd"
      />
      <path d="M84 134 L84 238" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" opacity="0.8" />
    </g>
  ),
  coolerDesk: (g) => (
    <g>
      {/* бутель зверху */}
      <path
        d="M72 36 C72 22 148 22 148 36 L148 112 C148 124 136 128 126 132 L94 132 C84 128 72 124 72 112 Z"
        fill={g.water}
      />
      <rect x="92" y="128" width="36" height="16" rx="3" fill="#0f5e94" />
      {/* корпус */}
      <rect x="54" y="142" width="112" height="182" rx="14" fill={g.white} />
      <rect x="70" y="182" width="80" height="58" rx="8" fill="#e7f2f7" />
      <rect x="82" y="190" width="12" height="18" rx="3" fill="#c93c3c" />
      <rect x="126" y="190" width="12" height="18" rx="3" fill="#1673b0" />
      <rect x="66" y="270" width="88" height="10" rx="5" fill="#c9d5dd" />
    </g>
  ),
  coolerFloor: (g) => (
    <g>
      <path
        d="M78 14 C78 4 142 4 142 14 L142 78 C142 88 132 92 124 95 L96 95 C88 92 78 88 78 78 Z"
        fill={g.water}
      />
      <rect x="94" y="92" width="32" height="14" rx="3" fill="#0f5e94" />
      <rect x="60" y="104" width="100" height="220" rx="12" fill={g.white} />
      <rect x="72" y="130" width="76" height="62" rx="8" fill="#e7f2f7" />
      <rect x="84" y="138" width="11" height="18" rx="3" fill="#c93c3c" />
      <rect x="125" y="138" width="11" height="18" rx="3" fill="#1673b0" />
      <rect x="78" y="182" width="64" height="6" rx="3" fill="#c9d5dd" />
      <rect x="72" y="210" width="76" height="98" rx="6" fill="#dfe7ec" />
      <rect x="140" y="250" width="4" height="22" rx="2" fill="#8593a1" />
    </g>
  ),
};
