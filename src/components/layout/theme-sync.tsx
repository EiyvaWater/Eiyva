"use client";

import { useEffect } from "react";
import { THEME_COLORS, THEME_STORAGE_KEY } from "@/lib/theme";

/**
 * Тримає тему (data-theme на <html>) після гідрації.
 * Інлайн-скрипт у <head> ставить тему ще до показу сторінки, але на сторінках помилок (404) React
 * перемальовує <html> і атрибут губиться — тоді сторінка ставала світлою навіть у темній темі.
 * Тут відновлюємо тему з localStorage і стежимо, щоб атрибут не зникав.
 */
export function ThemeSync() {
  useEffect(() => {
    const root = document.documentElement;
    const restore = () => {
      if (root.dataset.theme === "dark" || root.dataset.theme === "light") return;
      let theme: "light" | "dark" = "light";
      try {
        theme = localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light";
      } catch {
        /* немає доступу до сховища — світла тема */
      }
      root.dataset.theme = theme;
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLORS[theme]);
    };
    restore();
    const observer = new MutationObserver(restore);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);
  return null;
}
