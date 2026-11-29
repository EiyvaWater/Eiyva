"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { OceanPalette, OceanQuality } from "./ocean-scene";
import "./ocean.css";

type Tier = OceanQuality | "off";

/** Якість сцени: ?ocean=high|low|off для перевірки; слабкі пристрої — low, без WebGL2/економія трафіку — off. */
function pickTier(): Tier {
  try {
    const forced = new URLSearchParams(window.location.search).get("ocean");
    if (forced === "high" || forced === "low" || forced === "off") return forced;
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } };
    if (nav.connection?.saveData) return "off";
    if (nav.connection?.effectiveType === "2g" || nav.connection?.effectiveType === "slow-2g") return "off";
    if (!document.createElement("canvas").getContext("webgl2")) return "off";
    const cores = nav.hardwareConcurrency ?? 4;
    const memory = nav.deviceMemory ?? 8;
    if (cores <= 2 || memory <= 2) return "off";
    if (window.matchMedia("(pointer: coarse)").matches || cores <= 4 || window.innerWidth < 768) return "low";
    return "high";
  } catch {
    return "off";
  }
}

/* ---------- Накладка «крізь поверхню»: знятий у Higgsfield прохід камери (піна, пузирі) ---------- */
const PLUNGE_COUNT = 75;
const plungeDir = (night: boolean, mobile: boolean) =>
  `/media/ocean/plunge-${night ? "night" : "day"}-${mobile ? "mobile" : "desktop"}`;

/** Кадри вантажаться у фоні (перший → кожен 6-й → решта); draw малює найближчий готовий у полотно його розміру. */
function plungeFrames(canvas: HTMLCanvasElement, dir: string) {
  const ctx = canvas.getContext("2d");
  const frames: (HTMLImageElement | null)[] = new Array(PLUNGE_COUNT).fill(null);
  let cancelled = false;
  const order: number[] = [];
  for (let i = 0; i < PLUNGE_COUNT; i += 6) order.push(i);
  for (let i = 0; i < PLUNGE_COUNT; i++) if (i % 6) order.push(i);
  let k = 0;
  const worker = async () => {
    while (k < order.length && !cancelled) {
      const i = order[k++];
      const img = new Image();
      img.decoding = "async";
      img.src = `${dir}/${String(i + 1).padStart(4, "0")}.webp`;
      try {
        await img.decode();
        if (!cancelled) frames[i] = img;
      } catch {
        /* кадр не завантажився — візьмемо сусідній */
      }
    }
  };
  void Promise.all(Array.from({ length: 4 }, worker));
  return {
    draw(t: number) {
      const at = Math.round(Math.min(1, Math.max(0, t)) * (PLUNGE_COUNT - 1));
      let img: HTMLImageElement | null = null;
      for (let d = 0; d < PLUNGE_COUNT && !img; d++) img = frames[at - d] ?? frames[at + d] ?? null;
      if (!img || !ctx) return;
      if (canvas.width !== img.naturalWidth) {
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    },
    cancel() {
      cancelled = true;
    },
  };
}

function readPalette(): OceanPalette {
  const cs = getComputedStyle(document.documentElement);
  const v = (name: string, fb: string) => cs.getPropertyValue(name).trim() || fb;
  // палітра сцени (ocean.css: --oc-*): чиста блакитна вода вдень, майже чорна ніч у темній темі
  return {
    skyTop: v("--oc-sky-top", "#7fc0ee"),
    skyHorizon: v("--oc-sky-horizon", "#cfe8fa"),
    waterTop: v("--oc-water-top", "#1a9ae0"),
    waterMid: v("--oc-water-mid", "#1281cc"),
    d0: v("--oc-d0", "#0d68b4"),
    d1: v("--oc-d1", "#0a4e93"),
    d2: v("--oc-d2", "#07376e"),
    d3: v("--oc-d3", "#05254d"),
    ice: v("--oc-ice", "#ffffff"),
    iceUnder: v("--oc-ice-under", "#5cc2f2"),
    iceDeep: v("--oc-ice-deep", "#1d6fcc"),
  };
}

/**
 * Обгортка «океану»: під вмістом — нерухоме (fixed) полотно з 3D-айсбергом і водою, обрізане межами блоку.
 * Прогрес прокрутки блоку (0…1) опускає камеру під воду. Поки 3D вантажиться або вимкнене — видно постер
 * першого екрана (.ocean-poster у Hero: фото айсберга на CSS-градієнті), тож перший екран не чекає на three.js.
 */
export function OceanDive({ children, className }: { children: ReactNode; className?: string }) {
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const plunge = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = root.current;
    const h = host.current;
    if (!el || !h) return;
    const tier = pickTier();
    el.dataset.ocean = tier;
    if (tier === "off") return;
    // модель і декодер вантажаться паралельно з кодом сцени, а не після нього
    for (const href of ["/models/iceberg.glb", "/draco/draco_wasm_wrapper.js", "/draco/draco_decoder.wasm"]) {
      if (document.head.querySelector(`link[href="${href}"]`)) continue;
      const l = document.createElement("link");
      l.rel = "preload";
      l.as = "fetch";
      l.crossOrigin = "anonymous";
      l.href = href;
      document.head.appendChild(l);
    }

    let cancelled = false;
    let api: Awaited<ReturnType<typeof import("./ocean-scene")["mountOceanScene"]>> | null = null;
    let raf = 0;
    const progress = () => {
      const r = el.getBoundingClientRect();
      return Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - window.innerHeight)));
    };
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        api?.setProgress(progress());
      });
    };
    const io = new IntersectionObserver(([e]) => api?.setActive(e.isIntersecting), { rootMargin: "100px 0px" });
    // накладка переходу: кадри під тему й ширину екрана
    const pl = plunge.current;
    const mobile = window.matchMedia("(max-width: 767px)").matches;
    const isNight = () => document.documentElement.dataset.theme === "dark";
    let plungeNight = isNight();
    let frames = pl ? plungeFrames(pl, plungeDir(plungeNight, mobile)) : null;
    const onCamera = (y: number) => {
      if (!pl) return;
      // камера від +0,9 до −3,2: виринає піна, пролітає хмара пузирів, вода прояснюється
      const t = (0.9 - y) / 4.1;
      const a = t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * Math.min(1, t * 1.12));
      pl.style.opacity = a.toFixed(3);
      if (a > 0.01) frames?.draw(0.18 + t * 0.82);
    };
    const mo = new MutationObserver(() => {
      api?.setTheme(readPalette());
      if (pl && isNight() !== plungeNight) {
        plungeNight = isNight();
        frames?.cancel();
        frames = plungeFrames(pl, plungeDir(plungeNight, mobile));
      }
    });

    import("./ocean-scene")
      .then(({ mountOceanScene }) => {
        if (cancelled) return;
        api = mountOceanScene(h, {
          quality: tier,
          palette: readPalette(),
          reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          onReady: () => setReady(true),
          onCamera: tier === "high" || tier === "low" ? onCamera : undefined,
        });
        api.setProgress(progress());
        io.observe(el);
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll);
      })
      .catch((err: unknown) => {
        if (process.env.NODE_ENV !== "production") console.warn("[ocean]", err);
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      mo.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      api?.dispose();
      frames?.cancel();
    };
  }, []);

  return (
    <div ref={root} className={cn("ocean", className)} data-ready={ready ? "" : undefined}>
      <div aria-hidden="true" className="ocean-stage">
        <div ref={host} className="ocean-canvas" />
        <canvas ref={plunge} className="ocean-plunge" />
      </div>
      {children}
    </div>
  );
}
