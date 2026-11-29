import type { Messages } from "@/i18n/messages/uk";
import { Bottle3D } from "@/components/landing/bottle-3d/bottle-3d";
import { Icon } from "@/components/ui/icon";
import { BlueWater } from "./blue-water";
import "./blue.css";

type Spec = { label: string; value: string; unit: string };

/**
 * Новий дизайн головної (гілка design/motion-v2), синій напрям «під водою».
 * Макети: docs/design/blue/desktop-b.webp (комп'ютер) і mobile.webp (телефон).
 * Фон — нерухома «плита» (фото), рух (пузирі, частинки, промені) — кодом; бутель — живе 3D.
 * Факти — лише реальні дані з каталогу/словника (ніяких вигаданих «7 етапів» з макета).
 */
export function BlueHero({
  m,
  spec,
  soonest,
  deliveryLabel,
  orderHref,
  skipHref,
  ctaLabel,
  bottleLabel,
}: {
  m: Messages["motionHome"];
  spec: Spec;
  soonest: string;
  deliveryLabel: string;
  orderHref: string;
  skipHref: string;
  ctaLabel: string;
  bottleLabel: string;
}) {
  return (
    <section aria-labelledby="bh-title" className="bh">
      <div aria-hidden="true" className="bh-bg">
        {/* день і ніч — окремі плити (тема перемикає CSS, src/styles/blue.css) */}
        <picture className="bh-plate--day">
          <source media="(max-width: 767px)" srcSet="/media/blue/day-mobile.v1.webp" />
          <img src="/media/blue/day-desktop.v1.webp" alt="" className="bh-plate" fetchPriority="high" />
        </picture>
        <picture className="bh-plate--night">
          <source media="(max-width: 767px)" srcSet="/media/blue/night-mobile.v1.webp" />
          <img src="/media/blue/night-desktop.v1.webp" alt="" className="bh-plate" loading="lazy" />
        </picture>
        <div className="bh-beams">
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
        <BlueWater />
        <div className="bh-shade" />
      </div>

      <div className="container-page bh-inner">
        <h1 id="bh-title" className="bh-title">
          {m.heroTitle}
        </h1>

        <div className="bh-stage">
          <div className="bh-card bh-card--l">
            <span className="bh-card-num tabular">
              {spec.value}
              <small> {spec.unit}</small>
            </span>
            <span className="bh-card-label">{spec.label}</span>
          </div>

          <div className="bh-bottle">
            <Bottle3D
              floating
              label={bottleLabel}
              fallback={
                // eslint-disable-next-line @next/next/no-img-element -- запасне фото бутля, поки вантажиться 3D
                <img src="/images/bottle/eiyva-bottle-hero.v2.webp" alt="" className="bh-bottle-img" />
              }
            />
          </div>

          <div className="bh-card bh-card--r">
            <Icon name="truck" className="size-7 shrink-0 opacity-80" />
            <span>
              <span className="bh-card-title">{deliveryLabel}</span>
              <span className="bh-card-label">{soonest}</span>
            </span>
          </div>
        </div>

        <p className="bh-lead">{m.heroLead}</p>
        <p className="bh-pill">
          <span className="tabular">
            {spec.value} {spec.unit}
          </span>
          <span aria-hidden="true">·</span>
          <span>{soonest}</span>
        </p>
        <a href={orderHref} data-magnet="" className="bh-cta">
          {ctaLabel}
        </a>
        <a href={skipHref} className="bh-scroll">
          {m.scrollHint}
          <span aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
