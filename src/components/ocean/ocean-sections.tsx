import Link from "next/link";
import { preload } from "react-dom";
import type React from "react";
import type { Messages } from "@/i18n/messages/uk";
import type { SameDayRule } from "@/lib/checkout/slots";
import { buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { SameDayDeadline } from "./same-day-deadline";

/**
 * Секції всередині «океану» (OceanDive): прозорі, поверх 3D-сцени.
 * Метафора айсберга: над водою — що це, скільки коштує, коли привеземо, і кнопка замовлення;
 * під водою — докази якості (цифри з етикетки, склад, виробник) і три кроки.
 */

type L = Messages["landing"];

export type HeroOffer = {
  price: string;
  rule: SameDayRule;
  /** статичний текст дедлайну до гідратації (з налаштувань «день у день») */
  deadlineFallback: string;
};

export function OceanHero({ t, offer }: { t: L; offer: HeroOffer | null }) {
  // кадр айсберга й карта глибини — у <head> разом з HTML: качаються паралельно з JS, а не після гідратації
  preload("/media/ocean/ice-clear.v2.webp", { as: "image", fetchPriority: "high" });
  preload("/media/ocean/ice-clear-depth.v2.webp", { as: "image", fetchPriority: "high" });
  return (
    <section id="hero" aria-labelledby="hero-title" className="oc-hero">
      {/* кадр айсберга з першим HTML: поки вантажиться 3D — стоїть там само, де буде айсберг сцени; якщо 3D вимкнене — лишається */}
      <div aria-hidden="true" className="ocean-poster">
        {/* eslint-disable-next-line @next/next/no-img-element -- декоративний растр із прозорістю */}
        <img
          src="/media/ocean/ice-clear.v2.webp"
          alt=""
          className="oc-poster-ice"
          fetchPriority="high"
          decoding="async"
        />
      </div>

      <div className="container-page oc-hero-inner">
        {/* над водою — що це, скільки коштує й коли привеземо (видно з першим кадром, без анімації появи) */}
        <div className="oc-hero-top">
          <p className="oc-hero-kicker">{t.heroKicker}</p>
          <h1 id="hero-title" className="oc-title">
            {t.heroTitleMain} <span className="oc-title-accent">{t.heroTitleAccent}</span>
          </h1>
          {offer ? (
            <p className="oc-offer">
              <span className="oc-offer-price">
                <span className="tabular">{offer.price}</span>{" "}
                <span className="oc-offer-per">{t.pricePer}</span>
              </span>
              <span className="oc-offer-when">
                <Icon name="clock" className="size-4 shrink-0" strokeWidth={2} />
                <SameDayDeadline
                  rule={offer.rule}
                  fallback={offer.deadlineFallback}
                  labels={{
                    deadlineToday: t.deadlineToday,
                    deadlineTomorrow: t.deadlineTomorrow,
                    leftHours: t.leftHours,
                    leftMinutes: t.leftMinutes,
                  }}
                />
              </span>
            </p>
          ) : null}
        </div>

        {/* на воді — одна кнопка дії в зоні великого пальця й коротко, чому нам можна довіряти */}
        <div className="oc-hero-buy">
          <a href="#order" className={buttonClass({ size: "lg" })}>
            {t.ctaOrder}
          </a>
          <ul className="oc-trust">
            {t.heroTrust.map((item) => (
              <li key={item}>
                <Icon name="check" className="size-4 shrink-0" strokeWidth={2.4} />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/** Під водою: цифри з етикетки */
export function OceanFacts({ t, documentsHref }: { t: L; documentsHref: string }) {
  return (
    <section aria-labelledby="facts-title" className="oc-section">
      <div className="container-page">
        <div data-reveal="" className="oc-head">
          <h2 id="facts-title" data-split="" className="text-h2">
            {t.specTitle}
          </h2>
          <p className="oc-lead">{t.specIntro}</p>
        </div>
        <dl className="oc-facts">
          {t.specs.map((spec, i) => (
            <div
              key={spec.label}
              data-reveal=""
              style={{ "--i": i } as React.CSSProperties}
              className="oc-fact"
            >
              <dt>{spec.label}</dt>
              <dd>
                <span data-count="" className="oc-fact-num tabular">
                  {spec.value}
                </span>
                <span className="oc-fact-unit">{spec.unit}</span>
              </dd>
            </div>
          ))}
        </dl>
        <p data-reveal="" className="oc-note">
          {t.specNote}{" "}
          <Link href={documentsHref} className="oc-link">
            {t.specLink} →
          </Link>
        </p>
      </div>
    </section>
  );
}

/** Глибше: виробник і (за бажанням) повний мінеральний склад — розгортається, щоб не подовжувати шлях до замовлення */
export function OceanComposition({
  q,
  producer,
  moreLabel,
}: {
  q: Messages["quality"];
  producer: { title: string; text: string; rows: { label: string; value: string }[] };
  moreLabel: string;
}) {
  return (
    <section aria-labelledby="comp-title" className="oc-section oc-section--tight">
      <div className="container-page oc-comp-grid">
        <div data-reveal="" className="oc-glass">
          <h2 id="comp-title" className="text-h3">
            {producer.title}
          </h2>
          <p className="mt-2 text-[0.9375rem] leading-relaxed opacity-90">{producer.text}</p>
          <dl className="mt-4 grid gap-3 text-[0.9375rem] sm:grid-cols-3">
            {producer.rows.slice(1, 4).map((row) => (
              <div key={row.label}>
                <dt className="text-[0.8125rem] opacity-75">{row.label}</dt>
                <dd className="font-semibold">{row.value}</dd>
              </div>
            ))}
          </dl>
          <details className="oc-more">
            <summary>
              {moreLabel}
              <span aria-hidden="true" className="oc-more-plus" />
            </summary>
            <p className="oc-lead">{q.compositionNote}</p>
            <dl className="oc-comp">
              {q.composition.map((row) => (
                <div key={row.name}>
                  <dt>{row.name}</dt>
                  <dd className="tabular">{row.value}</dd>
                </div>
              ))}
            </dl>
          </details>
        </div>
      </div>
    </section>
  );
}

/** Найглибше: як замовити — три кроки */
export function OceanSteps({ t, orderHref }: { t: L; orderHref: string }) {
  return (
    <section id="how" aria-labelledby="how-title" className="oc-section oc-section--last">
      <div className="container-page">
        <div data-reveal="" className="oc-head">
          <p className="oc-kicker">{t.stepsKicker}</p>
          <h2 id="how-title" data-split="" className="text-h2">
            {t.stepsTitle}
          </h2>
        </div>
        <ol className="oc-steps">
          {t.steps.map((step, i) => (
            <li key={step.title} data-reveal="" style={{ "--i": i } as React.CSSProperties}>
              <span aria-hidden="true" className="oc-step-num">
                {i + 1}
              </span>
              <div>
                <h3 className="text-lg font-bold">{step.title}</h3>
                <p className="mt-1 leading-relaxed opacity-90">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <div data-reveal="" className="mt-8">
          <a href={orderHref} className={buttonClass({ size: "lg" })}>
            {t.stepsCta}
          </a>
        </div>
      </div>
    </section>
  );
}

/** Картки в тому самому вигляді, що й «Вода в цифрах» (велике значення, одиниця, підпис), — для будь-яких коротких фактів */
export function OceanFactCards({
  id,
  title,
  lead,
  items,
  link,
}: {
  id: string;
  title: string;
  lead?: string;
  items: { value: string; unit?: string; label: string }[];
  link?: { href: string; label: string };
}) {
  return (
    <section aria-labelledby={`${id}-title`} className="oc-section">
      <div className="container-page">
        <div data-reveal="" className="oc-head">
          <h2 id={`${id}-title`} data-split="" className="text-h2">
            {title}
          </h2>
          {lead ? <p className="oc-lead">{lead}</p> : null}
        </div>
        <dl className="oc-facts">
          {items.map((item, i) => (
            <div
              key={item.label}
              data-reveal=""
              style={{ "--i": i } as React.CSSProperties}
              className="oc-fact"
            >
              <dt>{item.label}</dt>
              <dd>
                <span
                  className={
                    item.value.length > 5 ? "oc-fact-num oc-fact-num--long tabular" : "oc-fact-num tabular"
                  }
                >
                  {item.value}
                </span>
                {item.unit ? <span className="oc-fact-unit">{item.unit}</span> : null}
              </dd>
            </div>
          ))}
        </dl>
        {link ? (
          <p data-reveal="" className="oc-note">
            <Link href={link.href} className="oc-link">
              {link.label} →
            </Link>
          </p>
        ) : null}
      </div>
    </section>
  );
}
