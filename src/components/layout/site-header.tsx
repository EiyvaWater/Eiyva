import Link from "next/link";
import { getDictionary } from "@/i18n/dictionary";
import { localizePath, routes } from "@/lib/routes";
import { site } from "@/lib/site";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { LanguageSwitcher } from "./language-switcher";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";
import { ThemeToggle } from "./theme-toggle";
import { CartButton } from "@/components/cart/cart-button";
import type { NavItem } from "./types";

export async function SiteHeader() {
  const { locale, t } = await getDictionary();
  const to = (path: string) => localizePath(locale, path);
  const orderHref = `${to(routes.home)}#order`;

  const primary: NavItem[] = [
    { href: to(routes.catalog), label: t.nav.catalog },
    { href: to(routes.deliveryPayment), label: t.nav.delivery },
    { href: to(routes.promotions), label: t.nav.promotions },
    { href: to(routes.about), label: t.nav.about },
    { href: to(routes.contacts), label: t.nav.contacts },
  ];
  const secondary: NavItem[] = [
    { href: to(routes.deliveryHome), label: t.nav.deliveryHome },
    { href: to(routes.deliveryOffice), label: t.nav.deliveryOffice },
    { href: to(routes.zones), label: t.nav.zones },
    { href: to(routes.blog), label: t.nav.blog },
    { href: to(routes.account), label: t.nav.account },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-line/60 bg-page/80 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="container-page flex h-14 items-center gap-2 lg:h-[72px]">
        <Logo href={to(routes.home)} name={t.brand.name} label={t.brand.homeLabel} />

        <nav aria-label={t.nav.primaryLabel} className="ml-8 hidden items-center gap-1 lg:flex">
          {primary.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="inline-flex h-10 items-center rounded-full px-3.5 text-[0.9375rem] font-medium whitespace-nowrap text-fg-muted transition-colors hover:bg-fg/5 hover:text-fg"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1 lg:gap-2">
          <a
            href={site.phone.href}
            className="hidden h-10 items-center rounded-full px-3 text-[0.9375rem] font-medium whitespace-nowrap tabular 2xl:inline-flex"
            data-placeholder=""
          >
            {site.phone.display}
          </a>
          {/* Обгортки з hidden: класи display самого компонента не конфліктують із брейкпоінтами */}
          <div className="hidden lg:block">
            <LanguageSwitcher current={locale} labels={t.languages} groupLabel={t.header.language} />
          </div>
          <ThemeToggle labels={{ toDark: t.header.themeDark, toLight: t.header.themeLight }} />
          <Link
            href={to(routes.account)}
            aria-label={t.nav.account}
            className="inline-flex size-11 items-center justify-center rounded-full transition-colors hover:bg-fg/5"
          >
            <Icon name="user" />
          </Link>
          <CartButton
            locale={locale}
            labels={{
              ...t.cart,
              decrease: t.catalog.decrease,
              increase: t.catalog.increase,
              cartLabel: t.header.cartLabel,
              cartCount: t.header.cartCount,
            }}
            hrefs={{
              cart: to(routes.cart),
              checkout: to(routes.checkout),
              catalog: to(routes.catalog),
              productBase: to(routes.catalog),
            }}
          />
          <div className="ml-1 hidden lg:block">
            <ButtonLink href={orderHref}>{t.header.order}</ButtonLink>
          </div>
          <MobileMenu
            locale={locale}
            primary={primary}
            secondary={secondary}
            orderHref={orderHref}
            phone={{ href: site.phone.href, display: site.phone.display }}
            languageLabels={t.languages}
            labels={{
              openMenu: t.header.openMenu,
              closeMenu: t.header.closeMenu,
              menuTitle: t.header.menuTitle,
              order: t.header.order,
              call: t.header.call,
              language: t.header.language,
              primaryNav: t.nav.primaryLabel,
            }}
          />
        </div>
      </div>
    </header>
  );
}
