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

/** Бутель на кулері (горловиною вниз): центр по x, верх y, ширина w, висота h. */
function CoolerBottle({ cx, y, w, h, g }: { cx: number; y: number; w: number; h: number; g: Grad }) {
  const x = cx - w / 2;
  return (
    <g>
      <path
        d={`M${x} ${y + 12} C${x} ${y} ${x + w} ${y} ${x + w} ${y + 12} L${x + w} ${y + h - 18} C${x + w} ${y + h - 8} ${x + w - 12} ${y + h - 4} ${x + w - 22} ${y + h} L${x + 22} ${y + h} C${x + 12} ${y + h - 4} ${x} ${y + h - 8} ${x} ${y + h - 18} Z`}
        fill={g.water}
      />
      {/* ребра бутля */}
      <path
        d={`M${x + 4} ${y + h * 0.35} H${x + w - 4}`}
        stroke="#ffffff"
        strokeOpacity="0.45"
        strokeWidth="3"
      />
      <path
        d={`M${x + 4} ${y + h * 0.62} H${x + w - 4}`}
        stroke="#ffffff"
        strokeOpacity="0.45"
        strokeWidth="3"
      />
      <path
        d={`M${x + w * 0.2} ${y + 14} L${x + w * 0.2} ${y + h - 20}`}
        stroke="#ffffff"
        strokeOpacity="0.6"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <rect x={cx - 16} y={y + h - 2} width="32" height="14" rx="3" fill="#0f5e94" />
    </g>
  );
}

/** Кран кулера: гарячий (червоний), холодний (синій) або кімнатний (сірий); lock — замок захисту від дітей. */
function Tap({
  x,
  y,
  kind,
  lock = false,
}: {
  x: number;
  y: number;
  kind: "hot" | "cold" | "room";
  lock?: boolean;
}) {
  const fill = { hot: "#c93c3c", cold: "#1673b0", room: "#8593a1" }[kind];
  return (
    <g>
      <rect x={x} y={y} width="12" height="19" rx="3" fill={fill} />
      <rect x={x + 3} y={y + 19} width="6" height="6" rx="1.5" fill={fill} opacity="0.8" />
      {lock ? (
        <g>
          <rect x={x - 1} y={y - 14} width="14" height="10" rx="2" fill="#f2b84b" />
          <path
            d={`M${x + 2} ${y - 14} V${y - 17} a4 4 0 0 1 8 0 V${y - 14}`}
            stroke="#f2b84b"
            strokeWidth="2"
            fill="none"
          />
        </g>
      ) : null}
    </g>
  );
}

/** Біла панель із рельєфом-ромбами (передня кришка кулерів CLOVER). */
function Diamonds({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const step = 12;
  const lines: ReactNode[] = [];
  for (let d = -h; d < w; d += step) {
    lines.push(<path key={`a${d}`} d={`M${x + d} ${y + h} L${x + d + h} ${y}`} />);
    lines.push(<path key={`b${d}`} d={`M${x + d} ${y} L${x + d + h} ${y + h}`} />);
  }
  return (
    <g stroke="#c9d5dd" strokeWidth="0.8" opacity="0.7">
      <clipPath id={`dm-${x}-${y}-${w}-${h}`}>
        <rect x={x} y={y} width={w} height={h} rx="6" />
      </clipPath>
      <g clipPath={`url(#dm-${x}-${y}-${w}-${h})`}>{lines}</g>
    </g>
  );
}

/** Корпус настільного кулера CLOVER LB-TWB: білий верх із ромбами, чорний низ, крани й піддон. */
function CoolerDeskBody({ g, cold }: { g: Grad; cold: boolean }) {
  return (
    <g>
      <rect x="54" y="140" width="112" height="78" rx="10" fill={g.white} />
      <Diamonds x={54} y={140} w={112} h={78} />
      <rect x="96" y="160" width="28" height="7" rx="2" fill="#ffffff" stroke="#dfe7ec" />
      <circle cx="100" cy="190" r="3" fill="#c93c3c" />
      <circle cx="110" cy="190" r="3" fill="#d4a017" />
      {cold ? <circle cx="120" cy="190" r="3" fill="#1a8f62" /> : null}
      <path
        d="M54 212 L166 212 L166 318 C166 322 162 324 158 324 L62 324 C58 324 54 322 54 318 Z"
        fill="#20272f"
      />
      <rect x="70" y="222" width="80" height="22" rx="3" fill="#2f3944" />
      <Tap x={80} y={238} kind="hot" />
      <Tap x={128} y={238} kind={cold ? "cold" : "room"} />
      <rect x="104" y="276" width="12" height="12" rx="1" fill="#d4a017" />
      <rect x="60" y="300" width="100" height="12" rx="3" fill="#2f3944" />
    </g>
  );
}

/** Корпус підлогового кулера CLOVER LB-LWB 5X88: білий, верх із ромбами, чорна ніша кранів, шафка. */
function CoolerFloorBody({ g, vents = false }: { g: Grad; vents?: boolean }) {
  return (
    <g>
      <rect x="62" y="96" width="96" height="226" rx="8" fill={g.white} />
      <rect x="62" y="96" width="96" height="50" rx="8" fill="#ffffff" />
      <Diamonds x={62} y={96} w={96} h={50} />
      {[0, 1, 2].map((k) => (
        <circle key={k} cx={98 + k * 12} cy={132} r="2.6" fill={["#c93c3c", "#d4a017", "#1a8f62"][k]} />
      ))}
      <rect x="66" y="146" width="88" height="62" fill="#20272f" />
      <Tap x={82} y={156} kind="hot" />
      <Tap x={124} y={156} kind="cold" />
      <rect x="106" y="188" width="8" height="8" rx="1" fill="#d4a017" />
      <rect x="66" y="204" width="88" height="6" rx="2" fill="#2f3944" />
      {/* шафка */}
      <rect x="70" y="216" width="80" height="98" rx="4" fill="#eef2f5" stroke="#dfe7ec" />
      <rect x="140" y="252" width="4" height="22" rx="2" fill="#8593a1" />
      {vents
        ? [0, 1, 2, 3, 4, 5].map((r) => (
            <rect key={r} x="150" y={150 + r * 7} width="6" height="3" rx="1" fill="#8593a1" opacity="0.7" />
          ))
        : null}
      <rect x="70" y="320" width="8" height="8" rx="2" fill="#20272f" />
      <rect x="142" y="320" width="8" height="8" rx="2" fill="#20272f" />
    </g>
  );
}

/** Горловина бутля знизу кадру (для помп). */
function BottleNeck({ g }: { g: Grad }) {
  return (
    <path
      d="M60 330 L60 300 C60 280 84 272 84 256 L136 256 C136 272 160 280 160 300 L160 330 Z"
      fill={g.water}
      opacity="0.8"
    />
  );
}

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
  // ручна помпа (CLOVER M4): блакитна кришка, білий корпус, блакитна основа з коротким носиком
  pumpManual: (g) => (
    <g>
      <BottleNeck g={g} />
      <rect x="84" y="226" width="52" height="36" rx="6" fill="#7fb2df" />
      <path d="M62 196 L158 196 L152 230 L68 230 Z" fill="#8cbce6" />
      <rect x="64" y="122" width="92" height="78" rx="10" fill={g.white} />
      <rect x="64" y="190" width="92" height="10" rx="3" fill="#ffffff" stroke="#dfe7ec" />
      <rect x="78" y="72" width="64" height="56" rx="12" fill="#8cbce6" />
      <rect x="84" y="78" width="12" height="44" rx="6" fill="#ffffff" opacity="0.35" />
      {/* носик */}
      <path d="M150 210 L176 216 L190 238 L182 244 L170 226 L150 222 Z" fill="#8cbce6" />
      <rect x="176" y="238" width="16" height="10" rx="3" fill="#ffffff" stroke="#c9d5dd" />
      <path d="M74 132 L74 186" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" opacity="0.9" />
    </g>
  ),
  // електрична помпа CLOVER K7, біла: капсула, чорна вертикальна вставка, чорний низ, сталевий носик
  pumpElectric: (g) => (
    <g>
      <BottleNeck g={g} />
      <path d="M66 238 L66 132 C66 92 154 92 154 132 L154 238 Z" fill={g.white} />
      <rect x="66" y="218" width="88" height="28" rx="6" fill="#20272f" />
      <ellipse cx="110" cy="106" rx="30" ry="7" fill="#c9d5dd" />
      <circle cx="110" cy="106" r="4" fill="#c93c3c" />
      <path d="M84 150 C84 140 104 140 104 150 L104 222 L84 222 Z" fill="#20272f" />
      <circle cx="94" cy="166" r="5" fill="none" stroke="#1673b0" strokeWidth="2" />
      {/* сталевий носик */}
      <path
        d="M100 196 L56 196 C44 196 40 204 40 214 L40 236"
        stroke="#9aa6b0"
        strokeWidth="7"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="102" cy="196" r="8" fill="#ffffff" stroke="#c9d5dd" strokeWidth="2" />
      <path d="M140 124 L140 210" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" opacity="0.7" />
    </g>
  ),
  // та сама K7 у чорному корпусі: біла вставка й білий низ
  pumpElectricBlack: (g) => (
    <g>
      <BottleNeck g={g} />
      <path d="M66 238 L66 132 C66 92 154 92 154 132 L154 238 Z" fill={g.dark} />
      <rect x="66" y="218" width="88" height="28" rx="6" fill="#eef2f5" />
      <ellipse cx="110" cy="106" rx="30" ry="7" fill="#c9d5dd" />
      <circle cx="110" cy="106" r="4" fill="#c93c3c" />
      <path d="M84 150 C84 140 104 140 104 150 L104 222 L84 222 Z" fill="#f4f7f9" />
      <circle cx="94" cy="166" r="5" fill="none" stroke="#1673b0" strokeWidth="2" />
      <path
        d="M100 196 L56 196 C44 196 40 204 40 214 L40 236"
        stroke="#9aa6b0"
        strokeWidth="7"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="102" cy="196" r="8" fill="#ffffff" stroke="#c9d5dd" strokeWidth="2" />
      <path d="M140 124 L140 210" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" opacity="0.18" />
    </g>
  ),
  // ручна помпа з краником (Лілу «Максимум-Еліт»): синя кришка, білий корпус, довга трубка з білим важелем
  pumpManualTap: (g) => (
    <g>
      <BottleNeck g={g} />
      <rect x="80" y="232" width="60" height="26" rx="5" fill="#2f6fd6" />
      <path d="M74 236 L146 236 M80 246 L140 246" stroke="#1d5bbf" strokeWidth="3" />
      <path d="M70 202 L150 202 L144 234 L76 234 Z" fill="#2f6fd6" />
      <rect x="70" y="124" width="80" height="82" rx="10" fill={g.white} />
      <rect x="82" y="74" width="56" height="56" rx="14" fill="#3b7ee6" />
      <rect x="88" y="80" width="11" height="44" rx="5" fill="#ffffff" opacity="0.35" />
      {/* трубка й краник */}
      <path d="M72 214 L28 214" stroke="#2f6fd6" strokeWidth="7" strokeLinecap="round" />
      <path d="M30 210 L16 240" stroke="#2f6fd6" strokeWidth="8" strokeLinecap="round" />
      <path d="M26 206 L50 192 L54 198 L32 212 Z" fill="#ffffff" stroke="#c9d5dd" />
      <path d="M80 134 L80 196" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" opacity="0.9" />
    </g>
  ),
  // CLOVER K20: білий циліндр, чорний верх із кнопками, довгий чорний важіль-носик
  pumpElectricDual: (g) => (
    <g>
      <BottleNeck g={g} />
      {/* 1) біла «товщина» й окантовка лопаті — під корпусом: корпус далі їх перекриває,
          тож біле видно лише там, де лопать виступає за помпу */}
      <g transform="translate(108 124) rotate(152)">
        <rect x="-4" y="-10" width="86" height="20" rx="10" fill="#e6ecf0" transform="translate(2 -5)" />
        <rect
          x="-4"
          y="-10"
          width="86"
          height="20"
          rx="10"
          fill="#ffffff"
          stroke="#ffffff"
          strokeWidth="2.5"
        />
      </g>
      {/* 2) корпус-циліндр точно над горлом бутля (центр 110), знизу — чорний обідок */}
      <path d="M72 124 L72 244 C72 252 148 252 148 244 L148 124 Z" fill={g.white} />
      <path d="M74 240 C74 250 146 250 146 240 L146 248 C146 256 74 256 74 248 Z" fill="#20272f" />
      <path d="M138 146 L138 232" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" opacity="0.8" />
      <circle cx="122" cy="206" r="5" fill="none" stroke="#1673b0" strokeWidth="2" />
      {/* верх (трохи згори): білий борт і чорна панель */}
      <ellipse cx="110" cy="124" rx="38" ry="15" fill="#f4f7f9" stroke="#dfe7ec" />
      <ellipse cx="112" cy="123" rx="31" ry="11" fill="#20272f" />
      {/* 3) чорна верхня поверхня лопаті — поверх усього, без білого краю */}
      <g transform="translate(108 124) rotate(152)">
        <rect x="-4" y="-10" width="86" height="20" rx="10" fill="#20272f" />
        <path d="M10 -3 L72 -3" stroke="#3b4754" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <ellipse cx="38" cy="166" rx="2.5" ry="1.2" fill="#c9d5dd" />
      {/* кнопки на панелі */}
      <circle cx="125" cy="119" r="3.6" fill="none" stroke="#c9d5dd" strokeWidth="1.3" />
      <circle cx="136" cy="125" r="3.6" fill="none" stroke="#c9d5dd" strokeWidth="1.3" />
    </g>
  ),
  // CLOVER K3: біла «котушка» на бутлі, широкий диск зверху з панеллю, високий сталевий носик-гусак
  pumpDesk: (g) => (
    <g>
      {/* основа-«пісочний годинник» */}
      <path
        d="M56 324 C56 298 82 292 82 274 C82 262 74 256 74 248 L146 248 C146 256 138 262 138 274 C138 292 164 298 164 324 Z"
        fill={g.white}
      />
      <ellipse cx="110" cy="324" rx="54" ry="6" fill="#dfe7ec" />
      <path d="M79 266 Q110 276 141 266" stroke="#20272f" strokeWidth="4" fill="none" strokeLinecap="round" />
      <rect x="78" y="232" width="64" height="18" rx="4" fill={g.white} />
      {/* широкий диск з кришкою */}
      <path d="M28 204 L28 220 C28 244 192 244 192 220 L192 204 Z" fill={g.white} />
      <ellipse cx="110" cy="204" rx="82" ry="22" fill="#ffffff" stroke="#dfe7ec" />
      <ellipse cx="104" cy="201" rx="56" ry="13" fill="#f3f7fa" stroke="#e1e8ee" />
      {/* сенсорна панель спереду */}
      <path
        d="M42 218 C42 213 46 211 52 211 L86 214 C93 215 93 225 86 226 L52 226 C46 226 42 223 42 218 Z"
        fill="#20272f"
      />
      <circle cx="58" cy="218.5" r="3.5" fill="none" stroke="#ffffff" strokeWidth="1.3" />
      <circle cx="70" cy="218.5" r="1.3" fill="#ffffff" />
      <rect x="64" y="236" width="6" height="3" rx="1" fill="#20272f" />
      {/* гусак: з кришки вгору й дугою ліворуч, вихід донизу над диском */}
      <ellipse cx="156" cy="196" rx="8" ry="4" fill="#eef2f5" stroke="#d3dce3" />
      <path
        d="M156 195 L156 72 C156 40 112 40 112 72 L112 88"
        stroke="#8f9ba5"
        strokeWidth="7"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M154 190 L154 74 C154 48 120 46 115 66"
        stroke="#e9eef2"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
    </g>
  ),
  // настільний кулер CLOVER LB-TWB 5T88: білий верх із ромбами, чорний низ, гарячий і кімнатний крани
  coolerDesk: (g) => (
    <g>
      <CoolerBottle cx={110} y={20} w={78} h={112} g={g} />
      <CoolerDeskBody g={g} cold={false} />
    </g>
  ),
  // настільний кулер з охолодженням (0,5-5T88): той самий корпус, гарячий і холодний крани
  coolerDeskCold: (g) => (
    <g>
      <CoolerBottle cx={110} y={20} w={78} h={112} g={g} />
      <CoolerDeskBody g={g} cold />
    </g>
  ),
  // підлоговий CLOVER LB-LWB 0,5-5X88: білий корпус, верх із ромбами, чорна ніша кранів, шафка
  coolerFloor: (g) => (
    <g>
      <CoolerBottle cx={110} y={4} w={62} h={86} g={g} />
      <CoolerFloorBody g={g} />
    </g>
  ),
  // підлоговий з компресором (1,5-5X88): той самий корпус + решітки збоку
  coolerFloorCompressor: (g) => (
    <g>
      <CoolerBottle cx={110} y={4} w={62} h={86} g={g} />
      <CoolerFloorBody g={g} vents />
    </g>
  ),
  // високий CLOVER LB-LWB 1,5-5X77: білий корпус, чорна панель зверху, білі крани, захист від дітей
  coolerFloorTall: (g) => (
    <g>
      <CoolerBottle cx={110} y={2} w={58} h={78} g={g} />
      <rect x="64" y="92" width="92" height="230" rx="8" fill={g.white} />
      <rect x="64" y="92" width="92" height="44" rx="8" fill="#20272f" />
      {[0, 1, 2].map((k) => (
        <circle key={k} cx={96 + k * 14} cy={124} r="3" fill="#a7bcc9" />
      ))}
      <rect x="74" y="136" width="72" height="62" fill="#f4f7f9" />
      <Tap x={86} y={148} kind="hot" lock />
      <Tap x={122} y={148} kind="cold" />
      <rect x="108" y="184" width="6" height="6" rx="1" fill="#d4a017" />
      <rect x="66" y="200" width="88" height="6" fill="#dfe7ec" />
      {[0, 1, 2, 3, 4, 5].map((r) => (
        <rect key={r} x="146" y={150 + r * 7} width="6" height="3" rx="1" fill="#8593a1" opacity="0.7" />
      ))}
      <rect x="72" y="320" width="8" height="8" rx="2" fill="#20272f" />
      <rect x="140" y="320" width="8" height="8" rx="2" fill="#20272f" />
    </g>
  ),
  // ручка для перенесення: верх бутля з ручкою на горловині
  handle: (g) => (
    <g>
      <path
        d="M30 330 L30 230 C30 196 78 186 86 170 L86 150 L134 150 L134 170 C142 186 190 196 190 230 L190 330 Z"
        fill={g.water}
      />
      <path d="M48 230 L48 324" stroke="#ffffff" strokeOpacity="0.6" strokeWidth="7" strokeLinecap="round" />
      <path d="M36 262 H184" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="3" />
      <rect x="88" y="134" width="44" height="18" rx="4" fill="#0f5e94" />
      {/* кільце на горловині + ручка */}
      <rect x="80" y="150" width="60" height="14" rx="7" fill="#1673b0" />
      <path
        d="M84 156 C60 120 60 70 110 62 C160 70 160 120 136 156"
        stroke="#1673b0"
        strokeWidth="16"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M92 84 C100 76 120 76 128 84"
        stroke="#ffffff"
        strokeOpacity="0.5"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
    </g>
  ),
};
