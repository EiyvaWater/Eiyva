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
    const nav = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean; effectiveType?: string };
    };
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

/* ---------- Накладка «крізь поверхню»: VFX-елемент Higgsfield на чорному (лінія води й рідкі пузирі), screen ---------- */
const PLUNGE_COUNT = 121;
/** Лінія води на кадрі елемента — на 19 % висоти від верху */
const LINE_Y = 0.19;
/** VFX-елемент: лінія води (стоїть на LINE_Y) і рідкі пузирі над нею — один для всіх екранів (cover обрізає боки) */
const PLUNGE_DIR = "/media/ocean/line";

/** Кадри вантажаться у фоні (перший → кожен 6-й → решта); draw малює найближчий готовий у полотно його розміру. */
function plungeFrames(canvas: HTMLCanvasElement, dir: string, light: boolean) {
  const ctx = canvas.getContext("2d");
  // кадри тримаємо як ImageBitmap (вже розкодовані — без ривка при першому малюванні);
  // на телефоні — кожен другий і вдвічі менші: ~60 МБ пам'яті замість ~450
  const frames: (ImageBitmap | null)[] = new Array(PLUNGE_COUNT).fill(null);
  const stepN = light ? 2 : 1;
  const width = light ? 640 : 1280;
  let cancelled = false;
  const order: number[] = [];
  for (let i = 0; i < PLUNGE_COUNT; i += 6) order.push(i);
  for (let i = 0; i < PLUNGE_COUNT; i += stepN) if (i % 6) order.push(i);
  let k = 0;
  const worker = async () => {
    while (k < order.length && !cancelled) {
      const i = order[k++];
      const img = new Image();
      img.decoding = "async";
      img.src = `${dir}/${String(i + 1).padStart(4, "0")}.webp`;
      try {
        await img.decode();
        const bmp = await createImageBitmap(img, { resizeWidth: width, resizeQuality: "high" });
        if (cancelled) bmp.close();
        else frames[i] = bmp;
      } catch {
        /* кадр не завантажився — візьмемо сусідній */
      }
    }
  };
  void Promise.all(Array.from({ length: 4 }, worker));
  return {
    /** Плавно: два сусідні кадри змішуються за дробовою частиною — без «сходинок» при прокрутці */
    draw(t: number) {
      const f = Math.min(1, Math.max(0, t)) * (PLUNGE_COUNT - 1);
      const near = (at: number) => {
        for (let d = 0; d < PLUNGE_COUNT; d++) {
          const img = frames[at - d] ?? frames[at + d];
          if (img) return img;
        }
        return null;
      };
      const a = near(Math.floor(f));
      const b = frames[Math.ceil(f)];
      if (!a || !ctx) return;
      if (canvas.width !== a.width) {
        canvas.width = a.width;
        canvas.height = a.height;
      }
      ctx.globalAlpha = 1;
      ctx.drawImage(a, 0, 0, canvas.width, canvas.height);
      if (b && b !== a) {
        ctx.globalAlpha = f - Math.floor(f);
        ctx.drawImage(b, 0, 0, canvas.width, canvas.height);
        ctx.globalAlpha = 1;
      }
    },
    cancel() {
      cancelled = true;
      frames.forEach((f) => f?.close());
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

/** Код сцени (three.js) починає вантажитись одразу з модулем головної, а не після першого ефекту React */
let scenePromise: Promise<typeof import("./ocean-scene")> | null = null;
const loadScene = () => (scenePromise ??= import("./ocean-scene"));
if (typeof window !== "undefined") void loadScene();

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
    // кадр айсберга й карта глибини — першими й з високим пріоритетом: айсберг має з'явитися разом із водою
    for (const href of ["/media/ocean/ice-clear.v2.webp", "/media/ocean/ice-clear-depth.v2.webp"]) {
      if (document.head.querySelector(`link[href="${href}"]`)) continue;
      const l = document.createElement("link");
      l.rel = "preload";
      l.as = "image";
      l.href = href;
      l.setAttribute("fetchpriority", "high");
      document.head.appendChild(l);
    }
    // модель і декодер — лише для ?ice=mesh; основний варіант («живе фото») їх не потребує
    const meshMode = new URLSearchParams(window.location.search).get("ice") === "mesh";
    for (const href of !meshMode
      ? []
      : ["/models/iceberg.glb", "/draco/draco_wasm_wrapper.js", "/draco/draco_decoder.wasm"]) {
      if (document.head.querySelector(`link[href="${href}"]`)) continue;
      const l = document.createElement("link");
      l.rel = "preload";
      l.as = "fetch";
      l.crossOrigin = "anonymous";
      l.href = href;
      document.head.appendChild(l);
    }

    let cancelled = false;
    let api: Awaited<ReturnType<(typeof import("./ocean-scene"))["mountOceanScene"]>> | null = null;
    let raf = 0;
    const progress = () => {
      const r = el.getBoundingClientRect();
      return Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - window.innerHeight)));
    };
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const p = progress();
        api?.setProgress(p);
        el.style.setProperty("--oc-p", p.toFixed(3));
      });
    };
    const io = new IntersectionObserver(([e]) => api?.setActive(e.isIntersecting), {
      rootMargin: "100px 0px",
    });
    // накладка переходу: кадри під тему й ширину екрана
    const pl = plunge.current;
    const frames = pl ? plungeFrames(pl, PLUNGE_DIR, tier === "low") : null;
    const last = { op: "", ft: -1, tr: "" };
    const onCamera = (y: number, waterlineY: number) => {
      if (!pl) return;
      // від +0,4 до −2,2: камера торкається поверхні, лінія води з бліком іде разом зі справжньою
      // поверхнею сцени, до неї піднімаються рідкі пузирі; далі все м'яко згасає
      const t = (0.4 - y) / 2.6;
      const a = t <= 0 || t >= 1 ? 0 : Math.min(1, t * 6, (1 - t) * 3);
      // оновлюємо лише те, що змінилось: інакше стилі й два повнокадрові drawImage — щокадру
      const op = a.toFixed(2);
      if (op !== last.op) {
        last.op = op;
        pl.style.opacity = op;
      }
      if (a > 0.01) {
        const ft = Math.round((0.12 + t * 0.72) * 600) / 600;
        if (ft !== last.ft) {
          last.ft = ft;
          frames?.draw(ft);
        }
        const tr = `translate3d(0, ${((waterlineY - LINE_Y) * 100).toFixed(1)}%, 0)`;
        if (tr !== last.tr) {
          last.tr = tr;
          pl.style.transform = tr;
        }
      }
    };

    const mo = new MutationObserver(() => {
      api?.setTheme(readPalette());
    });

    loadScene()
      .then(({ mountOceanScene }) => {
        if (cancelled) return;
        api = mountOceanScene(h, {
          quality: tier,
          palette: readPalette(),
          reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          onReady: () => setReady(true),
          // основний — «жива фотографія» (кадр Higgsfield із картою глибини); ?ice=mesh — 3D-модель айсберга
          icePhoto: new URLSearchParams(window.location.search).get("ice") !== "mesh",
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
      {/* шкала глибини (декор): 0 м — поверхня, далі вниз; точка йде за прокруткою */}
      <div aria-hidden="true" className="oc-depth">
        <span style={{ top: "0%" }}>0 м</span>
        <span style={{ top: "50%" }}>10 м</span>
        <span style={{ top: "100%" }}>30 м</span>
        <i />
      </div>
      {children}
    </div>
  );
}
