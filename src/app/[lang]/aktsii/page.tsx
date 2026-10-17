import type { Metadata } from "next";
import Link from "next/link";
import { format } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { getPromotions } from "@/lib/content";
import { formatDate } from "@/lib/format";
import { localizePath, routes } from "@/lib/routes";
import { seoMetadata } from "@/lib/seo";
import { site } from "@/lib/site";
import { buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { RichText } from "@/components/content/rich-text";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getDictionary();
  return seoMetadata(locale, routes.promotions, {
    title: t.content.promotions.metaTitle,
    description: t.content.promotions.metaDescription,
  });
}

/** Акції з адмінки (Контент → Акції): лише активні й ті, що діють сьогодні. */
export default async function PromotionsPage() {
  const { locale, t } = await getDictionary();
  const p = t.content.promotions;
  const promotions = await getPromotions(locale);

  return (
    <div className="container-page pt-8 pb-20 lg:pt-14 lg:pb-28">
      <header className="max-w-3xl">
        <span className="flex size-14 items-center justify-center rounded-full bg-surface-2 text-link">
          <Icon name="tag" className="size-7" />
        </span>
        <h1 className="mt-5 text-h1">{p.title}</h1>
        <p className="mt-4 text-lg text-fg-muted">{p.intro}</p>
      </header>

      {promotions.length ? (
        <ul className="mt-10 grid gap-4 md:grid-cols-2 lg:gap-6">
          {promotions.map((promo) => (
            <li key={promo.id} className="flex flex-col rounded-block bg-surface p-6 shadow-soft lg:p-8">
              {promo.badge ? (
                <span className="inline-flex h-8 w-fit items-center rounded-full bg-accent/15 px-3 text-sm font-semibold text-accent">
                  {promo.badge}
                </span>
              ) : null}
              <h2 className={promo.badge ? "mt-4 text-h3" : "text-h3"}>{promo.title}</h2>
              {promo.text ? (
                <RichText source={promo.text} locale={locale} tone="compact" className="mt-1" />
              ) : null}
              {promo.endsOn ? (
                <p className="mt-auto pt-5 text-sm text-fg-subtle">
                  {format(p.until, { date: formatDate(promo.endsOn, locale) })}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-10 flex flex-col items-start gap-5 rounded-block bg-surface p-8 shadow-soft">
          <p className="max-w-xl text-fg-muted">{p.empty}</p>
          <div className="flex flex-wrap gap-3">
            <Link href={localizePath(locale, routes.catalog)} className={buttonClass({})}>
              {t.pages.cta.catalog}
            </Link>
            <a
              href={site.telegram.href}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClass({ variant: "ghost" })}
            >
              <Icon name="telegram" className="size-5" />
              Telegram
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
