"use client";

import { useEffect } from "react";

function onScrollFrame(cb: () => void) {
  let raf = 0;
  const tick = () => {
    raf = 0;
    cb();
  };
  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(tick);
  };
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  schedule();
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
  };
}

/**
 * Плавна поява блоків при прокрутці: елементи з data-reveal виринають знизу, коли потрапляють на екран
 * (CSS: .reveal-ready [data-reveal]). Без JavaScript і при «зменшити рух» усе просто видно одразу.
 */
export function RevealOnScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.documentElement;
    const pending = new Set<HTMLElement>();
    const show = (el: HTMLElement) => {
      el.dataset.shown = "";
      pending.delete(el);
      io.unobserve(el);
    };
    // Поява починається трохи ДО входу блоку в екран — при швидкому гортанні людина не бачить порожнечі.
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) show(e.target as HTMLElement);
      },
      { rootMargin: "0px 0px 15% 0px" },
    );
    const els = [...document.querySelectorAll<HTMLElement>("[data-reveal]")];
    // те, що вже на екрані при завантаженні, не ховаємо (жодного «блимання»)
    const vh = window.innerHeight;
    for (const el of els) {
      if (el.getBoundingClientRect().top < vh) el.dataset.shown = "";
      else {
        pending.add(el);
        io.observe(el);
      }
    }
    // Ривок прокрутки (якір, клавіша End) може «перестрибнути» блок — IntersectionObserver його не помітить
    const stop = onScrollFrame(() => {
      for (const el of pending) if (el.getBoundingClientRect().top < window.innerHeight) show(el);
    });
    root.classList.add("reveal-ready");
    return () => {
      stop();
      io.disconnect();
      root.classList.remove("reveal-ready");
    };
  }, []);
  return null;
}
