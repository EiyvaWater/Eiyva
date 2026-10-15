"use client";

import Link from "next/link";
import { useState } from "react";
import type { Locale } from "@/i18n/config";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { Sheet } from "@/components/ui/sheet";
import { LanguageSwitcher } from "./language-switcher";
import type { NavItem } from "./types";

type Props = {
  locale: Locale;
  primary: NavItem[];
  secondary: NavItem[];
  orderHref: string;
  phone: { href: string; display: string };
  languageLabels: Record<Locale, { short: string; name: string }>;
  labels: {
    openMenu: string;
    closeMenu: string;
    menuTitle: string;
    order: string;
    call: string;
    language: string;
    primaryNav: string;
  };
};

/** Бургер-меню для телефона: шторка знизу, до всіх пунктів легко дотягнутися пальцем. */
export function MobileMenu({ locale, primary, secondary, orderHref, phone, languageLabels, labels }: Props) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <>
      <IconButton
        icon="menu"
        label={labels.openMenu}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="lg:hidden"
      />
      <Sheet open={open} onClose={close} title={labels.menuTitle} closeLabel={labels.closeMenu}>
        <nav aria-label={labels.primaryNav}>
          <ul>
            {primary.map((item) => (
              <li key={item.href} className="border-b border-line">
                <Link
                  href={item.href}
                  onClick={close}
                  className="flex h-13 items-center text-[1.625rem] font-semibold tracking-[-0.02em]"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <ul className="mt-5 grid grid-cols-2 gap-x-4">
            {secondary.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={close}
                  className="flex min-h-11 items-center text-[0.9375rem] text-fg-muted"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <LanguageSwitcher
          current={locale}
          labels={languageLabels}
          groupLabel={labels.language}
          onNavigate={close}
          className="mt-6 w-fit"
        />

        <div className="mt-6 grid gap-3">
          <ButtonLink href={orderHref} size="lg" fullWidth onClick={close}>
            {labels.order}
          </ButtonLink>
          <ButtonLink href={phone.href} variant="secondary" size="lg" fullWidth>
            <Icon name="phone" className="size-5" />
            <span className="tabular" data-placeholder="">
              {phone.display}
            </span>
          </ButtonLink>
        </div>
      </Sheet>
    </>
  );
}
