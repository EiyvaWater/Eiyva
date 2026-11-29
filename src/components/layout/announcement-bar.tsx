import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { getAnnouncement } from "@/lib/content";
import { safeHref } from "@/lib/content/markup";
import { localizePath } from "@/lib/routes";
import { cn } from "@/lib/cn";

/**
 * Смужка над шапкою. Є оголошення (Контент → Оголошення в адмінці) — показуємо його;
 * немає — фірмовий слоган тонкою бірюзовою смужкою (на головній з фільмом слоган не показуємо — картинка «без меж»).
 */
export async function AnnouncementBar({
  locale,
  moreLabel,
  tagline,
}: {
  locale: Locale;
  moreLabel: string;
  tagline?: string;
}) {
  const a = await getAnnouncement(locale);
  if (!a)
    return tagline ? (
      <div className="bx-tagline hidden bg-primary pt-[env(safe-area-inset-top)] text-center text-on-primary sm:block">
        <p className="container-page py-2.5 text-[0.6875rem] font-semibold tracking-[0.08em] uppercase sm:text-xs">
          {tagline}
        </p>
      </div>
    ) : null;
  const link = a.href ? safeHref(a.href) : null;
  const href =
    link && !link.external && link.href.startsWith("/") ? localizePath(locale, link.href) : link?.href;

  return (
    <div
      className={cn(
        "pt-[env(safe-area-inset-top)] text-center text-[0.9375rem] font-medium",
        a.tone === "warning" ? "bg-warning text-deep-950" : "bg-primary text-on-primary",
      )}
    >
      <p className="container-page py-2.5">
        {a.text}
        {href ? (
          <>
            {" "}
            {link?.external ? (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4"
              >
                {moreLabel}
              </a>
            ) : (
              <Link href={href} className="underline underline-offset-4">
                {moreLabel}
              </Link>
            )}
          </>
        ) : null}
      </p>
    </div>
  );
}
