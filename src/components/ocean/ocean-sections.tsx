import Link from "next/link";
import type React from "react";
import type { Messages } from "@/i18n/messages/uk";
import { buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

/**
 * Секції всередині «океану» (OceanDive): прозорі, поверх 3D-сцени.
 * Перший екран — над водою (темний текст на небі, кнопка — на воді), далі — під водою (світлий текст).
 */

type L = Messages["landing"];

export function OceanHero({
  hero,
  t,
  price,
  orderHref,
  howHref,
}: {
  hero: Messages["hero"];
  t: L;
  price: string;
  orderHref: string;
  howHref: string;
}) {
  return (
    <section id="hero" aria-labelledby="hero-title" className="oc-hero">
      {/* постер, поки вантажиться 3D: фото айсберга на градієнті неба й води (.ocean) */}
      <div aria-hidden="true" className="ocean-poster">
        {/* eslint-disable-next-line @next/next/no-img-element -- декоративний растр із прозорістю */}
        <img src="/images/hero-iceberg-768.v7.webp" alt="" className="oc-poster-ice" fetchPriority="low" />
      </div>

      <div className="container-page oc-hero-inner">
        <div className="oc-hero-top">
          <p className="oc-context">{t.heroContext}</p>
          <h1 id="hero-title" className="oc-title">
            {hero.title}
          </h1>
          <p className="oc-sub">{hero.subtitle}</p>
        </div>

        {/* над водою — ціна й кнопка, у зоні великого пальця */}
        <div className="oc-hero-buy">
          <p className="oc-price">
            <span className="tabular" data-placeholder="">
              {price}
            </span>{" "}
            <span className="oc-price-per">{t.pricePer}</span>
          </p>
          <div className="oc-hero-actions">
            <a
              href={orderHref}
              data-magnet=""
              className={buttonClass({ size: "lg", variant: "inverse", className: "oc-btn" })}
            >
              {t.ctaOrder}
            </a>
            <a href={howHref} className="oc-skip">
              {hero.skip}
              <Icon name="arrowDown" className="size-4" />
            </a>
          </div>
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
            <div key={spec.label} data-reveal="" style={{ "--i": i } as React.CSSProperties} className="oc-fact">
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

/** Глибше: мінеральний склад і виробник */
export function OceanComposition({
  q,
  producer,
}: {
  q: Messages["quality"];
  producer: { title: string; text: string; rows: { label: string; value: string }[] };
}) {
  return (
    <section aria-labelledby="comp-title" className="oc-section">
      <div className="container-page oc-comp-grid">
        <div>
          <h2 id="comp-title" data-reveal="" data-split="" className="text-h2">
            {q.compositionTitle}
          </h2>
          <p data-reveal="" className="oc-lead">
            {q.compositionNote}
          </p>
          <dl data-reveal="" className="oc-comp">
            {q.composition.map((row) => (
              <div key={row.name}>
                <dt>{row.name}</dt>
                <dd className="tabular">{row.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div data-reveal="" className="oc-glass">
          <h3 className="text-lg font-bold">{producer.title}</h3>
          <p className="mt-2 text-[0.9375rem] leading-relaxed opacity-85">{producer.text}</p>
          <dl className="mt-4 grid gap-3 text-[0.9375rem]">
            {producer.rows.slice(1, 4).map((row) => (
              <div key={row.label}>
                <dt className="text-[0.8125rem] opacity-70">{row.label}</dt>
                <dd className="font-semibold">{row.value}</dd>
              </div>
            ))}
          </dl>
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
          <p className="oc-lead">{t.stepsIntro}</p>
        </div>
        <ol className="oc-steps">
          {t.steps.map((step, i) => (
            <li key={step.title} data-reveal="" style={{ "--i": i } as React.CSSProperties}>
              <span aria-hidden="true" data-scrub="" className="oc-step-num">
                {i + 1}
              </span>
              <h3 className="text-h3">{step.title}</h3>
              <p className="mt-2 leading-relaxed opacity-85">{step.text}</p>
            </li>
          ))}
        </ol>
        <div data-reveal="" className="mt-10">
          <a
            href={orderHref}
            data-magnet=""
            className={buttonClass({ size: "lg", variant: "inverse", className: "oc-btn" })}
          >
            {t.stepsCta}
          </a>
        </div>
      </div>
    </section>
  );
}
