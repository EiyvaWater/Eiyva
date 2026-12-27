import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getDictionary } from "@/i18n/dictionary";
import { getArticle, getArticles } from "@/lib/content";
import { plainText } from "@/lib/content/markup";
import { formatDate } from "@/lib/format";
import { localizePath, routes } from "@/lib/routes";
import { alternatesFor } from "@/lib/seo";
import { format } from "@/i18n/config";
import { site } from "@/lib/site";
import { Skeleton } from "@/components/ui/badge";
import { RichText, tableOfContents } from "@/components/content/rich-text";
import { ArticleCard } from "@/components/blog/article-card";
import { articleImage } from "@/lib/content/article-images";
import { ArticleCover } from "@/components/blog/article-cover";
import { BlogCta } from "@/components/blog/blog-cta";
import { Breadcrumbs } from "@/components/content/breadcrumbs";
import { JsonLd } from "@/components/seo/json-ld";

export async function generateStaticParams() {
  const articles = await getArticles("uk");
  // Порожній список Next.js не приймає — службова адреса, яка віддає 404
  return articles.length ? articles.map((a) => ({ slug: a.slug })) : [{ slug: "_" }];
}

export async function generateMetadata({ params }: PageProps<"/[lang]/blog/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const { locale } = await getDictionary();
  const article = await getArticle(slug, locale);
  if (!article) return {};
  return {
    title: article.seoTitle ? { absolute: article.seoTitle } : article.title,
    description: article.seoDescription || article.excerpt || plainText(article.body, 160),
    alternates: alternatesFor(locale, `${routes.blog}/${article.slug}`),
    openGraph: {
      type: "article",
      title: article.seoTitle || article.title,
      description: article.seoDescription || article.excerpt || plainText(article.body, 160),
      publishedTime: article.publishedAt.toISOString(),
      modifiedTime: article.updatedAt.toISOString(),
    },
  };
}

export default function ArticlePage({ params }: PageProps<"/[lang]/blog/[slug]">) {
  return (
    <Suspense fallback={<ArticleSkeleton />}>
      <ArticleView params={params} />
    </Suspense>
  );
}

function ArticleSkeleton() {
  return (
    <div className="container-page max-w-3xl pt-8 pb-20 lg:pt-14">
      <Skeleton className="h-5 w-32" />
      <Skeleton className="mt-6 h-14 w-3/4" />
      <Skeleton className="mt-10 h-64" />
    </div>
  );
}

async function ArticleView({ params }: { params: PageProps<"/[lang]/blog/[slug]">["params"] }) {
  const { slug } = await params;
  const { locale, t } = await getDictionary();
  const b = t.content.blog;
  const to = (path: string) => localizePath(locale, path);
  const [article, all] = await Promise.all([getArticle(slug, locale), getArticles(locale)]);
  if (!article) notFound();

  const toc = tableOfContents(article.body);
  const related = all.filter((a) => a.slug !== article.slug).slice(0, 3);
  const url = new URL(to(`${routes.blog}/${article.slug}`), site.url).toString();

  return (
    <div className="container-page pt-6 pb-20 lg:pt-10 lg:pb-28">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BlogPosting",
          headline: article.title,
          description: article.seoDescription || article.excerpt || plainText(article.body, 160),
          datePublished: article.publishedAt.toISOString(),
          dateModified: article.updatedAt.toISOString(),
          inLanguage: locale === "uk" ? "uk-UA" : "ru-UA",
          mainEntityOfPage: url,
          url,
          author: { "@type": "Organization", name: t.brand.name, url: site.url },
          publisher: {
            "@type": "Organization",
            name: t.brand.name,
            url: site.url,
            logo: { "@type": "ImageObject", url: new URL("/icon.png", site.url).toString() },
          },
        }}
      />
      <Breadcrumbs
        items={[
          { label: b.home, href: to(routes.home) },
          { label: b.eyebrow, href: to(routes.blog) },
          { label: article.title, href: to(`${routes.blog}/${article.slug}`) },
        ]}
      />

      <header className="mt-6 max-w-3xl">
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-fg-subtle">
          <time dateTime={article.publishedAt.toISOString()}>{formatDate(article.publishedAt, locale)}</time>
          <span aria-hidden="true">·</span>
          <span>{format(b.minutes, { n: article.minutes })}</span>
        </p>
        <h1 className="mt-3 text-h1">{article.title}</h1>
        {article.excerpt ? <p className="mt-5 text-lead text-fg-muted">{article.excerpt}</p> : null}
      </header>

      <ArticleCover
        cover={article.cover}
        slug={article.slug}
        size="lg"
        priority
        className={
          articleImage(article.slug)
            ? "mt-8 aspect-[16/9] rounded-block lg:max-h-[560px] lg:w-full"
            : "mt-8 h-44 rounded-block sm:h-56 lg:h-64"
        }
      />

      <div className="mt-10 lg:grid lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-16">
        <article className="max-w-3xl min-w-0">
          {toc.length >= 3 ? (
            <nav aria-label={b.toc} className="mb-10 rounded-block bg-surface p-6 shadow-soft lg:hidden">
              <p className="font-semibold">{b.toc}</p>
              <TocList toc={toc} />
            </nav>
          ) : null}
          <RichText source={article.body} locale={locale} anchors />
        </article>
        {toc.length >= 3 ? (
          <aside className="hidden lg:block">
            <nav aria-label={b.toc} className="sticky top-28">
              <p className="text-sm font-semibold tracking-wide text-fg-subtle uppercase">{b.toc}</p>
              <TocList toc={toc} />
            </nav>
          </aside>
        ) : null}
      </div>

      <BlogCta t={b} orderHref={to(`${routes.catalog}/eiyva-19-l`)} catalogHref={to(routes.catalog)} />

      {related.length ? (
        <section aria-labelledby="related-title" className="mt-16 lg:mt-20">
          <h2 id="related-title" className="text-h2">
            {b.related}
          </h2>
          <ul className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {related.map((a) => (
              <li key={a.slug}>
                <ArticleCard
                  article={a}
                  href={to(`${routes.blog}/${a.slug}`)}
                  locale={locale}
                  t={b}
                  as="h3"
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function TocList({ toc }: { toc: Array<{ id: string; title: string }> }) {
  return (
    <ol className="mt-3 grid text-[0.9375rem] lg:gap-2">
      {toc.map((item, i) => (
        <li key={item.id} className="flex items-baseline gap-2">
          <span className="w-5 shrink-0 text-fg-subtle tabular-nums">{i + 1}.</span>
          <a
            href={`#${item.id}`}
            className="flex-1 py-2.5 text-fg-muted hover:text-link hover:underline lg:py-0"
          >
            {item.title}
          </a>
        </li>
      ))}
    </ol>
  );
}
