import Link from "next/link";
import { getDictionary } from "@/i18n/dictionary";
import { localizePath, routes } from "@/lib/routes";
import { site } from "@/lib/site";
import { Icon } from "@/components/ui/icon";
import { Logo } from "./logo";

export async function SiteFooter() {
  const { locale, t } = await getDictionary();
  const to = (path: string) => localizePath(locale, path);

  const columns = [
    {
      title: t.footer.customersTitle,
      links: [
        { href: to(routes.catalog), label: t.nav.catalog },
        { href: to(routes.deliveryPayment), label: t.nav.deliveryPayment },
        { href: to(routes.deliveryHome), label: t.nav.deliveryHome },
        { href: to(routes.deliveryOffice), label: t.nav.deliveryOffice },
        { href: to(routes.zones), label: t.nav.zones },
        { href: to(routes.promotions), label: t.nav.promotions },
      ],
    },
    {
      title: t.footer.companyTitle,
      links: [
        { href: to(routes.about), label: t.nav.about },
        { href: to(routes.blog), label: t.nav.blog },
        { href: to(routes.contacts), label: t.nav.contacts },
        { href: to(routes.account), label: t.nav.account },
      ],
    },
    {
      title: t.footer.documentsTitle,
      links: [
        { href: to(routes.privacy), label: t.nav.privacy },
        { href: to(routes.terms), label: t.nav.terms },
      ],
    },
  ];

  return (
    // Дизайн «BLUEPRINT»: підвал — «дно», глибокий синій в обох темах (src/styles/blue.css)
    <footer className="bx-footer bx-chrome-vars overflow-hidden pb-[calc(96px+env(safe-area-inset-bottom))] md:pb-0">
      <div className="container-page grid grid-cols-2 gap-x-6 gap-y-10 py-14 md:grid-cols-[1.3fr_repeat(3,1fr)] lg:py-20">
        <div className="col-span-2 md:col-span-1">
          <Logo href={to(routes.home)} name={t.brand.name} label={t.brand.homeLabel} className="text-fg" />
          <p className="mt-4 max-w-[28ch] text-[0.9375rem]">{t.footer.note}</p>
          <h2 className="sr-only">{t.footer.contactsTitle}</h2>
          <ul className="mt-6 grid gap-1 text-[0.9375rem]">
            <li>
              <a
                href={site.phone.href}
                className="inline-flex min-h-11 items-center gap-2 font-semibold text-fg tabular"
              >
                <Icon name="phone" className="size-5" />
                <span>{site.phone.display}</span>
              </a>
            </li>
            <li>
              <a
                href={site.telegram.href}
                className="inline-flex min-h-11 items-center gap-2"
                rel="noopener"
                target="_blank"
              >
                <Icon name="telegram" className="size-5" />
                <span data-placeholder="">{site.telegram.display}</span>
              </a>
            </li>
            <li className="flex min-h-11 items-center gap-2">
              <Icon name="clock" className="size-5" />
              <span data-placeholder="">{t.footer.hours}</span>
            </li>
          </ul>
        </div>

        {columns.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="text-sm font-semibold text-fg">{column.title}</h2>
            <ul className="mt-3 grid gap-0.5">
              {column.links.map((link) => (
                <li key={link.href}>
                  {/* Без попереднього завантаження: на боєвому сайті (укр. версія) посилання підвалу
                      завантажувалися знову й знову, доки підвал на екрані. Сторінка відкриється при кліку. */}
                  <Link
                    href={link.href}
                    prefetch={false}
                    className="inline-flex min-h-11 min-w-11 items-center text-[0.9375rem] transition-colors hover:text-fg"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <p aria-hidden="true" className="bx-footer-word container-page -mb-[0.12em] text-center">
        {t.brand.name}
      </p>
      <div className="container-page relative border-t border-line py-6 text-sm">
        © {site.copyrightYear} {t.brand.name}
      </div>
    </footer>
  );
}
