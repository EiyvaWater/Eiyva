"use client";

import { useEffect, useRef, type ReactNode } from "react";
import {
  sequenceFrame,
  sequences,
  type SequenceName,
  type SequenceSet,
  type SequenceSetKey,
} from "@/lib/sequences";
import { cn } from "@/lib/cn";

/**
 * Scroll-сцена: canvas з кадрами, які «прокручуються» разом зі сторінкою (GSAP ScrollTrigger, scrub),
 * як на продуктових сторінках. Кадри — src/lib/sequences.ts (окремо телефон/комп'ютер і день/ніч).
 *
 * - Текст сцени (children) — серверний HTML: SEO і без JS усе видно. Canvas — лише декор (aria-hidden).
 * - Елементи з data-seq-step усередині children показуються по черзі за прокруткою; без JS і при
 *   prefers-reduced-motion вони просто стоять один під одним, а сцена — статичний постер без закріплення.
 * - Закріплення (pin) — на `screens` екранів (2–3, рішення власника 28.11.2026); посилання «до замовлення»
 *   видно весь час, тож анімація ніколи не блокує шлях до покупки.
 * - Кадри вантажаться, лише коли сцена близько: спершу кожен 8-й (грубо), потім решта; малюється
 *   найближчий уже завантажений кадр. Анімуються тільки transform/opacity (текст) і canvas.
 */
export function ScrollSequence({
  scene,
  screens = 2.5,
  skip,
  labelledBy,
  id,
  className,
  children,
}: {
  scene: SequenceName;
  /** довжина сцени в екранах разом із закріпленням (2–3) */
  screens?: number;
  /** посилання «Пропустити — до замовлення» (обов'язкове для закріплених сцен, screens > 1) */
  skip?: { href: string; label: string };
  labelledBy?: string;
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  const rootRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sets = sequences[scene];

  useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!root || !stage || !canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx2d = canvas.getContext("2d");
    if (!ctx2d) return;

    let cancelled = false;
    let progress = 0;
    let setKey: SequenceSetKey | null = null;
    let set: SequenceSet | null = null;
    let frames: (HTMLImageElement | null)[] = [];
    let poster: HTMLImageElement | null = null;
    let raf = 0;
    let started = false;
    let cleanupGsap: (() => void) | undefined;

    const phone = window.matchMedia("(max-width: 767px)");
    const currentKey = (): SequenceSetKey =>
      `${phone.matches ? "mobile" : "desktop"}-${document.documentElement.dataset.theme === "dark" ? "night" : "day"}`;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      draw();
    };

    // малює зображення «cover»; zoom > 1 — повільний наїзд камери (режим заглушки)
    const paint = (img: HTMLImageElement, zoom: number, shiftY: number) => {
      const cw = canvas.width;
      const ch = canvas.height;
      const scale = Math.max(cw / img.naturalWidth, ch / img.naturalHeight) * zoom;
      const w = img.naturalWidth * scale;
      const h = img.naturalHeight * scale;
      ctx2d.clearRect(0, 0, cw, ch);
      ctx2d.drawImage(img, (cw - w) / 2, (ch - h) * 0.35 + shiftY * ch, w, h);
    };

    const nearestLoaded = (target: number) => {
      for (let d = 0; d < frames.length; d++) {
        const a = frames[target - d];
        if (a) return a;
        const b = frames[target + d];
        if (b) return b;
      }
      return null;
    };

    function draw() {
      if (!set) return;
      if (set.count > 0) {
        const img = nearestLoaded(Math.round(progress * (set.count - 1)));
        if (img) paint(img, 1, 0);
      } else if (poster) {
        paint(poster, 1 + 0.14 * progress, -0.04 * progress);
      }
    }
    const requestDraw = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(draw);
    };

    const loadImage = (src: string) =>
      new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.decoding = "async";
        img.src = src;
        img
          .decode()
          .then(() => resolve(img))
          .catch(() => resolve(null));
      });

    // завантаження набору: постер → кожен 8-й кадр → решта (до 6 запитів одночасно)
    const loadSet = async () => {
      const key = currentKey();
      if (key === setKey) return;
      setKey = key;
      set = sets[key];
      frames = new Array(set.count).fill(null);
      poster = null;
      root.removeAttribute("data-seq-ready");

      const p = await loadImage(set.poster);
      if (cancelled || setKey !== key) return;
      poster = p;
      if (set.count === 0) {
        resize();
        root.setAttribute("data-seq-ready", "");
        return;
      }
      const order: number[] = [];
      for (let i = 0; i < set.count; i += 8) order.push(i);
      for (let i = 0; i < set.count; i++) if (i % 8) order.push(i);
      let next = 0;
      const worker = async () => {
        while (next < order.length && !cancelled && setKey === key) {
          const i = order[next++];
          const img = await loadImage(sequenceFrame(scene, key, i));
          if (cancelled || setKey !== key) return;
          frames[i] = img;
          if (i === 0) {
            resize();
            root.setAttribute("data-seq-ready", "");
          } else requestDraw();
        }
      };
      await Promise.all(Array.from({ length: 6 }, worker));
    };

    const start = () => {
      if (started) return;
      started = true;
      void loadSet();
      Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(([{ gsap }, { ScrollTrigger }]) => {
        if (cancelled) return;
        gsap.registerPlugin(ScrollTrigger);
        root.setAttribute("data-seq-live", "");
        const steps = Array.from(stage.querySelectorAll<HTMLElement>("[data-seq-step]"));
        const extra = Math.max(0, screens - 1);

        const gctx = gsap.context(() => {
          const tl = gsap.timeline({
            defaults: { ease: "none" },
            scrollTrigger: {
              trigger: stage,
              start: "top top",
              end: () => `+=${Math.round(window.innerHeight * extra)}`,
              pin: extra > 0,
              anticipatePin: 1,
              scrub: 0.5,
              invalidateOnRefresh: true,
              onUpdate: (self) => {
                progress = self.progress;
                requestDraw();
              },
            },
          });
          // кроки тексту: кожен з'являється й (крім останнього) зникає у своєму відрізку прокрутки
          if (steps.length > 1) {
            gsap.set(steps.slice(1), { autoAlpha: 0, y: 40 });
            const span = 1 / steps.length;
            steps.forEach((step, i) => {
              if (i > 0) tl.to(step, { autoAlpha: 1, y: 0, duration: span * 0.35 }, i * span);
              if (i < steps.length - 1)
                tl.to(step, { autoAlpha: 0, y: -40, duration: span * 0.35 }, (i + 1) * span - span * 0.3);
            });
            tl.to({}, { duration: 0 }, 1); // відрізок таймлайну = вся довжина сцени
          }
        }, root);

        cleanupGsap = () => {
          gctx.revert();
          root.removeAttribute("data-seq-live");
        };
      });
    };

    // старт, коли сцена за екран від видимої області
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          start();
          io.disconnect();
        }
      },
      { rootMargin: "100% 0px" },
    );
    io.observe(root);

    const ro = new ResizeObserver(() => {
      if (started) resize();
    });
    ro.observe(canvas);

    const onSetChange = () => {
      if (started) void loadSet();
    };
    phone.addEventListener("change", onSetChange);
    const mo = new MutationObserver(onSetChange);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      mo.disconnect();
      phone.removeEventListener("change", onSetChange);
      cleanupGsap?.();
    };
  }, [scene, screens, sets]);

  return (
    <section ref={rootRef} id={id} aria-labelledby={labelledBy} className={cn("bx-seq", className)}>
      <div ref={stageRef} className="bx-seq-stage">
        <div aria-hidden="true" className="bx-seq-media">
          {/* статичний кадр: день і ніч, телефон і комп'ютер; тема перемикає CSS */}
          <picture className="bx-seq-poster bx-seq-poster--day">
            <source media="(max-width: 767px)" srcSet={sets["mobile-day"].poster} />
            <img src={sets["desktop-day"].poster} alt="" loading="lazy" decoding="async" />
          </picture>
          <picture className="bx-seq-poster bx-seq-poster--night">
            <source media="(max-width: 767px)" srcSet={sets["mobile-night"].poster} />
            <img src={sets["desktop-night"].poster} alt="" loading="lazy" decoding="async" />
          </picture>
          <canvas ref={canvasRef} className="bx-seq-canvas" />
          <div className="bx-seq-shade" />
        </div>
        <div className="bx-seq-content container-page">{children}</div>
        {skip ? (
          <a href={skip.href} className="bx-seq-skip">
            {skip.label}
            <span aria-hidden="true">↓</span>
          </a>
        ) : null}
      </div>
    </section>
  );
}
