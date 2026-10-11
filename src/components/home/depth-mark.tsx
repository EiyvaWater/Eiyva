import { cn } from "@/lib/cn";

/** «40 м» → 40 (мінус, якщо є, теж розпізнається: «−40 м» → −40; індикатор бере модуль). */
function toMeters(value: string) {
  const n = Number(value.replace("−", "-").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

/**
 * Позначка глибини занурення (частина метафори історії, для скрінрідерів прихована).
 * data-depth — опорна точка для індикатора глибини (DepthGauge у dive.tsx).
 */
export function DepthMark({ value, className }: { value: string; className?: string }) {
  return (
    <p
      aria-hidden="true"
      data-depth={toMeters(value)}
      data-reveal=""
      className={cn("depth-mark flex items-center gap-3 text-sm font-medium tabular", className)}
    >
      <span className="depth-mark__line h-px w-10 bg-current opacity-60" />
      {value}
    </p>
  );
}
