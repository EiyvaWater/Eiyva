"use client";

import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { locales, type Locale } from "@/i18n/config";
import { localizePath, splitLocale } from "@/lib/routes";
import { cn } from "@/lib/cn";

type Labels = Record<Locale, { short: string; name: string }>;

type Props = {
  current: Locale;
  labels: Labels;
  groupLabel: string;
  onNavigate?: () => void;
  className?: string;
};

/**
 * Перемикач UA / RU: веде на ту саму сторінку іншою мовою.
 * Адреса сторінки відома лише в браузері, тож на сторінках із динамічною адресою (наприклад, /zamovlennia/…)
 * спершу показуємо посилання на головні сторінки мов, а після завантаження — на поточну сторінку.
 *
 * Звичайне посилання <a>, а не <Link>: мова — це інший кореневий шаблон (<html lang>). Перехід без
 * перезавантаження перемальовує <html> у браузері й губить тему, яку ставить скрипт у <head>.
 */
export function LanguageSwitcher(props: Props) {
  return (
    <Suspense fallback={<Links {...props} path="/" />}>
      <PathAwareLinks {...props} />
    </Suspense>
  );
}

function PathAwareLinks(props: Props) {
  const { path } = splitLocale(usePathname());
  return <Links {...props} path={path} />;
}

function Links({ current, labels, groupLabel, onNavigate, className, path }: Props & { path: string }) {
  return (
    <nav aria-label={groupLabel} className={cn("flex items-center rounded-full bg-fg/5 p-1", className)}>
      {locales.map((locale) => {
        const active = locale === current;
        return (
          <a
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
          </a>
        );
      })}
    </nav>
  );
}
