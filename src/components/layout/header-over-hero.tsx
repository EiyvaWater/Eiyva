"use client";

import { Suspense, useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Поки шапка над першим екраном головної (сцена з айсбергом, `#main > .ocean`), бульбашки шапки —
 * темне скло: це вирішує сам CSS (src/styles/glass.css, :has), тож колір правильний із першого кадру.
 * Тут — лише атрибут data-past-hero на <html>, коли сцену прокручено. На інших сторінках скло світле.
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
    if (!hero) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) delete html.dataset.pastHero;
        else html.dataset.pastHero = "";
      },
      { rootMargin: "-72px 0px -100% 0px" },
    );
    io.observe(hero);
    return () => {
      io.disconnect();
      delete html.dataset.pastHero;
    };
  }, [pathname]);
  return null;
}
