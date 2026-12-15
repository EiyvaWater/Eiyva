"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Занурення при прокрутці (без бібліотек, лише scroll + requestAnimationFrame).
 *
 * DiveParallax — пише в .scene CSS-змінні, якими живиться айсберг (.scene-art у globals.css):
 *   --berg-shift — айсберг рухається вгору трохи повільніше за сторінку («камера» опускається вздовж нього);
 *   --berg-scale — і ледь наближається.
 * DepthGauge — індикатор глибини: на комп'ютері — шкала справа, на телефоні — маленька плашка під шапкою;
 *   0 → 10 → 40 → 80 м (без мінуса); після найглибшої позначки зникає.
 *   Опорні точки — позначки глибини секцій ([data-depth]) і лінія води (.scene-rays).
 * RevealOnScroll — плавна поява блоків секцій при прокрутці.
 * При «зменшити рух» паралаксу немає; індикатор просто показує глибину.
 */

/**
 * «Стабільна» висота екрана: у Safari на iPhone innerHeight змінюється, коли ховається/з'являється
 * адресний рядок — через це ефекти «смикалися» б. Оновлюємо її лише при зміні ширини (поворот екрана).
 */
function stableViewport() {
  let width = window.innerWidth;
  let height = window.innerHeight;
  return () => {
    if (window.innerWidth !== width) {
      width = window.innerWidth;
      height = window.innerHeight;
    }
    return height;
  };
}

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

export function DiveParallax() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const scene = ref.current?.closest<HTMLElement>(".scene");
    if (!scene) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const vh = stableViewport();

    const stop = onScrollFrame(() => {
      if (reduced.matches) {
        scene.style.removeProperty("--berg-shift");
        scene.style.removeProperty("--berg-scale");
        return;
      }
      const rect = scene.getBoundingClientRect();
      if (rect.bottom < 0) return; // сцена вже поза екраном
      // Поки лінія води видно, айсберг стоїть точно на ній; «відставати» починає лише після того,
      // як поверхня сховалася під шапку — інакше айсберг «тонув би» відносно води.
      const probe = scene.querySelector<HTMLElement>(".scene-rays");
      const header = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
      const under = probe ? Math.max(0, header - probe.getBoundingClientRect().top) : 0;
      const progress = Math.min(1, under / vh());
      scene.style.setProperty("--berg-shift", `${(under * 0.18).toFixed(1)}px`);
      scene.style.setProperty("--berg-scale", (1 + progress * 0.05).toFixed(4));
    });
    return () => {
      stop();
      scene.style.removeProperty("--berg-shift");
      scene.style.removeProperty("--berg-scale");
    };
  }, []);

  return <span ref={ref} hidden />;
}

type Anchor = { y: number; depth: number };

export function DepthGauge({ label }: { label: string }) {
  const [state, setState] = useState<{ depth: number; visible: boolean }>({ depth: 0, visible: false });

  useEffect(() => {
    const vh = stableViewport();
    return onScrollFrame(() => {
      const probe = document.querySelector<HTMLElement>(".scene-rays");
      // лише позначки «вглиб» (0 м біля замовлення — це вже підйом, індикатор там не потрібен)
      const marks = [...document.querySelectorAll<HTMLElement>("[data-depth]")].filter(
        (m) => Math.abs(Number(m.dataset.depth)) > 0,
      );
      if (!probe || marks.length === 0) return;
      const anchors: Anchor[] = [
        { y: probe.getBoundingClientRect().top, depth: 0 },
        ...marks.map((m) => ({ y: m.getBoundingClientRect().top, depth: Math.abs(Number(m.dataset.depth)) })),
      ].sort((a, b) => a.y - b.y);

      // Глибина рахується по верхньому краю видимої області (одразу під шапкою):
      // поки поверхня води видна — ми ще над водою, індикатора немає; щойно поверхня сховалася під шапку — 0 м,
      // і далі число росте; «10 м» на індикаторі — коли позначка «10 м» доходить до верху екрана.
      const ref = (document.querySelector("header")?.getBoundingClientRect().bottom ?? 0) + 1;
      const first = anchors[0];
      const deepest = anchors[anchors.length - 1];
      let depth = 0;
      if (ref >= deepest.y) depth = deepest.depth;
      else if (ref > first.y) {
        for (let i = 0; i < anchors.length - 1; i++) {
          const a = anchors[i];
          const b = anchors[i + 1];
          if (ref >= a.y && ref <= b.y) {
            depth = a.depth + ((ref - a.y) / Math.max(1, b.y - a.y)) * (b.depth - a.depth);
            break;
          }
        }
      }
      // з'являється під водою; після найглибшої позначки ще трохи тримає максимум і зникає
      const visible = ref > first.y && ref < deepest.y + vh() * 0.35;
      setState((s) =>
        Math.round(s.depth) === Math.round(depth) && s.visible === visible ? s : { depth, visible },
      );
    });
  }, []);

  const max = 80;
  const meters = Math.round(state.depth);
  const share = Math.min(1, state.depth / max);

  return (
    <div aria-hidden="true" data-visible={state.visible || undefined} className="depth-gauge">
      <span className="depth-gauge__label">{label}</span>
      <span className="depth-gauge__value tabular">
        {meters}
        <span className="depth-gauge__unit"> м</span>
      </span>
      <span className="depth-gauge__track">
        <span className="depth-gauge__fill" style={{ transform: `scaleY(${share})` }} />
        <span className="depth-gauge__dot" style={{ top: `${share * 100}%` }} />
      </span>
    </div>
  );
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
