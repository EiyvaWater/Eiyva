import type { Messages } from "@/i18n/messages/uk";
import { Icon, type IconName } from "@/components/ui/icon";
import { Kicker } from "@/components/landing/faq-section";

/** «Чому Ейва»: три головні аргументи в одному місці — великі, з тонкими розділювачами, без карток */
export function WhyUs({
  t,
  items,
}: {
  t: Messages["landing"];
  items: { icon: IconName; title: string; text: string }[];
}) {
  return (
    <section aria-labelledby="why-title" className="pt-10 pb-6 lg:pt-16 lg:pb-10">
      <div className="container-page">
        <Kicker>{t.whyUsKicker}</Kicker>
        <h2 id="why-title" className="mt-3 text-h2">
          {t.whyUsTitle}
        </h2>
        <ul className="mt-8 grid border-t border-line lg:grid-cols-3">
          {items.map((it) => (
            <li
              key={it.title}
              data-reveal=""
              className="flex gap-4 border-b border-line py-6 lg:flex-col lg:border-b-0 lg:border-l lg:px-8 lg:py-10 lg:first:border-l-0 lg:first:pl-0"
            >
              <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Icon name={it.icon} className="size-6" />
              </span>
              <span>
                <span className="block text-xl font-semibold tracking-[-0.01em] lg:text-2xl">{it.title}</span>
                <span className="mt-1.5 block text-fg-muted">{it.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
