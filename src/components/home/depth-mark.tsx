import { cn } from "@/lib/cn";

/** Позначка глибини занурення (частина метафори історії, для скрінрідерів прихована). */
export function DepthMark({ value, className }: { value: string; className?: string }) {
  return (
    <p aria-hidden="true" className={cn("flex items-center gap-3 text-sm font-medium tabular", className)}>
      <span className="h-px w-10 bg-current opacity-60" />
      {value}
    </p>
  );
}
