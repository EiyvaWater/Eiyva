import Link from "next/link";
import type { Messages } from "@/i18n/messages/uk";
import { Icon, type IconName } from "@/components/ui/icon";
import { Kicker } from "@/components/landing/faq-section";

/** «Для кого» — де підходить вода: дім, офіс, кавʼярня, мала тара. Лише факти, без «ідеальна». */
export function UseCases({ t, hrefs }: { t: Messages["landing"]; hrefs: Record<string, string> }) {
  return (
    <section aria-labelledby="use-title" className="py-14 lg:py-20">
      <div className="container-page">
        <Kicker>{t.useKicker}</Kicker>
        <h2 id="use-title" className="mt-3 text-h2">
          {t.useTitle}
        </h2>
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:gap-6">
          {t.uses.map((u) => {
            const href = "link" in u && u.link ? hrefs[u.link] : undefined;
            return (
              <li key={u.title} className="flex flex-col rounded-block bg-surface p-4 shadow-soft sm:p-6">
                <span className="inline-flex size-11 items-center justify-center rounded-full bg-surface-2 text-link">
                  <Icon name={u.icon as IconName} />
                </span>
                <h3 className="mt-4 font-semibold leading-snug">{u.title}</h3>
                <p className="mt-1.5 text-sm text-fg-muted">{u.text}</p>
                {href ? (
                  <Link
                    href={href}
                    className="mt-auto inline-flex min-h-11 items-end pt-2 text-sm font-semibold text-link hover:underline"
                  >
                    {t.useMore} →
                  </Link>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
