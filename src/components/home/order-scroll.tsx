"use client";

import { useEffect } from "react";

/**
 * «Замовити воду» на головній: замість стрибка до верху блоку замовлення (заголовок під шапкою, кнопки внизу за краєм)
 * плавно прокручуємо так, щоб блок покупки — назва, ціна, кількість і кнопки «Замовити зараз / Додати в кошик» —
 * був видно повністю й стояв рівно: по центру, а якщо не вміщується — кнопки над нижньою панеллю.
 */
export function OrderScroll() {
  useEffect(() => {
    const HEADER = 84; // шапка-«бульбашки» зверху
    const target = () => {
      const section = document.getElementById("order");
      const actions = section?.querySelector<HTMLElement>("[data-order-actions]");
      const top = section?.querySelector<HTMLElement>("h3") ?? section;
      if (!section || !actions || !top) return null;
      const vh = window.innerHeight;
      // на телефоні знизу — панель «Зателефонувати / Замовити воду»
      const bottomPad = window.matchMedia("(width < 64rem)").matches ? 96 : 32;
      const y0 = top.getBoundingClientRect().top + window.scrollY;
      const y1 = actions.getBoundingClientRect().bottom + window.scrollY;
      const room = vh - HEADER - bottomPad;
      const block = y1 - y0;
      // вміщується — по центру вільного місця; ні — кнопки рівно над нижньою панеллю
      return block <= room ? y0 - HEADER - (room - block) / 2 : y1 - (vh - bottomPad);
    };
    const go = (smooth: boolean) => {
      const y = target();
      if (y === null) return false;
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: Math.max(0, y), behavior: smooth && !still ? "smooth" : "auto" });
      return true;
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement)) return;
      const url = new URL(a.href, window.location.href);
      if (url.hash !== "#order" || url.pathname !== window.location.pathname) return;
      if (go(true)) e.preventDefault();
    };
    document.addEventListener("click", onClick);
    // прийшли з іншої сторінки за посиланням /#order — вирівнюємо, щойно сторінка розкладеться
    let timer = 0;
    if (window.location.hash === "#order") timer = window.setTimeout(() => go(false), 350);
    return () => {
      document.removeEventListener("click", onClick);
      window.clearTimeout(timer);
    };
  }, []);
  return null;
}
