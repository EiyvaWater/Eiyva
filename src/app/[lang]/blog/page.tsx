import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary } from "@/i18n/dictionary";
import { getArticles } from "@/lib/content";
import { formatDate } from "@/lib/format";
import { localizePath, routes } from "@/lib/routes";
import { seoMetadata } from "@/lib/seo";
import { Icon } from "@/components/ui/icon";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getDictionary();
  return seoMetadata(locale, routes.blog, {
    title: t.content.blog.metaTitle,
    description: t.content.blog.metaDescription,
  });
}

/** Блог: опубліковані статті, нові зверху. */
export default async function BlogPage() {
  const { locale, t } = await getDictionary();
  const b = t.content.blog;
  const articles = await getArticles(locale);

  return (
    <div className="container-page pt-8 pb-20 lg:pt-14 lg:pb-28">
      <header className="max-w-3xl">
        <h1 className="text-h1">{b.title}</h1>
        <p className="mt-4 text-lg text-fg-muted">{b.intro}</p>
      </header>
      {articles.length ? (
        <ul className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {articles.map((a) => (
            <li key={a.slug}>
              <Link
                href={localizePath(locale, `${routes.blog}/${a.slug}`)}
                className="group flex h-full flex-col rounded-block bg-surface p-6 shadow-soft transition-shadow hover:shadow-lift lg:p-8"
              >
                <time dateTime={a.publishedAt.toISOString()} className="text-sm text-fg-subtle">
                  {formatDate(a.publishedAt, locale)}
                </time>
                <h2 className="mt-3 text-h3 text-fg">{a.title}</h2>
                {a.excerpt ? <p className="mt-3 text-fg-muted">{a.excerpt}</p> : null}
                <span className="mt-auto inline-flex items-center gap-1 pt-6 font-semibold text-link">
                  {b.read}
                  <Icon
                    name="chevronLeft"
                    className="size-4 rotate-180 transition-transform group-hover:translate-x-0.5"
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-10 rounded-block bg-surface p-8 text-fg-muted shadow-soft">{b.empty}</p>
      )}
    </div>
  );
}
