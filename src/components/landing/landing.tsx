import Link from "next/link";
import type React from "react";
import Image from "next/image";
import type { Messages } from "@/i18n/messages/uk";
import { buttonClass } from "@/components/ui/button";
import { Icon, isIconName } from "@/components/ui/icon";
import { BottleArt } from "@/components/home/bottle-art";
import "./landing.css";
import { Bottle3D } from "./bottle-3d/bottle-3d";

/**
 * Головна, версія 2 (13.11.2026). Спершу телефон: усе проєктується на 375 px, десктоп — те саме, лише ширше.
 * Вода — матеріал сторінки: бутель стоїть у воді з хвилями → занурення (цифри про воду, бульбашки, промені)
 * → глибше: як воду очищають → хвиля виносить нагору до кроків і замовлення → наприкінці знову вода.
 * Попередні версії: _to_delete/redesign-backup/ (до редизайну), _to_delete/redesign-v1/ (перша спроба).
 */

type L = Messages["landing"];
type Q = Messages["quality"];

/** Невеликий підпис над заголовком секції */
export function Kicker({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-xs font-extrabold tracking-[0.12em] text-primary uppercase before:h-0.5 before:w-5 before:rounded before:bg-current before:opacity-60">
      {children}
    </p>
  );
}

/** Хвилі: два шари, що повільно їдуть у різні боки. tone — куди «впадає» хвиля. */
function Waves({ tone = "water", className = "" }: { tone?: "water" | "page" | "band"; className?: string }) {
  return (
    <div aria-hidden="true" className={`lw-waves lw-waves--${tone} ${className}`}>
      <span className="lw-wave lw-wave--back" />
      <span className="lw-wave lw-wave--front" />
    </div>
  );
}

/** Бульбашки, що повільно піднімаються. Місця й розміри задані наперед — без випадковості на сервері. */
const BUBBLES = [
  [6, 10, 13, 0],
  [14, 6, 17, -6],
  [23, 14, 15, -11],
  [31, 5, 19, -3],
  [44, 9, 14, -8],
  [52, 16, 18, -13],
  [63, 7, 16, -2],
  [71, 12, 13, -9],
  [80, 5, 20, -5],
  [88, 10, 15, -12],
  [94, 7, 17, -7],
  [38, 4, 21, -15],
] as const;

function Bubbles() {
  return (
    <div aria-hidden="true" className="lw-bubbles">
      {BUBBLES.map(([left, size, dur, delay]) => (
        <span
          key={`${left}-${size}`}
          style={{
            left: `${left}%`,
            width: size,
            height: size,
            animationDuration: `${dur}s`,
            animationDelay: `${delay}s`,
          }}
        />
      ))}
    </div>
  );
}

/**
 * Текст першого екрана: тихий рядок контексту → заголовок у два рядки → коротке пояснення →
 * ціна окремим рядком і кнопка під нею.
 */
function HeroCopy({ t, price, orderHref }: { t: L; price: string; orderHref: string }) {
  return (
    <div className="lw-copy">
      <p className="lw-context">{t.heroContext}</p>
      <h1 id="hero-title" className="lw-title">
        <span className="block">{t.heroTitle}</span>
        <span className="lw-title-sub block">{t.heroTitle2}</span>
      </h1>
      <p className="lw-lead">{t.heroLead}</p>
      {/* від планшета й ширше — ціна й кнопка під текстом; на телефоні вони під бутлем (HeroBuy у LandingHero) */}
      <div className="lw-buy-wide">
        <HeroBuy t={t} price={price} orderHref={orderHref} />
      </div>
    </div>
  );
}

/** Ціна окремим рядком і кнопка «Замовити воду» */
function HeroBuy({ t, price, orderHref }: { t: L; price: string; orderHref: string }) {
  return (
    <>
      <p className="lw-price">
        <span className="lw-buy-num tabular" data-placeholder="">
          {price}
        </span>
        <span className="lw-buy-per">{t.pricePer}</span>
      </p>
      <a href={orderHref} className={buttonClass({ size: "lg", className: "lw-buy-btn" })}>
        {t.ctaOrder}
      </a>
    </>
  );
}

export function LandingHero({
  t,
  price,
  bottleLabel,
  orderHref,
}: {
  t: L;
  price: string;
  bottleLabel: string;
  orderHref: string;
}) {
  const [mineral, volume] = t.specs;
  return (
    // id="hero" — за ним липка панель знизу (StickyOrderBar) знає, коли перший екран прокручено
    <section id="hero" aria-labelledby="hero-title" className="lw-hero lw-only-phone">
      <div className="container-page lw-hero-grid relative">
        <div className="lw-hero-text relative z-20">
          <HeroCopy t={t} price={price} orderHref={orderHref} />
        </div>

        {/* Сцена: бутель у сяйві, дві виноски з фактами (не перекривають бутель), унизу — вода */}
        <div className="lw-stage">
          <span aria-hidden="true" className="lw-glow" />
          <Bottle3D
            media="(max-width: 1023.98px)"
            label={bottleLabel}
            fallback={
              // Кадр того самого 3D-бутля (етикеткою вперед), у тому ж масштабі й місці, що й перший кадр сцени:
              // поки вантажиться 3D — видно його «фото», а потім воно непомітно змінюється живою моделлю.
              // На вузьких сценах бутель трохи менший (див. resize у bottle-scene) — так само і тут.
              <Image
                src="/images/bottle/eiyva-bottle-hero.v2.webp"
                alt=""
                width={1034}
                height={1080}
                priority
                sizes="(min-width: 640px) 600px, 400px"
                className="absolute top-[6.6%] left-1/2 h-[86.8%] w-auto max-w-none -translate-x-1/2 sm:top-0 sm:h-full"
              />
            }
          />
          <p className="lw-callout lw-callout--a">
            <strong className="tabular">
              {volume.value} {volume.unit}
            </strong>
            <span>{volume.short}</span>
          </p>
          <p className="lw-callout lw-callout--b">
            <strong className="tabular">
              {mineral.value} {mineral.unit}
            </strong>
            <span>{mineral.short}</span>
          </p>
          {/* вода, в якій стоїть бутель: передня хвиля трохи заходить на його дно */}
          <Waves className="lw-hero-waves" />
        </div>

        {/* телефон: ціна й кнопка одразу під бутлем */}
        <div className="lw-hero-buy relative z-10">
          <HeroBuy t={t} price={price} orderHref={orderHref} />
        </div>
      </div>
      {/* телефон: вода внизу першого екрана, під кнопкою */}
      <Waves className="lw-hero-waves-m" />
    </section>
  );
}

/** Занурення: цифри про воду → глибше: мінеральний склад і виробник. Темнішає донизу, хвиля внизу виносить на світло. */
export function DeepSection({
  t,
  q,
  producer,
  documentsHref,
}: {
  t: L;
  q: Q;
  /** Виробник: назва блоку, текст і рядки (адреса, стандарт, санітарні норми) — зі сторінки «Про нас» */
  producer: { title: string; text: string; rows: { label: string; value: string }[] };
  documentsHref: string;
}) {
  return (
    <section aria-labelledby="spec-title" className="lw-deep">
      <Bubbles />
      <div className="container-page relative">
        <div data-reveal="">
          <h2 id="spec-title" className="text-h2">
            {t.specTitle}
          </h2>
          <p className="mt-2 text-[1.0625rem] opacity-85">{t.specIntro}</p>
        </div>
        <dl className="mt-8 grid grid-cols-2 gap-3 lg:mt-12 lg:grid-cols-4 lg:gap-5">
          {t.specs.map((spec, i) => (
            <div
              key={spec.label}
              data-reveal=""
              style={{ "--i": i } as React.CSSProperties}
              className="lw-spec flex flex-col-reverse justify-end"
            >
              <dt className="mt-2 text-[0.9375rem] leading-snug opacity-85">{spec.label}</dt>
              <dd className="flex flex-wrap items-baseline gap-x-1.5">
                <span className="lw-figure tabular">{spec.value}</span>
                <span className="text-base font-bold">{spec.unit}</span>
              </dd>
            </div>
          ))}
        </dl>
        <p data-reveal="" className="mt-6 text-[0.9375rem] opacity-85">
          {t.specNote}
        </p>

        {/* глибше: мінеральний склад з етикетки і хто розливає воду */}
        <div className="mt-16 lg:mt-24 lg:grid lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
          <div>
            <h2 data-reveal="" className="text-h2">
              {q.compositionTitle}
            </h2>
            <p data-reveal="" className="mt-2 text-[1.0625rem] opacity-85">
              {q.compositionNote}
            </p>
            <dl data-reveal="" className="lw-comp mt-6">
              {q.composition.map((row) => (
                <div key={row.name}>
                  <dt>{row.name}</dt>
                  <dd className="tabular">{row.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div data-reveal="" className="lw-producer mt-10 lg:mt-0 lg:self-end">
            <h3 className="text-lg font-bold">{producer.title}</h3>
            <p className="mt-2 text-[0.9375rem] leading-relaxed opacity-85">{producer.text}</p>
            <dl className="mt-4 grid gap-2 text-[0.9375rem]">
              {producer.rows.slice(1, 4).map((row) => (
                <div key={row.label}>
                  <dt className="text-[0.8125rem] opacity-70">{row.label}</dt>
                  <dd className="font-semibold">{row.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-5">
              <Link href={documentsHref} className="lw-link">
                {t.specLink}
                <span aria-hidden="true">→</span>
              </Link>
            </p>
          </div>
        </div>
      </div>
      <Waves tone="page" className="lw-deep-waves" />
    </section>
  );
}

/** «Як замовити»: цифри «наповнюються водою» від кроку до кроку. */
export function StepsSection({ t, orderHref }: { t: L; orderHref: string }) {
  return (
    <section aria-labelledby="steps-title" className="pt-12 pb-16 lg:pt-20 lg:pb-24">
      <div className="container-page">
        <div data-reveal="">
          <Kicker>{t.stepsKicker}</Kicker>
          <h2 id="steps-title" className="mt-3 text-h2">
            {t.stepsTitle}
          </h2>
          <p className="mt-3 max-w-md text-[1.0625rem] leading-relaxed text-fg-muted">{t.stepsIntro}</p>
        </div>
        <ol className="mt-8 grid gap-0 md:grid-cols-3 md:gap-8 lg:mt-12">
          {t.steps.map((step, i) => (
            <li
              key={step.title}
              data-reveal=""
              style={{ "--i": i, "--fill": `${[38, 68, 100][i] ?? 100}%` } as React.CSSProperties}
              className="lw-step"
            >
              <span aria-hidden="true" className="lw-step-num">
                {i + 1}
              </span>
              <div>
                <h3 className="text-h3">{step.title}</h3>
                <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-fg-muted">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <div data-reveal="" className="mt-8 md:mt-10">
          <a href={orderHref} className={buttonClass({ size: "lg", className: "w-full sm:w-auto" })}>
            {t.stepsCta}
          </a>
        </div>
      </div>
    </section>
  );
}

/** «Чому Ейва»: список із тонкими лініями, іконка — просто знак біля заголовка, без плиток. */
export function WhySection({ t }: { t: L }) {
  return (
    <section aria-labelledby="why-title" className="py-16 lg:py-24">
      <div className="container-page grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <div data-reveal="">
          <Kicker>{t.whyKicker}</Kicker>
          <h2 id="why-title" className="mt-3 text-h2">
            {t.whyTitle}
          </h2>
          <p className="mt-4 max-w-md text-[1.0625rem] leading-relaxed text-fg-muted">{t.whyIntro}</p>
        </div>
        <ul>
          {t.why.map((item, i) => (
            <li
              key={item.title}
              data-reveal=""
              style={{ "--i": i } as React.CSSProperties}
              className="flex gap-4 border-t border-line py-6 last:border-b"
            >
              <Icon
                name={isIconName(item.icon) ? item.icon : "drop"}
                className="mt-0.5 size-7 shrink-0 text-primary"
                strokeWidth={1.6}
              />
              <div>
                <h3 className="text-h3">{item.title}</h3>
                <p className="mt-2 text-[0.9375rem] leading-relaxed text-fg-muted">{item.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function FaqSection({ t, soonest }: { t: L; soonest: string }) {
  return (
    <section aria-labelledby="faq-title" className="lw-band relative pt-20 pb-16 lg:pt-28 lg:pb-24">
      <Waves tone="band" className="lw-band-waves" />
      <div className="container-page grid gap-6 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16">
        <div data-reveal="">
          <Kicker>{t.faqKicker}</Kicker>
          <h2 id="faq-title" className="mt-3 text-h2">
            {t.faqTitle}
          </h2>
          <p className="mt-4 max-w-sm text-[1.0625rem] leading-relaxed text-fg-muted">{t.faqIntro}</p>
        </div>
        <div data-reveal="" className="border-t border-line">
          {t.faq.map((item) => (
            <details key={item.q} className="group border-b border-line">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-5 py-4 text-[1.0625rem] font-bold [&::-webkit-details-marker]:hidden">
                {item.q}
                <span
                  aria-hidden="true"
                  className="grid size-8 shrink-0 place-items-center rounded-full bg-surface text-xl leading-none font-normal text-primary transition-transform duration-300 group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="pb-5 text-[0.9375rem] leading-relaxed text-fg-muted">
                {item.a.replace("{soonest}", soonest)}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Завершення: панель-«вода» з хвилею, бульбашками й намальованим бутлем. */
export function CtaPanel({
  t,
  href,
  orderHref,
  bottleLabel,
}: {
  t: L;
  href: string;
  orderHref: string;
  bottleLabel: string;
}) {
  return (
    <section className="lw-band pb-16 lg:pb-24">
      <div className="container-page">
        <div data-reveal="" className="lw-cta">
          <Bubbles />
          <div className="relative z-10 max-w-[30rem]">
            <h2 className="text-h2">{t.ctaTitle}</h2>
            <p className="mt-3 text-[1.0625rem] opacity-90">{t.ctaText}</p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
              <a
                href={orderHref}
                className={buttonClass({ size: "lg", variant: "inverse", className: "text-primary" })}
              >
                {t.ctaOrder}
              </a>
              <Link href={href} className="lw-link justify-center sm:justify-start">
                {t.ctaButton}
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
          <BottleArt label={bottleLabel} className="lw-cta-bottle" />
        </div>
      </div>
    </section>
  );
}
