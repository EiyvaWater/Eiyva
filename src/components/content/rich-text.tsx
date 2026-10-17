import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import { parseMarkup, type Inline } from "@/lib/content/markup";
import { localizePath } from "@/lib/routes";
import { cn } from "@/lib/cn";

/**
 * Текст з адмінки (проста розмітка) → React. Жодного dangerouslySetInnerHTML: усе виводиться як текст,
 * а посилання проходять перевірку адреси (lib/content/markup.ts).
 * Внутрішні посилання «/katalog» на російській версії ведуть на «/ru/katalog».
 */
export function RichText({
  source,
  locale,
  className,
  tone = "default",
}: {
  source: string;
  locale: Locale;
  className?: string;
  tone?: "default" | "compact";
}) {
  const blocks = parseMarkup(source);
  const inline = (nodes: Inline[]): ReactNode =>
    nodes.map((n, i) => {
      if (n.type === "text") return <Fragment key={i}>{n.text}</Fragment>;
      if (n.type === "br") return <br key={i} />;
      if (n.type === "strong")
        return (
          <strong key={i} className="font-semibold text-fg">
            {inline(n.children)}
          </strong>
        );
      const linkClass = "font-medium text-link underline underline-offset-4 hover:no-underline";
      if (n.external)
        return (
          <a key={i} href={n.href} target="_blank" rel="noopener noreferrer nofollow" className={linkClass}>
            {inline(n.children)}
          </a>
        );
      if (n.href.startsWith("/") && !n.href.startsWith("/api/"))
        return (
          <Link key={i} href={localizePath(locale, n.href)} className={linkClass}>
            {inline(n.children)}
          </Link>
        );
      return (
        <a key={i} href={n.href} className={linkClass}>
          {inline(n.children)}
        </a>
      );
    });

  const gap = tone === "compact" ? "mt-3" : "mt-5";
  return (
    <div className={cn("text-[1.0625rem] leading-relaxed text-fg-muted", className)}>
      {blocks.map((b, i) => {
        const first = i === 0 ? "mt-0" : "";
        switch (b.type) {
          case "h2":
            return (
              <h2 key={i} className={cn("mt-10 text-h3 text-fg", first)}>
                {inline(b.children)}
              </h2>
            );
          case "h3":
            return (
              <h3 key={i} className={cn("mt-8 text-lg font-semibold text-fg", first)}>
                {inline(b.children)}
              </h3>
            );
          case "p":
            return (
              <p key={i} className={cn(gap, first)}>
                {inline(b.children)}
              </p>
            );
          case "ul":
            return (
              <ul key={i} className={cn(gap, "grid list-disc gap-2 pl-6 marker:text-accent", first)}>
                {b.items.map((item, j) => (
                  <li key={j}>{inline(item)}</li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={i} className={cn(gap, "grid list-decimal gap-2 pl-6 marker:text-fg-subtle", first)}>
                {b.items.map((item, j) => (
                  <li key={j}>{inline(item)}</li>
                ))}
              </ol>
            );
        }
      })}
    </div>
  );
}
