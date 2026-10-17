import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { getAnnouncement } from "@/lib/content";
import { safeHref } from "@/lib/content/markup";
import { localizePath } from "@/lib/routes";
import { cn } from "@/lib/cn";

/** Смужка-оголошення над шапкою (Контент → Оголошення в адмінці). Вимкнена — нічого не показує. */
export async function AnnouncementBar({ locale, moreLabel }: { locale: Locale; moreLabel: string }) {
  const a = await getAnnouncement(locale);
  if (!a) return null;
  const link = a.href ? safeHref(a.href) : null;
  const href =
    link && !link.external && link.href.startsWith("/") ? localizePath(locale, link.href) : link?.href;

  return (
    <div
      className={cn(
        "pt-[env(safe-area-inset-top)] text-center text-[0.9375rem] font-medium",
        a.tone === "warning" ? "bg-warning text-deep-950" : "bg-deep-900 text-ice-0",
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
