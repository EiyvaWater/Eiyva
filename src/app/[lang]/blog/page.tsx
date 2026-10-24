import type { Metadata } from "next";
import { getDictionary } from "@/i18n/dictionary";
import { getArticles } from "@/lib/content";
import { localizePath, routes } from "@/lib/routes";
import { seoMetadata } from "@/lib/seo";
import { ArticleCard } from "@/components/blog/article-card";
import { BlogCta } from "@/components/blog/blog-cta";
import { Breadcrumbs } from "@/components/content/breadcrumbs";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getDictionary();
  return seoMetadata(locale, routes.blog, {
    title: { absolute: t.content.blog.metaTitle },
    description: t.content.blog.metaDescription,
  });
}

/** Блог: найновіша стаття — великою карткою, решта — сіткою; наприкінці — заклик замовити. */
export default async function BlogPage() {
  const { locale, t } = await getDictionary();
  const b = t.content.blog;
  const to = (path: string) => localizePath(locale, path);
  const [featured, ...rest] = await getArticles(locale);

  return (
    <div className="container-page pt-6 pb-20 lg:pt-10 lg:pb-28">
      <Breadcrumbs
        items={[
          { label: b.home, href: to(routes.home) },
          { label: b.eyebrow, href: to(routes.blog) },
        ]}
      />
      <header className="mt-6 max-w-3xl">
        <p className="text-sm font-semibold tracking-wide text-accent uppercase">{b.eyebrow}</p>
        <h1 className="mt-2 text-h1">{b.title}</h1>
        <p className="mt-4 text-lg text-fg-muted">{b.intro}</p>
      </header>

      {featured ? (
        <>
          <div className="mt-10">
            <ArticleCard
              article={featured}
              href={to(`${routes.blog}/${featured.slug}`)}
              locale={locale}
              t={b}
              featured
            />
          </div>
          {rest.length ? (
            <ul className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {rest.map((a) => (
                <li key={a.slug}>
                  <ArticleCard article={a} href={to(`${routes.blog}/${a.slug}`)} locale={locale} t={b} />
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : (
        <p className="mt-10 rounded-block bg-surface p-8 text-fg-muted shadow-soft">{b.empty}</p>
      )}

      <BlogCta t={b} orderHref={to(`${routes.catalog}/eiyva-19-l`)} catalogHref={to(routes.catalog)} />
    </div>
  );
}
