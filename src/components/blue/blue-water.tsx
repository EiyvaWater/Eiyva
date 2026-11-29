"use client";

import { useEffect, useRef } from "react";

/**
 * Рух води поверх нерухомої «плити» (фото підводного світу): пузирі, що піднімаються з легким хитанням,
 * і дрібні частинки в товщі. Лише 2D-canvas, без бібліотек; малюємо тільки коли блок на екрані.
 * При prefers-reduced-motion — один нерухомий кадр.
 */
export function BlueWater() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    type P = { x: number; y: number; r: number; v: number; ph: number; a: number; bubble: boolean };
    let items: P[] = [];

    const spawn = (bubble: boolean, anyY: boolean): P => {
      // пузирі — ближче до країв (центр лишається для бутля), частинки — всюди
      const edge = Math.random() < 0.5 ? Math.random() * 0.28 : 0.72 + Math.random() * 0.28;
      return {
        x: (bubble ? edge : Math.random()) * w,
        y: anyY ? Math.random() * h : h + 20,
        r: bubble ? 2 + Math.random() * 7 : 0.6 + Math.random() * 1.4,
        v: bubble ? 18 + Math.random() * 30 : 4 + Math.random() * 9,
        ph: Math.random() * Math.PI * 2,
        a: bubble ? 0.35 + Math.random() * 0.4 : 0.15 + Math.random() * 0.35,
        bubble,
      };
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const narrow = w < 768;
      items = [
        ...Array.from({ length: narrow ? 14 : 26 }, () => spawn(true, true)),
        ...Array.from({ length: narrow ? 40 : 90 }, () => spawn(false, true)),
      ];
    };

    const draw = (t: number, dt: number) => {
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < items.length; i++) {
        const p = items[i];
        p.y -= p.v * dt;
        const x = p.x + Math.sin(t * (p.bubble ? 1.6 : 0.5) + p.ph) * (p.bubble ? 6 : 10);
        if (p.y < -20) items[i] = spawn(p.bubble, false);
        const fade = Math.max(0, Math.min(1, p.y / (h * 0.25))); // біля поверхні зникають
        if (p.bubble) {
          const g = ctx.createRadialGradient(x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.1, x, p.y, p.r);
          g.addColorStop(0, `rgba(255,255,255,${0.9 * p.a * fade})`);
          g.addColorStop(0.55, `rgba(190,240,255,${0.18 * p.a * fade})`);
          g.addColorStop(1, `rgba(190,240,255,${0.55 * p.a * fade})`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(200,240,255,${p.a * fade})`;
          ctx.fillRect(x, p.y, p.r, p.r);
        }
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    if (reduced) {
      draw(0, 0);
      return () => ro.disconnect();
    }

    let raf = 0;
    let last = performance.now();
    let visible = true;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (visible) draw(now / 1000, dt);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      last = performance.now();
    });
    io.observe(canvas);
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="bh-water" />;
}
