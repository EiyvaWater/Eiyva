"use client";

import { cn } from "@/lib/cn";
import { Icon } from "./icon";

type Props = {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  label: string;
  decreaseLabel: string;
  increaseLabel: string;
  className?: string;
};

/** Вибір кількості: великі кнопки − / + (44 px) і значення, яке озвучується скрінрідером. */
export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = 99,
  label,
  decreaseLabel,
  increaseLabel,
  className,
}: Props) {
  const btn =
    "inline-flex size-11 items-center justify-center rounded-full text-link transition-[background-color,transform] " +
    "duration-150 active:scale-[0.92] hover:bg-surface-2 disabled:opacity-35 disabled:pointer-events-none";

  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-surface p-1 ring-1 ring-inset ring-line",
        className,
      )}
    >
      <button
        type="button"
        className={btn}
        aria-label={decreaseLabel}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
      >
        <Icon name="minus" className="size-5" strokeWidth={2} />
      </button>
      <output aria-live="polite" className="tabular min-w-10 text-center text-xl font-semibold">
        {value}
      </output>
      <button
        type="button"
        className={btn}
        aria-label={increaseLabel}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
      >
        <Icon name="plus" className="size-5" strokeWidth={2} />
      </button>
    </div>
  );
}
