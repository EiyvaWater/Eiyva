import type { ReactNode } from "react";
import { format, type Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages/uk";
import { formatDate } from "@/lib/format";
import { RichText } from "./rich-text";

/** Сторінка з текстом з адмінки: заголовок, текст у розмітці, дата оновлення, додатковий блок (документи, контакти). */
export function TextPage({
  locale,
  t,
  title,
  body,
  updatedAt,
  aside,
  children,
}: {
  locale: Locale;
  t: Messages["content"];
  title: string;
  body: string | null;
  /** Показувати «Оновлено …» (для юридичних документів) */
  updatedAt?: Date;
  aside?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="container-page pt-8 pb-20 lg:pt-14 lg:pb-28">
      <div className={aside ? "lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-16" : undefined}>
        <article className="max-w-3xl min-w-0">
          <h1 className="text-h1">{title}</h1>
          {updatedAt ? (
            <p className="mt-4 text-sm text-fg-subtle">
              {format(t.updated, { date: formatDate(updatedAt, locale) })}
            </p>
          ) : null}
          <RichText source={body || t.missing} locale={locale} className="mt-8" />
        </article>
        {aside ? <div className="mt-12 lg:mt-4">{aside}</div> : null}
      </div>
      {children}
    </div>
  );
}
