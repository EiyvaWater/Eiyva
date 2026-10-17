import Link from "next/link";
import { loadSitePage, sitePageMetadata } from "@/lib/content/page-meta";
import { localizePath, routes } from "@/lib/routes";
import { site } from "@/lib/site";
import { buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { TextPage } from "@/components/content/text-page";

export const generateMetadata = () => sitePageMetadata("contacts");

/** Контакти: текст з адмінки + картка з телефоном і Telegram (ті самі дані, що в шапці й підвалі). */
export default async function ContactsPage() {
  const { locale, t, page, title } = await loadSitePage("contacts");
  const c = t.content.contacts;
  const aside = (
    <div className="rounded-block bg-surface p-6 shadow-soft lg:sticky lg:top-28 lg:p-8">
      <dl className="grid gap-6">
        <div>
          <dt className="text-sm text-fg-muted">{c.phone}</dt>
          <dd className="mt-1">
            <a
              href={site.phone.href}
              className="inline-flex items-center gap-2 text-xl font-semibold text-fg tabular"
              data-placeholder=""
            >
              <Icon name="phone" className="size-5 text-link" />
              {site.phone.display}
            </a>
          </dd>
        </div>
        <div>
          <dt className="text-sm text-fg-muted">{c.telegram}</dt>
          <dd className="mt-1">
            <a
              href={site.telegram.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 font-semibold text-fg"
              data-placeholder=""
            >
              <Icon name="telegram" className="size-5 text-link" />
              {site.telegram.display}
            </a>
          </dd>
        </div>
        <div>
          <dt className="text-sm text-fg-muted">{c.hours}</dt>
          <dd className="mt-1 inline-flex items-center gap-2 font-semibold text-fg">
            <Icon name="clock" className="size-5 text-link" />
            {t.footer.hours}
          </dd>
        </div>
      </dl>
      <Link href={localizePath(locale, routes.catalog)} className={buttonClass({ className: "mt-8 w-full" })}>
        {c.orderOnline}
      </Link>
    </div>
  );
  return <TextPage locale={locale} t={t.content} title={title} body={page?.body ?? null} aside={aside} />;
}
