import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getDictionary } from "@/i18n/dictionary";
import { getArticle, getArticles } from "@/lib/content";
import { plainText } from "@/lib/content/markup";
import { formatDate } from "@/lib/format";
import { localizePath, routes } from "@/lib/routes";
import { alternatesFor } from "@/lib/seo";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/badge";
import { RichText } from "@/components/content/rich-text";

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
    openGraph: { type: "article", publishedTime: article.publishedAt.toISOString() },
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
  const article = await getArticle(slug, locale);
  if (!article) notFound();

  return (
    <div className="container-page pt-6 pb-20 lg:pt-10 lg:pb-28">
      <article className="mx-auto max-w-3xl">
        <Link
          href={localizePath(locale, routes.blog)}
          className="inline-flex items-center gap-1 text-sm font-medium text-link hover:underline"
        >
          <Icon name="chevronLeft" className="size-4" />
          {t.content.blog.allArticles}
        </Link>
        <h1 className="mt-6 text-h1">{article.title}</h1>
        <time dateTime={article.publishedAt.toISOString()} className="mt-4 block text-sm text-fg-subtle">
          {formatDate(article.publishedAt, locale)}
        </time>
        {article.excerpt ? <p className="mt-8 text-lead text-fg">{article.excerpt}</p> : null}
        <RichText source={article.body} locale={locale} className="mt-8" />
      </article>
    </div>
  );
}
