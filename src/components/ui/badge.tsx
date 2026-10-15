import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon, type IconName } from "./icon";

type Tone = "neutral" | "info" | "success" | "warning" | "danger";

const tones: Record<Tone, string> = {
  neutral: "bg-surface-2 text-fg-muted",
  info: "bg-surface-2 text-link",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  danger: "bg-danger/10 text-danger",
};

/** Статус: завжди іконка + текст, а не лише колір. */
export function Badge({
  tone = "neutral",
  icon,
  children,
}: {
  tone?: Tone;
  icon?: IconName;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-sm font-medium",
        tones[tone],
      )}
    >
      {icon ? <Icon name={icon} className="size-4" strokeWidth={2} /> : null}
      {children}
    </span>
  );
}

/** Сірий прямокутник-заглушка на час завантаження. Розміри задаються класами — без стрибків верстки. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("animate-pulse rounded-card bg-surface-2/70", className)} />;
}

/**
 * Позначка «тут заглушка»: у режимі розробки обводиться пунктиром.
 * Обгорніть нею будь-який факт, який треба замінити реальними даними.
 */
export function Placeholder({ children, as: Tag = "span" }: { children: ReactNode; as?: "span" | "div" }) {
  return <Tag data-placeholder="">{children}</Tag>;
}
