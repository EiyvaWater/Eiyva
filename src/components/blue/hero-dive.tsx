"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import type { Messages } from "@/i18n/messages/uk";
import { Icon } from "@/components/ui/icon";

type Spec = { label: string; value: string; unit: string; short?: string };
type Film = {
  /** кадри: <frames>/0001.webp… (рідна роздільність 720p, без масштабування) */
  frames: string;
  count: number;
  /** частка фільму, де бутель «приземляється» під водою (поза з макета) */
  landAt: number;
};
type Scheme = "day" | "night";
type Films = Record<Scheme, { desktop: Film | null; mobile: Film | null }>;

const film = (frames: string, count: number, landAt = 0.72): Film => ({ frames, count, landAt });

/**
 * Відео-версія першого екрана (Seedance 2.5, реальний бутель): над морем → сплеск → під воду.
 * Показується, коли жива 3D-сцена недоступна (слабкий пристрій, «зменшити рух», Save-Data, ?film).
 */
export const HERO_FILMS: Films = {
  day: {
    desktop: film("/media/hero/v3/day/film-desktop", 361),
    mobile: film("/media/hero/v3/day/film-mobile", 361),
  },
  night: {
    desktop: film("/media/hero/v3/night/film-desktop", 361),
    mobile: film("/media/hero/v3/night/film-mobile", 361),
  },
};

/** Знятий у Higgsfield прохід камери крізь поверхню — накладка поверх 3D у момент занурення. */
const PLUNGE: Films = {
  day: {
    desktop: film("/media/hero/v3/day/plunge-desktop", 75),
    mobile: film("/media/hero/v3/day/plunge-mobile", 75),
  },
  night: {
    desktop: film("/media/hero/v3/night/plunge-desktop", 75),
    mobile: film("/media/hero/v3/night/plunge-mobile", 75),
  },
};
/** Відрізок прогресу, де камера перетинає поверхню (див. CAM_KEYS у dive-scene.ts) */
const PLUNGE_FROM = 0.37;
const PLUNGE_TO = 0.56;
const LIVE_LAND = 0.76;
const LABEL_SRC = {
  wide: "/images/label/eiyva-label-2048.v1.webp",
  narrow: "/images/label/eiyva-label-1024.v1.webp",
};
const BACKDROP = { day: "/media/hero/v3/day/under.webp", night: "/media/hero/v3/night/under.webp" };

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

/* ---------- Режим: жива 3D-сцена чи відео ---------- */
type Mode = "pending" | "live" | "film" | "static";
let modeCache: Mode | null = null;
function detectMode(): Mode {
  if (modeCache) return modeCache;
  const q = new URLSearchParams(window.location.search);
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || nav.connection?.saveData) {
    modeCache = "static";
    return modeCache;
  }
  let live = !q.has("film");
  if (live && !q.has("live")) {
    if ((nav.hardwareConcurrency ?? 8) < 4) live = false;
    if (nav.deviceMemory !== undefined && nav.deviceMemory < 4) live = false;
  }
  if (live) {
    try {
      const gl = document.createElement("canvas").getContext("webgl2");
      if (!gl) live = false;
      else gl.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      live = false;
    }
  }
  modeCache = live ? "live" : "film";
  return modeCache;
}
const noopSubscribe = () => () => {};
const serverMode = (): Mode => "pending";

/* ---------- Кадри: завантаження (перший → кожен 6-й → решта, 6 запитів паралельно) ---------- */
function loadFrames(f: Film, onFrame: (i: number, img: HTMLImageElement) => void) {
  let cancelled = false;
  const order: number[] = [];
  for (let i = 0; i < f.count; i += 6) order.push(i);
  for (let i = 0; i < f.count; i++) if (i % 6) order.push(i);
  let k = 0;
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
  const worker = async () => {
    while (k < order.length && !cancelled) {
      const i = order[k++];
      const img = await load(frameSrc(f, i + 1));
      if (cancelled) return;
      if (img) onFrame(i, img);
    }
  };
  void Promise.all(Array.from({ length: 6 }, worker));
  return () => {
    cancelled = true;
  };
}

/** Малює найближчий завантажений кадр у полотно рівно його розміру (CSS object-fit: cover — єдине масштабування). */
function framePainter(canvas: HTMLCanvasElement, count: number) {
  const ctx = canvas.getContext("2d");
  const frames: (HTMLImageElement | null)[] = new Array(count).fill(null);
  const nearest = (t: number) => {
    for (let d = 0; d < count; d++) {
      const a = frames[t - d] ?? frames[t + d];
      if (a) return a;
    }
    return null;
  };
  return {
    frames,
    draw(progress: number) {
      const img = nearest(Math.round(MathClamp(progress) * (count - 1)));
      if (!img || !ctx) return;
      if (canvas.width !== img.naturalWidth || canvas.height !== img.naturalHeight) {
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    },
  };
}
const MathClamp = (x: number) => Math.min(1, Math.max(0, x));

/** Прогрес прокрутки секції (GSAP ScrollTrigger) + прозора шапка, поки перший екран на екрані. */
function trackScroll(root: HTMLElement, onUpdate: (p: number) => void) {
  let revert: (() => void) | undefined;
  let cancelled = false;
  Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(([{ gsap }, { ScrollTrigger }]) => {
    if (cancelled) return;
    gsap.registerPlugin(ScrollTrigger);
    const gctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: root,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.35,
        onUpdate: (self) => onUpdate(self.progress),
      });
      ScrollTrigger.refresh();
    }, root);
    revert = () => gctx.revert();
  });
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
    cancelled = true;
    io.disconnect();
    delete html.dataset.overFilm;
    revert?.();
  };
}

const phaseOf = (p: number, landAt: number) => (p < 0.04 ? "top" : p < landAt ? "dive" : "landed");

/**
 * Перший екран (макет docs/design/blue/desktop-b.webp, mobile.webp).
 * Жива 3D-сцена (dive-scene.ts): бутель над морем → падіння, сплеск → камера пірнає (накладка Higgsfield) →
 * під водою бутель реагує на курсор, довкола — HUD-підписи з реальними даними. Прогрес = прокрутка (з інерцією).
 * Без WebGL2 / слабкий пристрій — те саме відео-кадрами; «зменшити рух» / Save-Data — статичний кадр.
 * Заголовок і кнопка замовлення видно весь час; увесь текст — серверний HTML.
 */
export function HeroDive({
  m,
  spec,
  specs,
  deliveryLabel,
  soonest,
  orderHref,
  ctaLabel,
  films = HERO_FILMS,
}: {
  m: Messages["motionHome"];
  spec: Spec;
  /** чотири характеристики для HUD: мінералізація, обʼєм, термін придатності, зберігання */
  specs: Spec[];
  deliveryLabel: string;
  soonest: string;
  orderHref: string;
  ctaLabel: string;
  films?: Films;
}) {
  const rootRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const liveRef = useRef<HTMLDivElement>(null);
  const plungeRef = useRef<HTMLCanvasElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{ setScheme: (s: Scheme) => void } | null>(null);
  const scheme = useSyncExternalStore(subscribeTheme, readScheme, serverScheme);
  const schemeRef = useRef(scheme);
  const mode = useSyncExternalStore(noopSubscribe, detectMode, serverMode);

  // день/ніч у живій сцені — без перезапуску
  useEffect(() => {
    schemeRef.current = scheme;
    sceneRef.current?.setScheme(scheme);
  }, [scheme]);

  /* ---------- Відео-кадри ---------- */
  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (mode !== "film" || !root || !canvas) return;
    const f = pick(films, scheme, window.matchMedia("(max-width: 767px)").matches);
    if (!f) return;
    let progress = 0;
    let raf = 0;
    const painter = framePainter(canvas, f.count);
    delete root.dataset.ready;
    root.dataset.live = "";
    root.dataset.phase = "top";
    const stopLoad = loadFrames(f, (i, img) => {
      painter.frames[i] = img;
      if (i === 0) root.dataset.ready = "";
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => painter.draw(progress));
    });
    const stopScroll = trackScroll(root, (p) => {
      progress = p;
      const ph = phaseOf(p, f.landAt);
      if (root.dataset.phase !== ph) root.dataset.phase = ph;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => painter.draw(progress));
    });
    return () => {
      stopLoad();
      stopScroll();
      cancelAnimationFrame(raf);
      delete root.dataset.live;
      delete root.dataset.phase;
      delete root.dataset.ready;
    };
  }, [films, scheme, mode]);

  /* ---------- Жива 3D-сцена ---------- */
  useEffect(() => {
    const root = rootRef.current;
    const host = liveRef.current;
    const hud = hudRef.current;
    const plunge = plungeRef.current;
    if (mode !== "live" || !root || !host || !hud || !plunge) return;
    const mobile = window.matchMedia("(max-width: 767px)").matches;
    let target = 0;
    let destroyed = false;
    let destroyScene: (() => void) | undefined;
    root.dataset.live = "";
    root.dataset.phase = "top";

    // накладка «крізь поверхню»: кадри Higgsfield, змішування screen, видно лише під час переходу
    let plungeFilm = pick(PLUNGE, schemeRef.current, mobile);
    let painter = plungeFilm ? framePainter(plunge, plungeFilm.count) : null;
    let stopPlunge =
      plungeFilm && painter
        ? loadFrames(plungeFilm, (i, img) => painter && (painter.frames[i] = img))
        : () => {};
    let plungeScheme = schemeRef.current;

    const stopScroll = trackScroll(root, (p) => {
      target = p;
    });

    void import("./live/dive-scene").then(({ mountDiveScene }) => {
      if (destroyed) return;
      const scene = mountDiveScene(host, {
        scheme: schemeRef.current,
        mobile,
        labelSrc: mobile ? LABEL_SRC.narrow : LABEL_SRC.wide,
        backdrop: BACKDROP,
        hud: Array.from(hud.querySelectorAll<HTMLElement>("[data-hud]")),
        getTarget: () => target,
        onProgress: (p) => {
          const ph = phaseOf(p, LIVE_LAND);
          if (root.dataset.phase !== ph) root.dataset.phase = ph;
          // перемкнути накладку, якщо змінилась тема
          if (plungeScheme !== schemeRef.current) {
            plungeScheme = schemeRef.current;
            stopPlunge();
            plungeFilm = pick(PLUNGE, plungeScheme, mobile);
            painter = plungeFilm ? framePainter(plunge, plungeFilm.count) : null;
            stopPlunge =
              plungeFilm && painter
                ? loadFrames(plungeFilm, (i, img) => painter && (painter.frames[i] = img))
                : () => {};
          }
          const t = (p - PLUNGE_FROM) / (PLUNGE_TO - PLUNGE_FROM);
          const a = t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * Math.min(1, t * 1.15));
          plunge.style.opacity = a.toFixed(3);
          if (a > 0.01) painter?.draw(0.18 + t * 0.82);
        },
        onReady: () => {
          root.dataset.ready = "";
        },
      });
      sceneRef.current = scene;
      destroyScene = scene.destroy;
    });

    return () => {
      destroyed = true;
      stopScroll();
      stopPlunge();
      destroyScene?.();
      sceneRef.current = null;
      delete root.dataset.live;
      delete root.dataset.phase;
      delete root.dataset.ready;
    };
  }, [mode]);

  // постери для кожної теми й екрана (CSS показує потрібний)
  const posters = (["day", "night"] as const).map((s) => {
    const desk = pick(films, s, false);
    const mob = pick(films, s, true);
    if (!desk || !mob) return null;
    return (
      <div key={s} className={`hd-posters hd-posters--${s}`}>
        <picture className="hd-poster hd-poster--rest">
          <source media="(max-width: 767px)" srcSet={frameSrc(mob, mob.count)} />
          <img
            src={frameSrc(desk, desk.count)}
            alt=""
            fetchPriority={s === "day" ? "high" : "low"}
            decoding="async"
          />
        </picture>
        <picture className="hd-poster hd-poster--top">
          <source media="(max-width: 767px)" srcSet={frameSrc(mob, 1)} />
          <img src={frameSrc(desk, 1)} alt="" decoding="async" />
        </picture>
      </div>
    );
  });

  // HUD: кришка → обʼєм, етикетка → мінералізація, плече → термін придатності, низ → зберігання
  const hudSpecs = [specs[1], specs[0], specs[2], specs[3]].filter(Boolean);
  const hudSide = ["r", "r", "l", "l"];
  // кришка: виноска майже горизонтальна, щоб підпис не наїжджав на підзаголовок
  const hudFlat = [true, false, false, false];

  return (
    <section ref={rootRef} aria-labelledby="hero-title" className="hd" data-scheme={scheme} data-mode={mode}>
      <div className="hd-sticky">
        <div aria-hidden="true" className="hd-media">
          {posters}
          <canvas ref={canvasRef} className="hd-canvas" />
          <div ref={liveRef} className="hd-live" />
          <canvas ref={plungeRef} className="hd-plunge" />
          <div className="hd-grid" />
          <div ref={hudRef} className="hd-hud">
            {hudSpecs.map((s, i) => (
              <div
                key={s.label}
                data-hud=""
                data-side={hudSide[i]}
                data-flat={hudFlat[i] ? "" : undefined}
                className="hd-hud-pt"
              >
                <i />
                <span className="hd-hud-ln" />
                <span className="hd-hud-txt">
                  <span className="hd-hud-code tabular">
                    EIYVA_{String(i + 1).padStart(2, "0")} / {String(hudSpecs.length).padStart(2, "0")}
                  </span>
                  <span className="hd-hud-val tabular">
                    {s.value} {s.unit}
                  </span>
                  <span className="hd-hud-lbl">{s.short ?? s.label}</span>
                </span>
              </div>
            ))}
          </div>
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
