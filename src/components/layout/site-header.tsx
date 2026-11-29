import Link from "next/link";
import { getDictionary } from "@/i18n/dictionary";
import { localizePath, routes } from "@/lib/routes";
import { site } from "@/lib/site";
import { Icon } from "@/components/ui/icon";
import { buttonClass } from "@/components/ui/button";
import { HeaderOverHero } from "./header-over-hero";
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
    // Шапка — плаваюча панель із 4 скляних «бульбашок» (логотип · меню · сервісні кнопки · замовлення),
    // без суцільної смуги на всю ширину. Стилі — src/styles/glass.css (.gh-*).
    <header className="gh">
      <HeaderOverHero />
      <div className="container-page gh-row">
        <div className="gh-bubble gh-logo">
          <Logo href={to(routes.home)} name={t.brand.name} label={t.brand.homeLabel} />
        </div>

        <nav aria-label={t.nav.primaryLabel} className="gh-bubble gh-nav">
          {primary.map((item) => (
            <Link key={item.href} href={item.href} className="gh-link">
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="gh-bubble gh-util">
          <div className="hidden lg:block">
            <LanguageSwitcher current={locale} labels={t.languages} groupLabel={t.header.language} />
          </div>
          <ThemeToggle labels={{ toDark: t.header.themeDark, toLight: t.header.themeLight }} />
          <Link
            href={to(routes.account)}
            aria-label={t.nav.account}
            className="hidden size-11 items-center justify-center rounded-full transition-colors hover:bg-fg/10 sm:inline-flex"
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

        {/* обгортка з hidden: display самої кнопки (inline-flex) не конфліктує з брейкпоінтом */}
        <div className="hidden h-full lg:block">
          <a href={orderHref} className={buttonClass({ className: "gh-cta" })}>
            {t.header.order}
          </a>
        </div>
      </div>
    </header>
  );
}
