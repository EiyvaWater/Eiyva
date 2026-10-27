import Link from "next/link";
import { format, type Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages/uk";
import type { ArticleSummary } from "@/lib/content";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/ui/icon";
import { ArticleCover } from "./article-cover";

type Props = {
  article: ArticleSummary;
  href: string;
  locale: Locale;
  t: Messages["content"]["blog"];
  /** Велика картка на всю ширину (найновіша стаття) */
  featured?: boolean;
  /** Рівень заголовка: на сторінці блогу — h2, у «Читайте також» — h3 */
  as?: "h2" | "h3";
};

/** Картка статті: обкладинка, дата й час читання, заголовок, анонс. Уся картка — одне посилання. */
export function ArticleCard({ article, href, locale, t, featured = false, as: Heading = "h2" }: Props) {
  return (
    <Link
      href={href}
      className={cn(
        "group flex h-full flex-col overflow-hidden rounded-block bg-surface shadow-soft transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-lift focus-visible:outline-2 focus-visible:outline-offset-2",
        featured && "lg:grid lg:grid-cols-[1.1fr_1fr]",
      )}
    >
      <ArticleCover
        cover={article.cover}
        slug={article.slug}
        size={featured ? "lg" : "md"}
        className={cn("aspect-[16/9] shrink-0", featured && "lg:aspect-auto lg:min-h-80")}
      />
      <div className={cn("flex flex-1 flex-col p-6", featured && "lg:p-10")}>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-fg-subtle">
          {featured ? (
            <span className="rounded-full bg-accent/15 px-2.5 py-0.5 font-semibold text-accent">
              {t.latest}
            </span>
          ) : null}
          <time dateTime={article.publishedAt.toISOString()}>{formatDate(article.publishedAt, locale)}</time>
          <span aria-hidden="true">·</span>
          <span>{format(t.minutes, { n: article.minutes })}</span>
        </p>
        <Heading className={cn("mt-3 text-fg", featured ? "text-h2" : "text-h3")}>{article.title}</Heading>
        {article.excerpt ? (
          <p className={cn("mt-3 text-fg-muted", featured ? "text-lg" : "line-clamp-3")}>{article.excerpt}</p>
        ) : null}
        <span className="mt-auto inline-flex items-center gap-1 pt-6 font-semibold text-link">
          {t.read}
          <Icon
            name="chevronLeft"
            className="size-4 rotate-180 transition-transform group-hover:translate-x-0.5"
          />
        </span>
      </div>
    </Link>
  );
}
