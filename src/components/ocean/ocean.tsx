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
    const mo = new MutationObserver(() => api?.setTheme(readPalette()));

    import("./ocean-scene")
      .then(({ mountOceanScene }) => {
        if (cancelled) return;
        api = mountOceanScene(h, {
          quality: tier,
          palette: readPalette(),
          reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          onReady: () => setReady(true),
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
    };
  }, []);

  return (
    <div ref={root} className={cn("ocean", className)} data-ready={ready ? "" : undefined}>
      <div aria-hidden="true" className="ocean-stage">
        <div ref={host} className="ocean-canvas" />
      </div>
      {children}
    </div>
  );
}
