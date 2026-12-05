/**
 * Власний набір лінійних іконок 24×24, штрих 1.5.
 * Іконки декоративні (aria-hidden): підпис завжди дає кнопка або текст поруч.
 */
const paths = {
  menu: ["M4 7h16", "M4 12h16", "M4 17h16"],
  close: ["M6 6l12 12", "M18 6L6 18"],
  cart: ["M5.5 8h13l-1.2 12H6.7L5.5 8z", "M9 8V7a3 3 0 0 1 6 0v1"],
  phone: ["M5 4h3l2 5-2.5 1.5a11 11 0 0 0 5 5L14 13l5 2v3a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2z"],
  plus: ["M12 5v14", "M5 12h14"],
  minus: ["M5 12h14"],
  arrowDown: ["M12 5v14", "M6 13l6 6 6-6"],
  truck: [
    "M3 6.5h11v10H3z",
    "M14 10h4l3 3.2v3.3h-7",
    "M9 17.5a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 0 1 3.6 0z",
    "M19 17.5a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 0 1 3.6 0z",
  ],
  home: ["M4 11l8-7 8 7v9H4z", "M10 20v-5h4v5"],
  cup: ["M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z", "M16 11h1.5a2.5 2.5 0 0 1 0 5H16", "M9 3v3", "M12 3v3"],
  office: [
    "M5 21V4h10v17",
    "M15 9h4v12",
    "M3 21h18",
    "M8 8h1",
    "M11 8h1",
    "M8 12h1",
    "M11 12h1",
    "M8 16h1",
    "M11 16h1",
  ],
  clock: ["M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z", "M12 7v5l3 2"],
  repeat: ["M17 3l3 3-3 3", "M4 11V9a3 3 0 0 1 3-3h13", "M7 21l-3-3 3-3", "M20 13v2a3 3 0 0 1-3 3H4"],
  card: ["M3 6h18v12H3z", "M3 10h18", "M7 15h3"],
  tag: ["M3 12V4h8l10 10-8 8z", "M8.5 7.5a1 1 0 1 1-2 0 1 1 0 0 1 2 0z"],
  shield: ["M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z", "M9 12l2 2 4-4"],
  drop: ["M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"],
  document: ["M7 3h7l5 5v13H7z", "M14 3v5h5", "M10 13h6", "M10 17h6"],
  telegram: ["M21 4L3 11l6 2 2 6 3-4 5 4z", "M9 13l8-6"],
  user: ["M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0z", "M4 21a8 8 0 0 1 16 0"],
  check: ["M5 12.5l4.5 4.5L19 7.5"],
  trash: ["M4 7h16", "M9 7V4h6v3", "M6 7l1 13h10l1-13", "M10 11v6", "M14 11v6"],
  chevronLeft: ["M15 5l-7 7 7 7"],
  sun: [
    "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z",
    "M12 2.5v2",
    "M12 19.5v2",
    "M4.6 4.6l1.4 1.4",
    "M18 18l1.4 1.4",
    "M2.5 12h2",
    "M19.5 12h2",
    "M4.6 19.4L6 18",
    "M18 6l1.4-1.4",
  ],
  moon: ["M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"],
} as const;

export type IconName = keyof typeof paths;

export function isIconName(value: string): value is IconName {
  return value in paths;
}

export function Icon({
  name,
  className = "size-6",
  strokeWidth = 1.5,
}: {
  name: IconName;
  className?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {paths[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
