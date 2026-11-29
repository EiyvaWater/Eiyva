"use client";

import { useEffect } from "react";

/**
 * Шар анімацій рівня motion-сайтів (патерни React Bits, переписані на GSAP).
 * Підхоплює розмітку за data-атрибутами, тож секції лишаються серверними компонентами:
 *   data-split  — заголовок з'являється по словах (SplitText з маскою);
 *   data-count  — число «дораховується» до свого значення (CountUp);
 *   data-scrub  — велика цифра м'яко збільшується разом із прокруткою;
 *   data-magnet — кнопка ледь тягнеться за курсором (Magnet; лише миша).
 * GSAP вантажиться ліниво, не блокує перший екран; при prefers-reduced-motion не вантажиться взагалі.
 * Елементи, що вже на екрані під час завантаження, не ховаються (без «блимання»). Скрол — нативний.
 */
export function MotionLayer() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cancelled = false;
    let revert: (() => void) | undefined;

    Promise.all([import("gsap"), import("gsap/ScrollTrigger"), import("gsap/SplitText")]).then(
      ([{ gsap }, { ScrollTrigger }, { SplitText }]) => {
        if (cancelled) return;
        gsap.registerPlugin(ScrollTrigger, SplitText);
        const below = (el: Element) => el.getBoundingClientRect().top > window.innerHeight * 0.95;
        const offs: (() => void)[] = [];

        const ctx = gsap.context(() => {
          for (const el of document.querySelectorAll<HTMLElement>("[data-split]")) {
            if (!below(el)) continue;
            const split = SplitText.create(el, { type: "words", mask: "words" });
            gsap.from(split.words, {
              yPercent: 110,
              opacity: 0,
              duration: 0.9,
              ease: "power3.out",
              stagger: 0.055,
              scrollTrigger: { trigger: el, start: "top 88%", once: true },
            });
          }

          for (const el of document.querySelectorAll<HTMLElement>("[data-count]")) {
            const text = el.textContent ?? "";
            const m = /^(\d+)(?:[.,](\d+))?$/.exec(text.trim()); // діапазони («5–20») не рахуємо
            if (!m || !below(el)) continue;
            const decimals = m[2]?.length ?? 0;
            const sep = text.includes(",") ? "," : ".";
            const target = Number(`${m[1]}.${m[2] ?? 0}`);
            const state = { v: 0 };
            ScrollTrigger.create({
              trigger: el,
              start: "top 90%",
              once: true,
              onEnter: () =>
                gsap.to(state, {
                  v: target,
                  duration: 1.4,
                  ease: "power2.out",
                  onUpdate: () => {
                    el.textContent = state.v.toFixed(decimals).replace(".", sep);
                  },
                  onComplete: () => {
                    el.textContent = text;
                  },
                }),
            });
          }

          for (const el of document.querySelectorAll<HTMLElement>("[data-scrub]")) {
            gsap.fromTo(
              el,
              { scale: 0.62, opacity: 0.25, transformOrigin: "left bottom" },
              {
                scale: 1,
                opacity: 1,
                ease: "none",
                scrollTrigger: { trigger: el, start: "top 96%", end: "top 55%", scrub: 0.6 },
              },
            );
          }
        });

        if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
          for (const el of document.querySelectorAll<HTMLElement>("[data-magnet]")) {
            const toX = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3.out" });
            const toY = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3.out" });
            const move = (e: PointerEvent) => {
              const r = el.getBoundingClientRect();
              toX((e.clientX - (r.left + r.width / 2)) * 0.25);
              toY((e.clientY - (r.top + r.height / 2)) * 0.35);
            };
            const leave = () => {
              toX(0);
              toY(0);
            };
            el.addEventListener("pointermove", move);
            el.addEventListener("pointerleave", leave);
            offs.push(() => {
              el.removeEventListener("pointermove", move);
              el.removeEventListener("pointerleave", leave);
            });
          }
        }

        revert = () => {
          offs.forEach((off) => off());
          ctx.revert();
        };
      },
    );

    return () => {
      cancelled = true;
      revert?.();
    };
  }, []);

  return null;
}
