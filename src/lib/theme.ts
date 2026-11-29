/**
 * Тема сайту: "light" | "dark". За замовчуванням — СВІТЛА (білий фон), незалежно від налаштувань системи.
 * Темну людина вмикає перемикачем у шапці; вибір зберігається в localStorage ("theme").
 *
 * Скрипт виконується в <head> ДО відмальовки сторінки, щоб не було «спалаху» іншої теми.
 * Він же оновлює колір панелі браузера (<meta name="theme-color">) під обрану тему.
 * На Етапі 9 (CSP) цьому інлайн-скрипту знадобиться nonce.
 */
export const THEME_STORAGE_KEY = "theme";

/**
 * Колір панелі браузера (адресного рядка на телефоні) для кожної теми.
 * Дизайн «BLUEPRINT» (src/styles/blue.css): шапка — темне скло в обох темах, тож панель теж темно-синя.
 */
export const THEME_COLORS = { light: "#062236", dark: "#020a14" } as const;

export const themeInitScript = `(function(){try{var d=document.documentElement,t=localStorage.getItem("${THEME_STORAGE_KEY}")==="dark"?"dark":"light";d.dataset.theme=t;var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",t==="dark"?"${THEME_COLORS.dark}":"${THEME_COLORS.light}")}catch(e){document.documentElement.dataset.theme="light"}})()`;

/** Застосувати тему з перемикача: атрибут на <html>, колір панелі браузера, запам'ятати вибір. */
export function applyTheme(theme: "light" | "dark") {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLORS[theme]);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Приватний режим браузера — тема просто не запам'ятається.
  }
}
