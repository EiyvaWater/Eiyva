"use client";

import { useEffect } from "react";

/**
 * «Замовити воду» на головній: замість стрибка до верху блоку замовлення (заголовок під шапкою, кнопки внизу за краєм)
 * плавно прокручуємо так, щоб зверху (під шапкою) був підпис «Замовлення», а знизу — кнопка «Замовити зараз».
 */
export function OrderScroll() {
  useEffect(() => {
    const HEADER = 76; // шапка-«бульбашки» зверху
    const target = () => {
      const section = document.getElementById("order");
      const actions = section?.querySelector<HTMLElement>("[data-order-actions] button");
      // зверху — підпис «Замовлення» і заголовок блоку
      const top = section?.querySelector<HTMLElement>("p, h2") ?? section;
      if (!section || !actions || !top) return null;
      const vh = window.innerHeight;
      const yTop = top.getBoundingClientRect().top + window.scrollY - HEADER;
      // на телефоні знизу може бути панель («Зателефонувати / Замовити» або кошик) — кнопка має стояти над нею
      const bottomPad = window.matchMedia("(width < 64rem)").matches ? 40 : 16;
      const yBtn = actions.getBoundingClientRect().bottom + window.scrollY + bottomPad - vh;
      // підпис «Замовлення» — під шапкою; якщо тоді «Замовити зараз» не влазить знизу — пріоритет кнопці
      return Math.max(yTop, yBtn);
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
