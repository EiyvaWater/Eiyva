import type { ArticleCover as Cover } from "@/lib/content/articles";
import { articleImage, articleImageSrcSet } from "@/lib/content/article-images";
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

export function ArticleCover({
  cover,
  slug,
  className,
  size = "md",
  priority = false,
}: {
  cover: Cover;
  /** Якщо для статті є картинка (article-images.ts) — показуємо її замість іконки */
  slug?: string;
  className?: string;
  size?: "md" | "lg";
  priority?: boolean;
}) {
  const image = slug ? articleImage(slug) : undefined;
  if (image)
    return (
      // Блок задає розмір (aspect-ratio / висота з className), картинка заповнює його (object-cover).
      <div aria-hidden="true" className={cn("relative overflow-hidden bg-surface-2", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element -- готові файли 800/1672 px, без оптимізатора */}
        <img
          src={image}
          srcSet={articleImageSrcSet(slug!)}
          alt=""
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          decoding="async"
          sizes={
            size === "lg"
              ? "(min-width: 1024px) 1100px, calc(100vw - 40px)"
              : "(min-width: 1024px) 400px, (min-width: 640px) 50vw, calc(100vw - 40px)"
          }
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
      </div>
    );
  return (
    <div
      aria-hidden="true"
      className={cn("relative isolate overflow-hidden bg-gradient-to-br text-ice-0", TONES[cover], className)}
    >
      {/* мʼякі «хвилі» */}
      <svg
        viewBox="0 0 400 200"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 -z-10 h-2/3 w-full"
      >
        <path
          d="M0 120 C 80 90 160 150 240 120 S 360 90 400 110 V200 H0 Z"
          fill="currentColor"
          opacity="0.07"
        />
        <path
          d="M0 150 C 90 125 170 175 260 150 S 360 130 400 145 V200 H0 Z"
          fill="currentColor"
          opacity="0.08"
        />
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
