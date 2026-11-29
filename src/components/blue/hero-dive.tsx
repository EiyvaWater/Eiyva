"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import type { Messages } from "@/i18n/messages/uk";
import { Icon } from "@/components/ui/icon";

type Spec = { label: string; value: string; unit: string };
type Film = {
  /** кадри фільму: <frames>/0001.webp… (рідна роздільність 720p, без масштабування) */
  frames: string;
  count: number;
  /** частка фільму, де бутель «приземляється» під водою (поза з макета) */
  landAt: number;
};
type Scheme = "day" | "night";
type Films = Record<Scheme, { desktop: Film | null; mobile: Film | null }>;

const DAY_DESKTOP: Film = { frames: "/media/hero/v3/day/film-desktop", count: 361, landAt: 0.72 };
const DAY_MOBILE: Film = { frames: "/media/hero/v3/day/film-mobile", count: 361, landAt: 0.72 };
const NIGHT_DESKTOP: Film = { frames: "/media/hero/v3/night/film-desktop", count: 361, landAt: 0.72 };
const NIGHT_MOBILE: Film = { frames: "/media/hero/v3/night/film-mobile", count: 361, landAt: 0.72 };

/**
 * Фільм першого екрана (Seedance 2.5, реальний бутель): над морем → падіння → сплеск → під воду → завмирає етикеткою.
 * День — світла тема, ніч — темна (окремі зйомки, не фільтр). Поки якоїсь версії немає — береться найближча наявна.
 */
export const HERO_FILMS: Films = {
  day: { desktop: DAY_DESKTOP, mobile: DAY_MOBILE },
  night: { desktop: NIGHT_DESKTOP, mobile: NIGHT_MOBILE },
};

/** Перший і останній кадр — постери (без JS / reduced-motion показуємо останній: поза з макета). */
const frameSrc = (f: Film, i: number) => `${f.frames}/${String(i).padStart(4, "0")}.webp`;

function pick(films: Films, scheme: Scheme, mobile: boolean): Film | null {
  const order: [Scheme, "desktop" | "mobile"][] = [
    [scheme, mobile ? "mobile" : "desktop"],
    [scheme, mobile ? "desktop" : "mobile"],
    ["day", mobile ? "mobile" : "desktop"],
    ["day", mobile ? "desktop" : "mobile"],
  ];
  for (const [s, d] of order) {
    const f = films[s][d];
    if (f) return f;
  }
  return null;
}

// день/ніч за темою сайту (атрибут data-theme на <html>)
function subscribeTheme(onChange: () => void) {
  const mo = new MutationObserver(onChange);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => mo.disconnect();
}
const readScheme = (): Scheme => (document.documentElement.dataset.theme === "dark" ? "night" : "day");
const serverScheme = (): Scheme => "day";

/**
 * Перший екран (макет docs/design/blue/desktop-b.webp, mobile.webp).
 * Фільм за прокруткою: сцена «липне» до екрана (sticky) у високій секції, номер кадру = прогрес прокрутки
 * (GSAP ScrollTrigger, scrub). Після приземлення проявляються картки й «таблетка».
 * Заголовок і кнопка замовлення видно весь час. Прокрутка нативна (без закріплення сторінки).
 * Без JS / reduced-motion / Save-Data — звичайний екран: кінцевий кадр фільму й увесь текст.
 */
export function HeroDive({
  m,
  spec,
  deliveryLabel,
  soonest,
  orderHref,
  ctaLabel,
  films = HERO_FILMS,
}: {
  m: Messages["motionHome"];
  spec: Spec;
  deliveryLabel: string;
  soonest: string;
  orderHref: string;
  ctaLabel: string;
  films?: Films;
}) {
  const rootRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scheme = useSyncExternalStore(subscribeTheme, readScheme, serverScheme);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!root || !canvas || !ctx) return;
    const film = pick(films, scheme, window.matchMedia("(max-width: 767px)").matches);
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (!film || window.matchMedia("(prefers-reduced-motion: reduce)").matches || conn?.saveData) return;

    let cancelled = false;
    let progress = 0;
    let raf = 0;
    let revert: (() => void) | undefined;
    const frames: (HTMLImageElement | null)[] = new Array(film.count).fill(null);

    // полотно — рівно в розмірі кадру (720p); розтягує лише CSS object-fit: cover, один раз
    const resize = () => {
      const img = frames.find((f) => f);
      if (img && (canvas.width !== img.naturalWidth || canvas.height !== img.naturalHeight)) {
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
      }
      draw();
    };
    function nearest(t: number) {
      for (let d = 0; d < frames.length; d++) {
        const a = frames[t - d] ?? frames[t + d];
        if (a) return a;
      }
      return null;
    }
    function draw() {
      if (!ctx || !canvas || !film) return;
      const img = nearest(Math.round(progress * (film.count - 1)));
      if (img) ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    }
    const load = (src: string) =>
      new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.decoding = "async";
        img.src = src;
        img
          .decode()
          .then(() => resolve(img))
          .catch(() => resolve(null));
      });

    delete root.dataset.ready;
    root.dataset.live = "";
    root.dataset.phase = "top";
    // кадри: перший → кожен 6-й (грубо) → решта, 6 запитів паралельно
    const order: number[] = [];
    for (let i = 0; i < film.count; i += 6) order.push(i);
    for (let i = 0; i < film.count; i++) if (i % 6) order.push(i);
    let k = 0;
    const worker = async () => {
      while (k < order.length && !cancelled) {
        const i = order[k++];
        frames[i] = await load(frameSrc(film, i + 1));
        if (cancelled) return;
        if (i === 0) {
          resize();
          root.dataset.ready = "";
        } else {
          cancelAnimationFrame(raf);
          raf = requestAnimationFrame(draw);
        }
      }
    };
    void Promise.all(Array.from({ length: 6 }, worker));

    const setPhase = (p: number) => {
      const phase = p < 0.04 ? "top" : p < film.landAt ? "dive" : "landed";
      if (root.dataset.phase !== phase) root.dataset.phase = phase;
    };

    Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);
      const gctx = gsap.context(() => {
        ScrollTrigger.create({
          trigger: root,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.35,
          onUpdate: (self) => {
            progress = self.progress;
            setPhase(progress);
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(draw);
          },
        });
        ScrollTrigger.refresh();
      }, root);
      revert = () => gctx.revert();
    });

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    // прозора шапка, поки фільм на екрані
    const html = document.documentElement;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) html.dataset.overFilm = "";
        else delete html.dataset.overFilm;
      },
      { rootMargin: "-72px 0px -100% 0px" },
    );
    io.observe(root);
    return () => {
      io.disconnect();
      delete html.dataset.overFilm;
      cancelled = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      revert?.();
      delete root.dataset.live;
      delete root.dataset.phase;
      delete root.dataset.ready;
    };
  }, [films, scheme]);

  // постери для кожної теми й екрана (CSS показує потрібний)
  const posters = (["day", "night"] as const).map((s) => {
    const desk = pick(films, s, false);
    const mob = pick(films, s, true);
    if (!desk || !mob) return null;
    return (
      <div key={s} className={`hd-posters hd-posters--${s}`}>
        <picture className="hd-poster hd-poster--rest">
          <source media="(max-width: 767px)" srcSet={frameSrc(mob, mob.count)} />
          <img src={frameSrc(desk, desk.count)} alt="" fetchPriority={s === "day" ? "high" : "low"} decoding="async" />
        </picture>
        <picture className="hd-poster hd-poster--top">
          <source media="(max-width: 767px)" srcSet={frameSrc(mob, 1)} />
          <img src={frameSrc(desk, 1)} alt="" decoding="async" />
        </picture>
      </div>
    );
  });

  return (
    <section ref={rootRef} aria-labelledby="hero-title" className="hd" data-scheme={scheme}>
      <div className="hd-sticky">
        <div aria-hidden="true" className="hd-media">
          {posters}
          <canvas ref={canvasRef} className="hd-canvas" />
        </div>

        <div className="container-page hd-ui">
          <h1 id="hero-title" className="hd-title bx-display">
            {m.heroTitle}
          </h1>
          <div className="hd-stage">
            <div className="bx-glass bx-glass--scene hd-card hd-card--l hd-late">
              <span className="hd-card-num tabular">
                {spec.value}
                <small> {spec.unit}</small>
              </span>
              <span className="hd-card-label">{spec.label}</span>
            </div>
            <div className="hd-gap" />
            <div className="bx-glass bx-glass--scene hd-card hd-card--r hd-late">
              <Icon name="truck" className="size-7 shrink-0 opacity-80" />
              <span>
                <span className="hd-card-title">{deliveryLabel}</span>
                <span className="hd-card-label">{soonest}</span>
              </span>
            </div>
          </div>
          <p className="hd-lead bx-lead">{m.heroLead}</p>
          <p className="bx-glass bx-glass--scene hd-pill hd-late">
            <span className="tabular">
              {spec.value} {spec.unit}
            </span>
            <span aria-hidden="true">·</span>
            <span>{soonest}</span>
          </p>
          <a href={orderHref} data-magnet="" className="hd-cta bx-btn bx-btn--glow bx-btn--lg">
            {ctaLabel}
          </a>
          <a href={orderHref} className="hd-scroll">
            {m.scrollHint}
            <span aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
