"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type Tier = "high" | "low" | "lite" | "off";

/**
 * Обгортка 3D-бутля: поки сцена вантажиться (або якщо 3D вимкнене) — показує звичайну ілюстрацію
 * (fallback) на тому ж місці, без зсуву макета. three.js підвантажується окремим файлом після першого екрана.
 *
 * Якість обирається автоматично:
 *  - off  — немає WebGL, «економія трафіку», інтернет 2G або дуже слабкий пристрій → лишається фото бутля;
 *  - low  — телефони й слабкі ноутбуки: те саме заломлення в половинній роздільності, без бульбашок;
 *  - high — решта.
 * Якщо під час роботи FPS падає, сцена сама знижує якість: high → low (< 42 fps) → lite (< 30 fps,
 * простий напівпрозорий пластик без заломлення).
 * Для перевірки можна примусово задати якість адресою: ?bottle=high | low | lite | off,
 * а ?bottle-debug=1 показує в куті якість, час завантаження і FPS.
 */
function pickTier(): Tier {
  try {
    const forced = new URLSearchParams(window.location.search).get("bottle");
    if (forced === "high" || forced === "low" || forced === "lite" || forced === "off") return forced;
    const nav = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean; effectiveType?: string };
    };
    // економія трафіку або дуже повільний інтернет (2G) — лишаємо фото, 3D не вантажимо зовсім
    if (nav.connection?.saveData) return "off";
    if (nav.connection?.effectiveType === "2g" || nav.connection?.effectiveType === "slow-2g") return "off";
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return "off";
    const cores = nav.hardwareConcurrency ?? 4;
    // Safari і Firefox не повідомляють обсяг памʼяті — тоді не вважаємо пристрій слабким
    const memory = nav.deviceMemory ?? 8;
    if (cores <= 2 || memory <= 2) return "off";
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    if (coarse || cores <= 4 || memory <= 4 || window.innerWidth < 768) return "low";
    return "high";
  } catch {
    return "off";
  }
}

export function Bottle3D({
  fallback,
  label,
  media,
  steady = false,
  lazy = false,
}: {
  fallback: ReactNode;
  label: string;
  /** Запускати 3D лише при цій медіаумові (напр. "(min-width: 1024px)"): на головній дві версії першого
   *  екрана — для телефона й компʼютера, і 3D має вантажитись тільки у видимій. */
  media?: string;
  /** Без нахилу й зменшення від прокрутки — бутель стоїть рівно (компʼютерна версія) */
  steady?: boolean;
  /** Вантажити 3D заздалегідь, але не одразу: коли до блоку лишається ~2 екрани прокрутки (блок замовлення внизу) */
  lazy?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [debug, setDebug] = useState<string | null>(null);

  const [go, setGo] = useState(!lazy);
  useEffect(() => {
    if (go) return;
    const el = host.current;
    if (!el) return;
    // Збирання сцени займає ~0,1 с головного потоку. Щоб не смикнути прокрутку: за ~2 екрани лише качаємо код,
    // а збираємо в паузі гортання — або вже без очікування, коли до блоку менше екрана.
    let quiet = 0;
    const start = () => setGo(true);
    const onScroll = () => {
      window.clearTimeout(quiet);
      quiet = window.setTimeout(start, 160);
    };
    const far = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        far.disconnect();
        if ((!media || window.matchMedia(media).matches) && pickTier() !== "off")
          import("./bottle-scene").catch(() => undefined); // помилку покаже основне завантаження
        window.addEventListener("scroll", onScroll, { passive: true });
        onScroll();
      },
      { rootMargin: "200% 0px" },
    );
    const near = new IntersectionObserver(([e]) => e.isIntersecting && start(), { rootMargin: "80% 0px" });
    far.observe(el);
    near.observe(el);
    return () => {
      window.clearTimeout(quiet);
      window.removeEventListener("scroll", onScroll);
      far.disconnect();
      near.disconnect();
    };
  }, [go, media]);

  useEffect(() => {
    const el = host.current;
    if (!el || !go) return;
    if (media && !window.matchMedia(media).matches) return;
    const tier = pickTier();
    el.dataset.quality = tier;
    // режим перевірки: ?bottle-debug=1 — у куті блоку видно якість, час завантаження і FPS
    const debugOn = new URLSearchParams(window.location.search).has("bottle-debug");
    const t0 = performance.now();
    const info: Record<string, string> = { якість: tier };
    const show = () =>
      debugOn &&
      setDebug(
        Object.entries(info)
          .map(([k, v]) => `${k}: ${v}`)
          .join("\n"),
      );
    show();
    if (tier === "off") return;

    let cancelled = false;
    let api: { dispose: () => void } | null = null;
    const wide = window.innerWidth >= 768 && tier === "high";
    const labelSrc = wide
      ? "/images/label/eiyva-label-2048.v1.webp"
      : "/images/label/eiyva-label-1024.v1.webp";
    // етикетку починаємо качати одразу, паралельно з three.js — до моменту збирання сцени вона вже в кеші
    const preload = new Image();
    preload.src = labelSrc;

    // three.js теж вантажимо одразу (окремим файлом), без очікування «вільного часу» браузера;
    // поки він їде, на місці стоїть фото того ж бутля, тож перший екран не чекає на 3D
    import("./bottle-scene")
      .then(({ mountBottleScene }) => {
        if (cancelled) return;
        info["three.js"] = `${Math.round(performance.now() - t0)} мс`;
        show();
        api = mountBottleScene(el, {
          quality: tier,
          labelSrc,
          reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          steady,
          allowDrag: true, // мишею і пальцем (горизонтальний свайп)
          onReady: () => {
            setReady(true);
            info["3D готове"] = `${Math.round(performance.now() - t0)} мс`;
            show();
          },
          onQualityChange: (q) => {
            el.dataset.quality = q;
            info["якість"] = `${q} (знижено автоматично)`;
            show();
          },
          onFps: (fps) => {
            info.fps = String(Math.round(fps));
            show();
          },
        });
      })
      .catch((err: unknown) => {
        // немає 3D — лишається фото; у розробці показуємо причину
        if (process.env.NODE_ENV !== "production") console.warn("[bottle-3d]", err);
        info.помилка = String(err);
        show();
      });
    return () => {
      cancelled = true;
      api?.dispose();
    };
  }, [media, steady, go]);

  return (
    <div ref={host} role="img" aria-label={label} className="absolute inset-0">
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 transition-opacity duration-500",
          ready && "opacity-0",
        )}
      >
        {fallback}
      </div>
      {debug ? (
        <pre className="absolute bottom-2 left-2 z-30 rounded-lg bg-black/75 px-3 py-2 text-[11px] leading-4 whitespace-pre text-white">
          {debug}
        </pre>
      ) : null}
    </div>
  );
}
