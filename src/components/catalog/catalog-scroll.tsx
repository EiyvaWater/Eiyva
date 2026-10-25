"use client";

import Link from "next/link";
import { useEffect, type ComponentProps } from "react";

/**
 * Повернення в каталог «туди, де був»: каталог запамʼятовує прокрутку (sessionStorage),
 * а стрілка «До каталогу» на сторінці товару після переходу прокручує туди.
 * Звичайний перехід у каталог (меню, посилання) відкриває його згори, як і раніше.
 */
const SCROLL_KEY = "catalog-scroll-y";

function read(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string | null) {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {
    // приватний режим тощо — просто без запамʼятовування
  }
}

/**
 * Ставиться на сторінці каталогу: запамʼятовує прокрутку.
 * (Сторінка каталогу може лишатися змонтованою між переходами, тож відновлення робить сама стрілка.)
 */
export function CatalogScrollMemory() {
  useEffect(() => {
    const save = () => write(SCROLL_KEY, String(Math.round(window.scrollY)));
    let pending = 0;
    const onScroll = () => {
      if (pending || !document.querySelector("[data-catalog-page]")) return;
      pending = window.setTimeout(() => {
        pending = 0;
        if (document.querySelector("[data-catalog-page]")) save();
      }, 150);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(pending);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);
  return <span data-catalog-page hidden />;
}

/** Чи видно зараз каталог (а не приховану копію попередньої сторінки). */
function catalogVisible() {
  const marker = document.querySelector("[data-catalog-page]");
  return !!marker?.parentElement && marker.parentElement.getClientRects().length > 0;
}

/** Посилання «До каталогу» на сторінці товару: після переходу прокручує каталог до збереженої позиції. */
export function BackToCatalogLink(props: ComponentProps<typeof Link>) {
  return (
    <Link
      {...props}
      scroll={false}
      onClick={(e) => {
        props.onClick?.(e);
        const target = Number(read(SCROLL_KEY) ?? 0);
        const from = window.location.pathname;
        const started = performance.now();
        let settled = 0;
        // чекаємо, доки відкриється каталог і він стане достатньо довгим (до ~3 с), потім тримаємо позицію пару кадрів
        const tick = () => {
          if (performance.now() - started > 3000) return;
          if (window.location.pathname !== from && catalogVisible()) {
            window.scrollTo({ top: target, behavior: "instant" });
            settled = Math.abs(window.scrollY - target) <= 2 ? settled + 1 : 0;
            if (settled >= 3) return;
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }}
    />
  );
}
