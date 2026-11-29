"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type FilmSet = {
  /** папка кадрів у public: /media/film/<dir>/0001.webp… */
  dir: string;
  count: number;
  /** перший кадр — постер (перший екран, без JS, reduced-motion) */
  poster: string;
};

/**
 * «Фільм на прокрутці» (рівень продуктових сторінок / motionsites): кадри AI-відео з реальним бутлем
 * (сцени A1–A4, Higgsfield) малюються на canvas, що «липне» до екрана (position: sticky) усередині високого
 * блока, а розділи тексту (children) звичайно прокручуються поверх нього. Номер кадру = прогрес прокрутки
 * блока (GSAP ScrollTrigger, scrub). Прокрутка — нативна, без закріплення сторінки (CLAUDE.md §5).
 *
 * - Текст — серверний HTML (SEO, без JS усе видно); canvas — декор (aria-hidden).
 * - Окремі набори для телефона й комп'ютера; ніч — поки ті самі кадри, затемнені (до нічних відео).
 * - Завантаження: постер одразу, далі кожен 8-й кадр (грубо), потім решта, 6 запитів паралельно;
 *   малюється найближчий завантажений кадр. Без JS / reduced-motion — нерухомий постер.
 * - Елементи [data-film-reveal] у розділах проявляються при вході на екран (opacity/transform).
 */
export function ScrollFilm({
  desktop,
  mobile,
  className,
  children,
}: {
  desktop: FilmSet;
  mobile: FilmSet;
  className?: string;
  children: ReactNode;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let cancelled = false;
    let progress = 0;
    let set: FilmSet | null = null;
    let frames: (HTMLImageElement | null)[] = [];
    let raf = 0;
    let revert: (() => void) | undefined;
    const phone = window.matchMedia("(max-width: 767px)");

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      draw();
    };

    function nearest(target: number) {
      for (let d = 0; d < frames.length; d++) {
        const a = frames[target - d];
        if (a) return a;
        const b = frames[target + d];
        if (b) return b;
      }
      return null;
    }

    function draw() {
      if (!set || !ctx || !canvas) return;
      const img = nearest(Math.round(progress * (set.count - 1)));
      if (!img) return;
      const cw = canvas.width;
      const ch = canvas.height;
      const s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
      const w = img.naturalWidth * s;
      const h = img.naturalHeight * s;
      ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
    }
    const requestDraw = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(draw);
    };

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

    const loadSet = async () => {
      const next = phone.matches ? mobile : desktop;
      if (set === next) return;
      set = next;
      const mine = next;
      frames = new Array(next.count).fill(null);
      const order: number[] = [];
      for (let i = 0; i < next.count; i += 8) order.push(i);
      for (let i = 0; i < next.count; i++) if (i % 8) order.push(i);
      let k = 0;
      const worker = async () => {
        while (k < order.length && !cancelled && set === mine) {
          const i = order[k++];
          const img = await load(`${mine.dir}/${String(i + 1).padStart(4, "0")}.webp`);
          if (cancelled || set !== mine) return;
          frames[i] = img;
          if (i === 0) {
            resize();
            root.setAttribute("data-film-ready", "");
          } else requestDraw();
        }
      };
      await Promise.all(Array.from({ length: 6 }, worker));
    };

    void loadSet();
    Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);
      root.setAttribute("data-film-live", "");
      const gctx = gsap.context(() => {
        ScrollTrigger.create({
          trigger: root,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.4,
          onUpdate: (self) => {
            progress = self.progress;
            requestDraw();
          },
        });
        for (const el of root.querySelectorAll<HTMLElement>("[data-film-reveal]")) {
          gsap.fromTo(
            el,
            { autoAlpha: 0, y: 60 },
            {
              autoAlpha: 1,
              y: 0,
              ease: "power2.out",
              scrollTrigger: { trigger: el, start: "top 85%", end: "top 45%", scrub: 0.6 },
            },
          );
        }
      }, root);
      revert = () => gctx.revert();
    });

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const onChange = () => void loadSet();
    phone.addEventListener("change", onChange);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      phone.removeEventListener("change", onChange);
      revert?.();
    };
  }, [desktop, mobile]);

  return (
    <div ref={rootRef} className={cn("bx-film", className)}>
      <div aria-hidden="true" className="bx-film-screen">
        <picture className="bx-film-poster">
          <source media="(max-width: 767px)" srcSet={mobile.poster} />
          <img src={desktop.poster} alt="" fetchPriority="high" decoding="async" />
        </picture>
        <canvas ref={canvasRef} className="bx-film-canvas" />
        <div className="bx-film-shade" />
      </div>
      <div className="bx-film-chapters">{children}</div>
    </div>
  );
}
