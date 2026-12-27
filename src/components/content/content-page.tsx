import Link from "next/link";
import type { ReactNode } from "react";
import type { Messages } from "@/i18n/messages/uk";
import { buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

export type ContentSection = { title: string; text?: string; items?: readonly string[] };

/**
 * Каркас інформаційної сторінки: заголовок, вступ, розділи-картки і заклик замовити.
 * Тексти — у messages (pages.*), факти-заглушки (ціни, час) позначені data-placeholder.
 */
export function ContentPage({
  title,
  intro,
  icon,
  sections,
  fill = (s) => s,
  cta,
  hrefs,
  lead,
  children,
}: {
  title: string;
  intro: string;
  icon: "home" | "office" | "truck" | "drop";
  sections?: readonly ContentSection[];
  /** Підставляє значення (ціни тощо) у тексти розділів. */
  fill?: (text: string) => string;
  cta: Messages["pages"]["cta"];
  hrefs: { catalog: string; order: string };
  /** Блок одразу під вступом (наприклад, акція). */
  lead?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="container-page pt-8 pb-20 lg:pt-14 lg:pb-28">
      <header className="max-w-3xl">
        <span className="flex size-14 items-center justify-center rounded-full bg-surface-2 text-link">
          <Icon name={icon} className="size-7" />
        </span>
        <h1 className="mt-5 text-h1">{title}</h1>
        <p className="mt-4 text-lg text-fg-muted">{intro}</p>
      </header>

      {lead}

      {sections?.length ? (
        <div className="mt-10 grid gap-4 md:grid-cols-2 lg:gap-6">
          {sections.map((section) => (
            <section key={section.title} className="rounded-block bg-surface p-6 shadow-soft lg:p-8">
              <h2 className="text-h3">{section.title}</h2>
              {section.text ? (
                <p className="mt-3 text-fg-muted" data-placeholder="">
                  {fill(section.text)}
                </p>
              ) : null}
              {section.items ? (
                <ul className="mt-4 grid gap-3">
                  {section.items.map((item) => (
                    <li key={item} className="flex gap-3">
                      <Icon name="check" className="mt-0.5 size-5 shrink-0 text-accent" strokeWidth={2} />
                      <span>{fill(item)}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </div>
      ) : null}

      {children}

      <aside className="mt-12 flex flex-col gap-6 rounded-block bg-gradient-to-br from-deep-800 to-deep-950 p-8 text-ice-0 md:flex-row md:items-center md:justify-between lg:p-10">
        <div>
          <p className="text-h3">{cta.title}</p>
          <p className="mt-2 text-ice-100/80">{cta.text}</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link href={hrefs.order} className={buttonClass({ variant: "inverse" })}>
            {cta.order}
          </Link>
          <Link
            href={hrefs.catalog}
            className={buttonClass({ variant: "ghost", className: "text-ice-0 hover:bg-white/10" })}
          >
            {cta.catalog}
          </Link>
        </div>
      </aside>
    </div>
  );
}
