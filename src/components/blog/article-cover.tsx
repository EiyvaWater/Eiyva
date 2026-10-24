import type { ArticleCover as Cover } from "@/lib/content/articles";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/ui/icon";

/** Обкладинка статті без фото: глибокий градієнт, хвилі й іконка теми. Кожна тема — свій відтінок. */
const TONES: Record<Cover, string> = {
  drop: "from-ocean-500 to-deep-900",
  home: "from-turquoise-600 to-deep-900",
  office: "from-ocean-700 to-deep-950",
  clock: "from-ocean-600 to-deep-900",
  tag: "from-turquoise-600 to-ocean-700",
  document: "from-deep-800 to-deep-950",
  repeat: "from-turquoise-600 to-deep-950",
  shield: "from-ocean-600 to-deep-950",
};

export function ArticleCover({ cover, className, size = "md" }: { cover: Cover; className?: string; size?: "md" | "lg" }) {
  return (
    <div
      aria-hidden="true"
      className={cn("relative isolate overflow-hidden bg-gradient-to-br text-ice-0", TONES[cover], className)}
    >
      {/* мʼякі «хвилі» */}
      <svg viewBox="0 0 400 200" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 -z-10 h-2/3 w-full">
        <path d="M0 120 C 80 90 160 150 240 120 S 360 90 400 110 V200 H0 Z" fill="currentColor" opacity="0.07" />
        <path d="M0 150 C 90 125 170 175 260 150 S 360 130 400 145 V200 H0 Z" fill="currentColor" opacity="0.08" />
      </svg>
      <div className="absolute -top-10 -right-10 -z-10 size-40 rounded-full bg-white/10 blur-2xl" />
      <div className="flex h-full items-center justify-center">
        <span
          className={cn(
            "flex items-center justify-center rounded-full bg-white/12 ring-1 ring-white/20 backdrop-blur-sm",
            size === "lg" ? "size-24" : "size-16",
          )}
        >
          <Icon name={cover} className={size === "lg" ? "size-11" : "size-8"} strokeWidth={1.6} />
        </span>
      </div>
    </div>
  );
}
