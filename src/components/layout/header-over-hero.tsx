"use client";

import { Suspense, useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Поки шапка над першим екраном головної (сцена з айсбергом, `#main > .ocean`), бульбашки шапки —
 * темне скло (атрибут data-over-hero на <html>, стилі — src/styles/glass.css). На інших сторінках — світле.
 */
/** Залежить від адреси (usePathname) — у Suspense, щоб не блокувати попередній рендер динамічних сторінок. */
export function HeaderOverHero() {
  return (
    <Suspense fallback={null}>
      <HeaderOverHeroInner />
    </Suspense>
  );
}

function HeaderOverHeroInner() {
  // шапка живе в layout і не перемонтовується між сторінками — перевіряємо заново після кожного переходу
  const pathname = usePathname();
  useEffect(() => {
    const html = document.documentElement;
    const hero = document.querySelector("#main > .home-root > .ocean");
    if (!hero) {
      delete html.dataset.overHero;
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) html.dataset.overHero = "";
        else delete html.dataset.overHero;
      },
      { rootMargin: "-72px 0px -100% 0px" },
    );
    io.observe(hero);
    return () => {
      io.disconnect();
      delete html.dataset.overHero;
    };
  }, [pathname]);
  return null;
}
