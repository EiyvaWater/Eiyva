import Link from "next/link";
import type React from "react";
import type { Messages } from "@/i18n/messages/uk";
import { buttonClass } from "@/components/ui/button";
import { Icon, isIconName } from "@/components/ui/icon";
import Image from "next/image";
import { cn } from "@/lib/cn";
import "./landing-classic.css";
import { Bottle3D } from "./bottle-3d/bottle-3d";

/**
 * КОМПʼЮТЕРНА версія головної (від 1024 px) — точно як на eiyva.vercel.app. На телефоні — landing.tsx.
 * Змінено лише технічне: унікальні id (обидві версії є на сторінці) і 3D-бутель вантажиться тільки на компʼютері.
 *
 * Головна у стилі макета маркетолога (гілка design/marketing-style):
 * світлий мʼятний фон, бірюзовий акцент, бутель у «сфері» з плаваючими картками, прості секції.
 */

type L = Messages["landing"];

/** Невеликий підпис над заголовком секції */
export function Kicker({ children }: { children: React.ReactNode }) {
  return <p className="text-xs font-extrabold tracking-[0.12em] text-primary uppercase">{children}</p>;
}

/** Шапка секції: підпис, заголовок, справа — короткий вступ */
export function SectionHead({
  kicker,
  title,
  intro,
  id,
  action,
}: {
  kicker: string;
  title: string;
  intro?: string;
  id: string;
  action?: React.ReactNode;
}) {
  return (
    <div
      data-reveal=""
      className="mb-9 flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-10"
    >
      <div>
        <Kicker>{kicker}</Kicker>
        <h2 id={id} className="mt-3 text-h2">
          {title}
        </h2>
      </div>
      <div className="flex flex-col gap-4 md:max-w-md md:items-end">
        {intro ? (
          <p className="text-[0.9375rem] leading-relaxed text-fg-muted md:text-right">{intro}</p>
        ) : null}
        {action}
      </div>
    </div>
  );
}

export function LandingHero({
  t,
  price,
  bottleLabel,
  orderHref,
  catalogHref,
  tight = false,
}: {
  t: L;
  price: string;
  bottleLabel: string;
  orderHref: string;
  catalogHref: string;
  /** Менший відступ знизу — коли одразу під першим екраном починається вода (занурення) */
  tight?: boolean;
}) {
  return (
    // id="hero" — за ним липка панель знизу (StickyOrderBar) знає, коли перший екран прокручено
    <section id="hero-desk" aria-labelledby="hero-title-desk" className="relative overflow-hidden">
      <div
        className={cn(
          "container-page grid items-center gap-10 pt-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:pt-16",
          tight ? "pb-4 lg:pb-6" : "pb-16 lg:pb-24",
        )}
      >
        <div>
          <p className="inline-flex items-center gap-2 rounded-full bg-ice-200 px-3.5 py-2 text-[0.6875rem] font-extrabold tracking-[0.08em] text-deep-800 uppercase dark:bg-surface-2 dark:text-fg">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />
            {t.eyebrow}
          </p>
          <h1
            id="hero-title-desk"
            className="mt-6 max-w-[18ch] text-[clamp(2.5rem,1.6rem+3.6vw,4.5rem)] leading-[1] font-extrabold tracking-[-0.055em]"
          >
            {t.title} <span className="text-primary">{t.titleAccent}</span>
          </h1>
          <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-fg-muted">{t.lead}</p>
          <p className="mt-6 text-2xl font-extrabold tracking-[-0.02em]">
            {t.pricePrefix}{" "}
            <span className="text-primary tabular" data-placeholder="">
              {price}
            </span>
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href={orderHref} className={buttonClass({ size: "lg" })}>
              {t.ctaOrder}
              <span aria-hidden="true">↗</span>
            </a>
            <Link href={catalogHref} className={buttonClass({ size: "lg", variant: "secondary" })}>
              {t.ctaCatalog}
            </Link>
          </div>
          <ul className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-fg-muted">
            {t.trust.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <span className="grid size-6 place-items-center rounded-full bg-ice-200 text-primary dark:bg-surface-2">
                  <Icon name="check" className="size-3.5" strokeWidth={2.4} />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* Ілюстрація: бутель у мʼятній «сфері» й дві плаваючі картки */}
        <div className="relative isolate min-h-[440px] sm:min-h-[500px] lg:min-h-[540px]">
          {/* 3D-бутель; поки вантажиться (або на дуже слабких пристроях) — ілюстрація в мʼятній «сфері» */}
          <Bottle3D
            media="(min-width: 1024px)"
            label={bottleLabel}
            fallback={
              // Кадр того самого 3D-бутля (етикеткою вперед), у тому ж масштабі й місці, що й перший кадр сцени:
              // поки вантажиться 3D — видно його «фото», а потім воно непомітно змінюється живою моделлю.
              // На вузьких екранах сцена показує бутель трохи меншим (див. resize у bottle-scene) — так само і тут.
              <Image
                src="/images/bottle/eiyva-bottle-hero.v2.webp"
                alt=""
                width={1034}
                height={1080}
                priority
                sizes="(min-width: 640px) 540px, 400px"
                className="absolute top-[6.6%] left-1/2 h-[86.8%] w-auto max-w-none -translate-x-1/2 sm:top-0 sm:h-full"
              />
            }
          />
          <FloatCard icon="drop" title={t.floatOneTitle} text={t.floatOneText} className="top-[14%] left-0 lg:top-[17%] lg:-left-12" />
          <FloatCard
            icon="home"
            title={t.floatTwoTitle}
            text={t.floatTwoText}
            className="right-0 bottom-[4%] lg:-right-12 lg:bottom-[6%]"
          />
        </div>
      </div>
    </section>
  );
}

function FloatCard({
  icon,
  title,
  text,
  className,
}: {
  icon: "drop" | "home";
  title: string;
  text: string;
  className?: string;
}) {
  return (
    <div
      // Картки стоять збоку від бутля: ліва — на рівні плечей (там бутель вужчий), права — біля дна,
      // щоб не закривати кришку й етикетку;
      // на телефоні — вужчі й компактніші
      className={`absolute z-10 max-w-[9.75rem] rounded-card border border-line bg-surface/90 px-3 py-2.5 shadow-lift backdrop-blur sm:max-w-[13.5rem] sm:px-4 sm:py-3 ${className ?? ""}`}
    >
      <p className="flex items-center gap-2 text-[0.8125rem] font-bold sm:text-sm">
        <span className="grid size-7 place-items-center rounded-[9px] bg-ice-200 text-primary dark:bg-surface-2">
          <Icon name={icon} className="size-4" />
        </span>
        {title}
      </p>
      <p className="mt-1 text-[0.6875rem] leading-snug text-fg-muted sm:text-xs">{text}</p>
    </div>
  );
}

export function WhySection({ t }: { t: L }) {
  return (
    <section aria-labelledby="why-title-desk" className="py-16 lg:py-24">
      <div className="container-page">
        <SectionHead id="why-title-desk" kicker={t.whyKicker} title={t.whyTitle} intro={t.whyIntro} />
        <ul className="grid gap-4 md:grid-cols-3">
          {t.why.map((item, i) => (
            <li
              key={item.title}
              data-reveal=""
              style={{ "--i": i } as React.CSSProperties}
              className="rounded-block border border-line bg-surface/70 p-6 lg:p-7"
            >
              <span className="grid size-12 place-items-center rounded-[15px] bg-ice-200 text-primary dark:bg-surface-2">
                <Icon name={isIconName(item.icon) ? item.icon : "drop"} className="size-6" />
              </span>
              <h3 className="mt-6 text-h3">{item.title}</h3>
              <p className="mt-3 text-[0.9375rem] leading-relaxed text-fg-muted">{item.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** «Як замовити»: три кроки від вибору до дверей + кнопка до блоку замовлення. */
export function StepsSection({ t, orderHref }: { t: L; orderHref: string }) {
  return (
    <section aria-labelledby="steps-title-desk" className="landing-band py-16 lg:py-24">
      <div className="container-page">
        <SectionHead id="steps-title-desk" kicker={t.stepsKicker} title={t.stepsTitle} intro={t.stepsIntro} />
        <ol className="grid gap-4 md:grid-cols-3">
          {t.steps.map((step, i) => (
            <li
              key={step.title}
              data-reveal=""
              style={{ "--i": i } as React.CSSProperties}
              className="step-card relative rounded-block p-6 lg:p-7"
            >
              <div className="flex items-center justify-between">
                <span className="grid size-12 place-items-center rounded-[15px] bg-ice-200 text-primary dark:bg-surface-2">
                  <Icon name={isIconName(step.icon) ? step.icon : "drop"} className="size-6" />
                </span>
                <span aria-hidden="true" className="text-5xl leading-none font-extrabold tracking-[-0.04em] step-num">
                  {String(i + 1).padStart(2, "0")}
                </span>
              </div>
              <h3 className="mt-6 text-h3">{step.title}</h3>
              <p className="mt-3 text-[0.9375rem] leading-relaxed text-fg-muted">{step.text}</p>
            </li>
          ))}
        </ol>
        <div data-reveal="" className="mt-8 flex justify-center">
          <a href={orderHref} className={buttonClass({ size: "lg" })}>
            {t.stepsCta}
          </a>
        </div>
      </div>
    </section>
  );
}

export function FaqSection({ t, soonest }: { t: L; soonest: string }) {
  return (
    <section aria-labelledby="faq-title-desk" className="landing-band py-16 lg:py-24">
      <div className="container-page grid gap-8 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16">
        <div data-reveal="">
          <Kicker>{t.faqKicker}</Kicker>
          <h2 id="faq-title-desk" className="mt-3 text-h2">
            {t.faqTitle}
          </h2>
          <p className="mt-4 max-w-sm text-[0.9375rem] leading-relaxed text-fg-muted">{t.faqIntro}</p>
        </div>
        <div data-reveal="" className="border-t border-line">
          {t.faq.map((item) => (
            <details key={item.q} className="group border-b border-line py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-base font-bold [&::-webkit-details-marker]:hidden">
                {item.q}
                <span
                  aria-hidden="true"
                  className="text-2xl leading-none font-normal text-primary transition-transform group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="mt-3 text-[0.9375rem] leading-relaxed text-fg-muted">
                {item.a.replace("{soonest}", soonest)}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CtaPanel({ t, href }: { t: L; href: string }) {
  return (
    <section className="pt-4 pb-20 lg:pb-28">
      <div className="container-page">
        <div
          data-reveal=""
          className="relative flex flex-col items-start justify-between gap-7 overflow-hidden rounded-block bg-primary px-6 py-9 text-on-primary sm:px-10 sm:py-11 md:flex-row md:items-center"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-36 right-[18%] size-72 rounded-full border border-white/20"
          />
          <div className="relative">
            <h2 className="max-w-xl text-h2">{t.ctaTitle}</h2>
            <p className="mt-3 opacity-85">{t.ctaText}</p>
          </div>
          <Link
            href={href}
            className={buttonClass({
              size: "lg",
              variant: "inverse",
              className: "relative shrink-0 text-primary",
            })}
          >
            {t.ctaButton}
            <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
