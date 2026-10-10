/**
 * Тема сайту: "light" | "dark". Вибір зберігається в localStorage ("theme").
 * Якщо людина нічого не обирала — тема як у системі (і змінюється разом із нею).
 *
 * Скрипт виконується в <head> ДО відмальовки сторінки, щоб не було «спалаху» світлої теми.
 * На Етапі 9 (CSP) цьому інлайн-скрипту знадобиться nonce.
 */
export const THEME_STORAGE_KEY = "theme";

export const themeInitScript = `(function(){try{var k="${THEME_STORAGE_KEY}",d=document.documentElement,m=window.matchMedia("(prefers-color-scheme: dark)"),s=localStorage.getItem(k);d.dataset.theme=s==="dark"||s==="light"?s:m.matches?"dark":"light";m.addEventListener("change",function(e){if(!localStorage.getItem(k))d.dataset.theme=e.matches?"dark":"light"})}catch(e){}})()`;
