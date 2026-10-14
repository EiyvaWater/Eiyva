"use client";

import { useEffect, useRef, useState } from "react";
import { ICEBERG } from "./iceberg-assets";

type Variant = (typeof ICEBERG.motion)[keyof typeof ICEBERG.motion];

/**
 * Анімація айсберга поверх статичної картинки.
 *
 * Відео непрозоре, тому кожен його кадр малюємо в <canvas> і вирізаємо формою айсберга
 * (прозорість статичної картинки, destination-in). CSS-маска прямо на <video> ненадійна:
 * у Chromium відео часто йде окремим GPU-шаром, і маска на ньому просто не застосовується
 * (було видно прямокутник відео). Канвас працює однаково в усіх браузерах.
 *
 * Відео вантажиться ПІСЛЯ завантаження сторінки, анімація плавно з'являється, коли намальовано перший кадр.
 * Не вантажимо при prefers-reduced-motion і економії трафіку. Поза екраном — пауза.
 */
export function IcebergMotion() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [variant, setVariant] = useState<Variant | null>(null);
  const [ready, setReady] = useState(false);

  // 1. Чи вантажити анімацію і яку
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (reduced.matches || saveData) return;

    const choose = () => {
      const cssWidth = window.matchMedia("(min-width: 1024px)").matches
        ? Math.min(window.innerWidth * 0.42, 580)
        : Math.min(window.innerWidth * 0.82, 440);
      setVariant(
        cssWidth * (window.devicePixelRatio || 1) > 620 ? ICEBERG.motion.large : ICEBERG.motion.small,
      );
    };

    if (document.readyState === "complete") {
      const id = requestAnimationFrame(choose);
      return () => cancelAnimationFrame(id);
    }
    window.addEventListener("load", choose, { once: true });
    return () => window.removeEventListener("load", choose);
  }, []);

  // 2. Малювання кадрів у канвас з вирізанням за формою
  useEffect(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !video || !ctx || !variant) return;

    const mask = new Image();
    mask.decoding = "async";
    // маска — та сама картинка, що вже показана (вона в кеші; AVIF або WebP — що обрав браузер)
    mask.src = document.querySelector<HTMLImageElement>("img.scene-art")?.currentSrc || variant.mask;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = true;
    let stopped = false;
    let raf = 0;
    let lastTime = -1;
    let shown = false;

    const draw = () => {
      if (!mask.complete || !mask.naturalWidth || video.readyState < 2) return;
      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }
      const { width, height } = canvas;
      ctx.globalCompositeOperation = "copy";
      ctx.drawImage(video, 0, 0, width, height);
      ctx.globalCompositeOperation = "destination-in";
      ctx.drawImage(mask, 0, 0, width, height);
      if (!shown) {
        shown = true;
        setReady(true);
      }
    };

    const tick = () => {
      if (stopped) return;
      if (video.currentTime !== lastTime) {
        lastTime = video.currentTime;
        draw();
      }
      raf = requestAnimationFrame(tick);
    };

    const sync = () => {
      const play = visible && !reduced.matches && !document.hidden;
      cancelAnimationFrame(raf);
      if (play) {
        video.play().catch(() => {
          // Автовідтворення заборонене (напр., енергозбереження на iPhone) — лишається статична картинка.
        });
        raf = requestAnimationFrame(tick);
      } else {
        video.pause();
      }
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    io.observe(canvas);
    reduced.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    video.addEventListener("loadeddata", draw);
    mask.addEventListener("load", draw);
    sync();

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      reduced.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      video.removeEventListener("loadeddata", draw);
      mask.removeEventListener("load", draw);
      video.pause();
    };
  }, [variant]);

  if (!variant) return null;

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        data-ready={ready || undefined}
        className="scene-art scene-art-motion pointer-events-none absolute -z-10 select-none"
      />
      {/* Джерело кадрів: саме відео не показується (лише 1 піксель, щоб браузер не зупиняв «невидиме» відео) */}
      <video
        ref={videoRef}
        src={variant.video}
        muted
        loop
        playsInline
        autoPlay
        preload="auto"
        disablePictureInPicture
        aria-hidden="true"
        tabIndex={-1}
        className="scene-motion-source pointer-events-none absolute"
        // Критичні стилі — інлайн: відео не має з'явитися на сторінці навіть без CSS
        style={{ width: 1, height: 1, opacity: 0.01, left: 0 }}
      />
    </>
  );
}
