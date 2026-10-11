"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { locales, type Locale } from "@/i18n/config";
import { localizePath, splitLocale } from "@/lib/routes";
import { cn } from "@/lib/cn";

type Labels = Record<Locale, { short: string; name: string }>;

/** Перемикач UA / RU: веде на ту саму сторінку іншою мовою. */
export function LanguageSwitcher({
  current,
  labels,
  groupLabel,
  onNavigate,
  className,
}: {
  current: Locale;
  labels: Labels;
  groupLabel: string;
  onNavigate?: () => void;
  className?: string;
}) {
  const pathname = usePathname();
  const { path } = splitLocale(pathname);

  return (
    <nav aria-label={groupLabel} className={cn("flex items-center rounded-full bg-fg/5 p-1", className)}>
      {locales.map((locale) => {
        const active = locale === current;
        return (
          <Link
            key={locale}
            href={localizePath(locale, path)}
            hrefLang={locale}
            lang={locale}
            aria-current={active ? "true" : undefined}
            title={labels[locale].name}
            onClick={onNavigate}
            className={cn(
              // на телефоні (у шторці меню) — 44 px під палець, у шапці комп'ютера — компактніше
              "inline-flex h-11 min-w-11 items-center justify-center rounded-full px-3 text-sm font-semibold transition-colors lg:h-9",
              active ? "bg-surface text-fg shadow-soft" : "text-fg-muted hover:text-fg",
            )}
          >
            {labels[locale].short}
          </Link>
        );
      })}
    </nav>
  );
}
