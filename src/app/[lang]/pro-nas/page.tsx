import type { Metadata } from "next";
import Link from "next/link";
import { format } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { getSameDayRule } from "@/lib/catalog";
import { getArticles, getDocuments } from "@/lib/content";
import { localizePath, routes } from "@/lib/routes";
import { seoMetadata } from "@/lib/seo";
import { site } from "@/lib/site";
import { buttonClass } from "@/components/ui/button";
import { Icon, isIconName } from "@/components/ui/icon";
import { ArticleCard } from "@/components/blog/article-card";
import { Breadcrumbs } from "@/components/content/breadcrumbs";
import { DocumentList } from "@/components/content/document-list";
import { JsonLd } from "@/components/seo/json-ld";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getDictionary();
  return seoMetadata(locale, routes.about, {
    title: { absolute: t.aboutPage.metaTitle },
    description: t.aboutPage.metaDescription,
  });
}

/**
 * «Про нас»: хто ми й як працюємо, виробник (дані з етикетки), правила сервісу, документи якості
 * (на них веде посилання з головної: #documents) і свіжі статті блогу.
 * Лише факти, які можна підтвердити: без тверджень про властивості води.
 */
export default async function AboutPage() {
  const { locale, t } = await getDictionary();
  const a = t.aboutPage;
  const to = (path: string) => localizePath(locale, path);
  const [docs, articles, sameDay] = await Promise.all([
    getDocuments(locale),
    getArticles(locale),
    getSameDayRule(),
  ]);

  const facts = [
    a.facts.days,
    a.facts.hours,
    sameDay.enabled
      ? { ...a.facts.sameDay, value: format(a.facts.sameDay.value, { time: sameDay.cutoff }) }
      : a.facts.nextDay,
    a.facts.volume,
  ];

  return (
    <div className="container-page pt-6 pb-20 lg:pt-10 lg:pb-28">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Organization",
          name: t.brand.name,
          url: site.url,
          logo: new URL("/icon.png", site.url).toString(),
          telephone: site.phone.href.replace("tel:", ""),
          areaServed: { "@type": "City", name: locale === "uk" ? "Київ" : "Киев" },
        }}
      />
      <Breadcrumbs
        items={[
          { label: t.content.blog.home, href: to(routes.home) },
          { label: a.eyebrow, href: to(routes.about) },
        ]}
      />

      {/* Вступ */}
      <header className="mt-6 max-w-3xl">
        <p className="text-sm font-semibold tracking-wide text-accent uppercase">{a.eyebrow}</p>
        <h1 className="mt-2 text-h1">{a.title}</h1>
        <p className="mt-5 text-lead text-fg-muted">{a.intro}</p>
      </header>

      {/* Цифри */}
      <dl className="mt-10 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {facts.map((f) => (
          // підпис (dt) у розмітці перед значенням, а на екрані — під ним
          <div
            key={f.label}
            className="flex flex-col-reverse rounded-block bg-surface p-5 shadow-soft lg:p-6"
          >
            <dt className="mt-1 text-sm text-fg-muted">{f.label}</dt>
            <dd className="text-h3 text-fg">{f.value}</dd>
          </div>
        ))}
      </dl>

      {/* Як ми працюємо */}
      <section aria-labelledby="steps-title" className="mt-16 lg:mt-24">
        <h2 id="steps-title" className="text-h2">
          {a.stepsTitle}
        </h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {a.steps.map((step, i) => (
            <li key={step.title} className="relative rounded-block bg-surface p-6 shadow-soft">
              <span className="flex size-10 items-center justify-center rounded-full bg-primary font-semibold text-on-primary tabular-nums">
                {i + 1}
              </span>
              <p className="mt-4 text-lg font-semibold">{step.title}</p>
              <p className="mt-2 text-fg-muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Виробник + правила */}
      <div className="mt-16 grid gap-6 lg:mt-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-10">
        <section
          aria-labelledby="producer-title"
          className="relative isolate overflow-hidden rounded-block bg-gradient-to-br from-deep-800 to-deep-950 p-7 text-ice-0 lg:p-10"
        >
          <div
            className="absolute -top-20 -right-16 -z-10 size-64 rounded-full bg-ocean-500/25 blur-3xl"
            aria-hidden="true"
          />
          <Icon name="shield" className="size-8 text-turquoise-400" />
          <h2 id="producer-title" className="mt-4 text-h2">
            {a.producerTitle}
          </h2>
          <p className="mt-3 text-ice-100/80">{a.producerText}</p>
          <dl className="mt-6 divide-y divide-white/10 border-t border-white/10">
            {a.producerRows.map((row) => (
              <div key={row.label} className="grid gap-1 py-3 sm:grid-cols-[11rem_1fr] sm:gap-4">
                <dt className="text-sm text-ice-100/70">{row.label}</dt>
                <dd className="font-medium">{row.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="principles-title">
          <h2 id="principles-title" className="text-h2">
            {a.principlesTitle}
          </h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {a.principles.map((p) => (
              <li key={p.title} className="rounded-block bg-surface p-6 shadow-soft">
                <span className="flex size-11 items-center justify-center rounded-full bg-surface-2 text-link">
                  {isIconName(p.icon) ? <Icon name={p.icon} className="size-6" /> : null}
                </span>
                <p className="mt-4 font-semibold">{p.title}</p>
                <p className="mt-1.5 text-fg-muted">{p.text}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Документи (#documents) */}
      <DocumentList docs={docs} t={t.content.about} />

      {/* Статті блогу — внутрішні посилання */}
      {articles.length ? (
        <section aria-labelledby="about-blog-title" className="mt-16 lg:mt-24">
          <div className="flex items-end justify-between gap-4">
            <h2 id="about-blog-title" className="text-h2">
              {a.blogTitle}
            </h2>
            <Link href={to(routes.blog)} className="shrink-0 font-semibold text-link hover:underline">
              {a.allArticles}
            </Link>
          </div>
          <ul className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {articles.slice(0, 3).map((article) => (
              <li key={article.slug}>
                <ArticleCard
                  article={article}
                  href={to(`${routes.blog}/${article.slug}`)}
                  locale={locale}
                  t={t.content.blog}
                  as="h3"
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Заклик */}
      <aside className="mt-16 flex flex-col gap-6 rounded-block bg-surface p-8 shadow-soft md:flex-row md:items-center md:justify-between lg:p-10">
        <div>
          <p className="text-h3">{a.ctaTitle}</p>
          <p className="mt-2 text-fg-muted">{a.ctaText}</p>
        </div>
        <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
          <Link href={to(`${routes.catalog}/eiyva-19-l`)} className={buttonClass()}>
            {a.ctaOrder}
          </Link>
          <Link href={to(routes.catalog)} className={buttonClass({ variant: "ghost" })}>
            {a.ctaCatalog}
          </Link>
        </div>
      </aside>
    </div>
  );
}
