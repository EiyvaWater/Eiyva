"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { format } from "@/i18n/config";
import { AddToCart } from "@/components/cart/add-to-cart";
import { cn } from "@/lib/cn";
import "./product-showcase.css";

/* Вітрина каталогу: товари стоять на поворотному «кільці» (десктоп) або діагональній лінії (телефон).
   Позиції рахуються щокадру в rAF і пишуться прямо в style (без ререндерів React); React відповідає лише за
   панель активного товару. Пружина критично згашена — без перельоту. */

export type ShowcaseVariant = {
  sku: string;
  label: string;
  swatch: string;
  img: string;
  imgSm: string;
  ar: number;
};
export type ShowcaseItem = {
  sku: string;
  href: string;
  name: string;
  category: string;
  short: string;
  price: string;
  unit: string;
  note?: string;
  specs: Array<{ label: string; value: string }>;
  img: string;
  imgSm: string;
  /** ширина / висота вирізаного фото */
  ar: number;
  /** відносний зріст на сцені (1 — підлоговий кулер) */
  scale: number;
  variants?: ShowcaseVariant[];
};

type Labels = {
  title: string;
  sub: string;
  region: string;
  prev: string;
  next: string;
  autoplay: string;
  drag: string;
  counter: string;
  specs: string;
  details: string;
  color: string;
  add: { add: string; addAria: string; quantity: string; decrease: string; increase: string };
};

/** Час для обробників подій (поза рендером). */
const nowMs = () => performance.now();

const SPEED = 5000;
const K = 95;
const C = 2 * Math.sqrt(K);
const FS = 1.08; // активний товар трохи більший

export function ProductShowcase({ items, labels }: { items: ShowcaseItem[]; labels: Labels }) {
  const n = items.length;
  const [index, setIndex] = useState(0);
  const [variantSku, setVariantSku] = useState<Record<string, string>>({});
  const [playing, setPlaying] = useState(false);
  const [runKey, setRunKey] = useState(0);
  const [sweep, setSweep] = useState(0);

  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const bodies = useRef<(HTMLDivElement | null)[]>([]);
  const cursorEl = useRef<HTMLSpanElement>(null);
  const st = useRef({
    cur: -1.15,
    target: 0,
    vel: 0,
    raf: 0,
    last: 0,
    visible: false,
    dragging: false,
    hover: false,
    engaged: false,
    reduced: false,
    phone: false,
    W: 0,
    H: 0,
    blur: [] as number[],
  });

  /* ---------- розкладка ---------- */
  const place = useCallback(() => {
    const s = st.current;
    const { W, H } = s;
    if (!W || !H) return;
    const phone = s.phone;
    const top = phone ? 18 : 30;
    const floor = phone ? 26 : 40;
    const modelH = Math.max(160, ((H - top - floor) / FS) * (phone ? 0.86 : 0.96));
    for (let a = 0; a < n; a++) {
      const el = bodies.current[a];
      if (!el) continue;
      const it = items[a];
      // на телефоні товар показується сам — різниця в «зрості» менша, щоб і помпа була великою
      // зріст вирівняний: усі товари великі, як фігури на подіумі; різниця в розмірі лише натяком
      let h = modelH * (phone ? 0.42 + 0.58 * it.scale : 0.62 + 0.38 * it.scale);
      let w = h * it.ar;
      const maxW = W * (phone ? 0.82 : 0.27);
      if (w > maxW) {
        h *= maxW / w;
        w = maxW;
      }
      let x: number, bottom: number, scale: number, opacity: number, blur: number, z: number;
      if (!phone) {
        // кільце: φ — кут від фронту, далекі — вужчі, вищі (до лінії горизонту), розмиті
        const step = (2 * Math.PI) / n;
        let phi = ((a - s.cur) * step) % (2 * Math.PI);
        if (phi > Math.PI) phi -= 2 * Math.PI;
        if (phi <= -Math.PI) phi += 2 * Math.PI;
        // ширше кільце, ніж у референсі: товари різної ширини (кулери) не налазять один на одного
        const R = 0.74 * W;
        const P = 1.8 * W;
        const depth = R * (1 - Math.cos(phi));
        const persp = P / (P + depth);
        const sl = Math.abs(phi) / step;
        scale = persp * (1 + (FS - 1) * Math.min(1, Math.max(0, 1 - sl)));
        x = 0.5 * W + R * Math.sin(phi) * persp;
        const horizon = 0.36 * H;
        const fl = H - floor;
        bottom = H - (horizon + (fl - horizon) * persp);
        blur = sl <= 1 ? 1.8 * sl : Math.min(1.8 + (sl - 1) * 2, 6.5);
        opacity = Math.min(1, Math.max(0, (Math.cos(phi) + 0.55) / 0.3));
        z = Math.round(scale * 1000);
      } else {
        // телефон — «стрічка», яку гортає сам скрол сторінки: активний товар у центрі;
        // наступний чекає знизу (менший, розмитий), попередній здіймається вгору й тане
        const k = a - s.cur;
        const ak = Math.abs(k);
        x = 0.5 * W;
        if (k >= 0) {
          bottom = floor - 0.42 * H * Math.min(k, 1.6);
          scale = 1 - 0.22 * Math.min(k, 1.6);
          opacity = Math.max(0, 1 - 0.9 * k);
          blur = Math.min(8 * k, 8);
        } else {
          bottom = floor + 0.3 * H * Math.min(ak, 1.6);
          scale = 1 + 0.12 * Math.min(ak, 1.6);
          opacity = Math.max(0, 1 - 1.4 * ak);
          blur = Math.min(10 * ak, 10);
        }
        scale *= 1 + (FS - 1) * Math.max(0, 1 - ak);
        z = 1000 - Math.round(10 * ak) + (k < 0 ? 50 : 0);
      }
      const half = (w * scale) / 2;
      if (x + half < -4 || x - half > W + 4) opacity = 0;
      el.style.width = `${w.toFixed(1)}px`;
      el.style.height = `${h.toFixed(1)}px`;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${(-bottom).toFixed(1)}px, 0) translateX(-50%) scale(${scale.toFixed(4)})`;
      el.style.opacity = opacity.toFixed(3);
      el.style.zIndex = String(z);
      el.style.visibility = opacity < 0.01 ? "hidden" : "visible";
      el.style.pointerEvents = opacity < 0.5 ? "none" : "auto";
      const b = Math.round(blur * 10) / 10;
      if (s.blur[a] !== b) {
        s.blur[a] = b;
        el.style.filter = b > 0.05 ? `blur(${b}px)` : "";
      }
    }
  }, [items, n]);

  const measure = useCallback(() => {
    const el = stage.current;
    if (!el) return;
    const s = st.current;
    s.W = el.clientWidth;
    s.H = el.clientHeight;
    const wasPhone = s.phone;
    s.phone = window.innerWidth < 768;
    if (s.phone !== wasPhone && s.phone) setPlaying(false); // на телефоні товари гортає скрол — без автопрокрутки
    place();
  }, [place]);

  /* ---------- цикл ---------- */
  // цикл тримаємо в ref: він сам себе планує через requestAnimationFrame
  const loopRef = useRef<(t: number) => void>(() => {});
  useEffect(() => {
    loopRef.current = (t: number) => {
      const s = st.current;
      const dt = s.last ? Math.min(0.034, (t - s.last) / 1000) : 1 / 60;
      s.last = t;
      if (s.reduced && !s.dragging) {
        s.cur = s.target;
        s.vel = 0;
      } else {
        const h = dt / 3;
        for (let i = 0; i < 3; i++) {
          const acc = -K * (s.cur - s.target) - C * s.vel;
          s.vel += acc * h;
          s.cur += s.vel * h;
        }
      }
      place();
      const settled = Math.abs(s.cur - s.target) < 0.0005 && Math.abs(s.vel) < 0.0005;
      if (settled && !s.dragging) {
        s.cur = s.target;
        s.vel = 0;
        place();
        s.raf = 0;
        s.last = 0;
        return;
      }
      s.raf = s.visible ? requestAnimationFrame(loopRef.current) : 0;
    };
  }, [place]);

  const kick = useCallback(() => {
    const s = st.current;
    if (!s.raf && s.visible && !document.hidden) s.raf = requestAnimationFrame((t) => loopRef.current(t));
  }, []);

  const moveTo = useCallback(
    (T: number) => {
      const s = st.current;
      const prevI = ((Math.round(s.target) % n) + n) % n;
      const nextI = ((Math.round(T) % n) + n) % n;
      s.target = T;
      setIndex(nextI);
      if (nextI !== prevI && !s.reduced) setSweep((k) => k + 1);
      setRunKey((k) => k + 1);
      kick();
    },
    [kick, n],
  );
  const next = useCallback(() => moveTo(Math.round(st.current.target) + 1), [moveTo]);
  const prev = useCallback(() => moveTo(Math.round(st.current.target) - 1), [moveTo]);
  /** телефон: позицію задає скрол сторінки — переходимо прокруткою до потрібного товару */
  const scrollToItem = useCallback(
    (i: number) => {
      const el = root.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      const top = window.scrollY + r.top + (n > 1 ? (i / (n - 1)) * span : 0);
      window.scrollTo({ top, behavior: st.current.reduced ? "auto" : "smooth" });
    },
    [n],
  );
  const go = useCallback(
    (i: number) => {
      if (st.current.phone) return scrollToItem(i);
      const cur = ((Math.round(st.current.target) % n) + n) % n;
      let d = (((i - cur) % n) + n) % n;
      if (d > n / 2) d -= n;
      moveTo(Math.round(st.current.target) + d);
    },
    [moveTo, n, scrollToItem],
  );

  /* ---------- телефон: скрол сторінки → позиція стрічки ---------- */
  useEffect(() => {
    let raf = 0;
    const apply = () => {
      raf = 0;
      const s = st.current;
      const el = root.current;
      if (!s.phone || !el) return;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      if (span <= 0) return;
      const p = Math.min(1, Math.max(0, -r.top / span));
      const T = p * (n - 1);
      if (Math.abs(T - s.target) < 1e-4) return;
      const prevI = Math.round(s.target);
      s.target = T;
      const i = Math.round(T);
      if (i !== prevI) {
        setIndex(i);
        if (!s.reduced) setSweep((k) => k + 1);
      }
      kick();
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [kick, n]);

  /* ---------- монтування ---------- */
  useEffect(() => {
    const s = st.current;
    const el = stage.current;
    if (!el) return;
    s.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (s.reduced) s.cur = 0;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => {
      s.visible = e.isIntersecting;
      if (s.visible) kick();
    });
    io.observe(el);
    const onVis = () => !document.hidden && kick();
    document.addEventListener("visibilitychange", onVis);
    if (!s.reduced && window.innerWidth >= 768) setPlaying(true);
    return () => {
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      cancelAnimationFrame(s.raf);
      s.raf = 0;
    };
  }, [kick, measure]);

  /* ---------- автопрокрутка ---------- */
  useEffect(() => {
    if (!playing) return;
    const id = window.setTimeout(() => {
      const s = st.current;
      if (s.visible && !s.dragging && !s.hover && !s.engaged && !document.hidden) next();
      else setRunKey((k) => k + 1);
    }, SPEED);
    return () => window.clearTimeout(id);
  }, [playing, runKey, next]);

  const engage = () => {
    st.current.engaged = true;
    setPlaying(false);
  };

  /* ---------- перетягування ---------- */
  const drag = useRef<{
    x: number;
    y: number;
    t: number;
    id: number;
    on: boolean;
    samples: { x: number; t: number }[];
  } | null>(null);
  const suppressClick = useRef(0);
  const onDown = (e: React.PointerEvent) => {
    if (st.current.phone) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      t: st.current.target,
      id: e.pointerId,
      on: false,
      samples: [],
    };
  };
  const unit = () => Math.max(st.current.phone ? 90 : 120, st.current.W * (st.current.phone ? 0.6 : 0.3));
  const onMove = (e: React.PointerEvent) => {
    moveCursor(e);
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        drag.current = null; // вертикальний жест — скрол сторінки
        return;
      }
      if (Math.abs(dx) > 8 && Math.abs(dx) > 1.2 * Math.abs(dy)) {
        d.on = true;
        st.current.dragging = true;
        stage.current?.setPointerCapture(e.pointerId);
        stage.current?.classList.add("is-dragging");
      } else return;
    }
    d.samples.push({ x: e.clientX, t: nowMs() });
    if (d.samples.length > 6) d.samples.shift();
    st.current.target = d.t - dx / unit();
    kick();
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || !d.on) return;
    const s = st.current;
    s.dragging = false;
    stage.current?.classList.remove("is-dragging");
    suppressClick.current = nowMs();
    const dx = e.clientX - d.x;
    const f = d.samples[0];
    const l = d.samples[d.samples.length - 1];
    const vx = f && l && l.t > f.t ? (l.x - f.x) / (l.t - f.t) : 0;
    const from = Math.round(d.t);
    engage();
    if (s.phone) {
      if (Math.abs(dx) > 30 || Math.abs(vx) > 0.3) moveTo(from + (dx > 0 ? -1 : 1));
      else moveTo(from);
      return;
    }
    let i = Math.round(s.target - (vx * 160) / unit());
    if (i === from && Math.abs(vx) > 0.3) i = from + (vx > 0 ? -1 : 1);
    moveTo(Math.max(from - 2, Math.min(from + 2, i)));
  };

  /* ---------- курсор «Тягни» (лише миша) ---------- */
  const moveCursor = (e: React.PointerEvent) => {
    const c = cursorEl.current;
    const el = stage.current;
    if (!c || !el || e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    c.style.transform = `translate3d(${e.clientX - r.left}px, ${e.clientY - r.top}px, 0)`;
    c.classList.add("is-on");
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      engage();
      next();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      engage();
      prev();
    }
  };

  const wheelAcc = useRef({ acc: 0, lock: 0 });
  const onWheel = (e: React.WheelEvent) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    const w = wheelAcc.current;
    const now = nowMs();
    if (now < w.lock) return;
    w.acc += e.deltaX;
    if (Math.abs(w.acc) > 45) {
      engage();
      if (w.acc > 0) next();
      else prev();
      w.acc = 0;
      w.lock = now + 520;
    }
  };

  const item = items[index];
  const vSku = variantSku[item.sku] ?? item.variants?.[0]?.sku ?? item.sku;
  const v = item.variants?.find((o) => o.sku === vSku);

  return (
    <section ref={root} className="sc" aria-labelledby="sc-title" style={{ "--sc-n": n } as React.CSSProperties}>
      <div className="sc-grid">
        <div className="sc-left">
          <div className="sc-head">
            <h2 id="sc-title" className="sc-title">
              {labels.title}
            </h2>
            <p className="sc-sub">{labels.sub}</p>
          </div>

          <div
            ref={stage}
            className="sc-stage"
            tabIndex={0}
            role="region"
            aria-roledescription="carousel"
            aria-label={labels.region}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onPointerLeave={() => cursorEl.current?.classList.remove("is-on")}
            onKeyDown={onKey}
            onWheel={onWheel}
            onClickCapture={(e) => {
              if (nowMs() - suppressClick.current < 60) {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
          >
            {items.map((it, a) => {
              const vs = it.variants?.find((o) => o.sku === (variantSku[it.sku] ?? it.variants?.[0]?.sku));
              return (
                <div
                  key={it.sku}
                  ref={(el) => {
                    bodies.current[a] = el;
                  }}
                  className="sc-body"
                  aria-hidden={a !== index}
                >
                  <span className="sc-shadow" />
                  <button
                    type="button"
                    className="sc-hit"
                    tabIndex={-1}
                    aria-label={it.name}
                    onClick={() => {
                      engage();
                      go(a);
                    }}
                  >
                    {/* прозорий WebP з готовими розмірами (560/1080) — next/image тут не потрібен */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={vs?.imgSm ?? it.imgSm}
                      srcSet={`${vs?.imgSm ?? it.imgSm} 560w, ${vs?.img ?? it.img} 1080w`}
                      sizes="(min-width: 768px) 420px, 280px"
                      alt=""
                      draggable={false}
                      decoding="async"
                      loading={a < 3 || a > n - 3 ? "eager" : "lazy"}
                    />
                  </button>
                </div>
              );
            })}
            <span key={sweep} className={cn("sc-sweep", sweep > 0 && "is-on")} aria-hidden="true" />
            <span ref={cursorEl} className="sc-cursor" aria-hidden="true">
              <span className="sc-cursor-in">{labels.drag}</span>
            </span>
            <span className="sc-pcount" aria-hidden="true">
              <b key={index}>{String(index + 1).padStart(2, "0")}</b> / {String(n).padStart(2, "0")}
            </span>
            <span className="sc-walk" aria-hidden="true">
              <span style={{ transform: `scaleX(${((index + 1) / n).toFixed(3)})` }} />
            </span>
          </div>

          <div className="sc-controls">
            <button
              type="button"
              className="sc-icon sc-prev"
              aria-label={labels.prev}
              onClick={() => {
                engage();
                prev();
              }}
            >
              <svg width="26" height="14" viewBox="0 0 26 14" fill="none" aria-hidden="true">
                <path
                  d="M25 7H1M7 1L1 7l6 6"
                  stroke="currentColor"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <div className="sc-ticks">
              {items.map((it, i) => (
                <button
                  key={it.sku}
                  type="button"
                  className={cn("sc-tick", i < index && "is-past", i === index && playing && "is-run")}
                  aria-current={i === index}
                  aria-label={it.name}
                  onClick={() => {
                    engage();
                    go(i);
                  }}
                >
                  <span className="sc-tick-bar" key={i === index ? runKey : undefined} />
                  <span className="sc-tick-label" aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                    {i === index ? `\u00a0\u00a0${it.name}` : ""}
                  </span>
                </button>
              ))}
            </div>
            <span className="sc-count" aria-hidden="true">
              {format(labels.counter, {
                n: String(index + 1).padStart(2, "0"),
                total: String(n).padStart(2, "0"),
              })}
            </span>
            <button
              type="button"
              className="sc-icon"
              aria-label={labels.autoplay}
              aria-pressed={playing}
              onClick={() => {
                st.current.engaged = false;
                setPlaying((p) => !p);
                setRunKey((k) => k + 1);
              }}
            >
              {playing ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M6.5 4.5h3.5v15H6.5zM14 4.5h3.5v15H14z" />
                </svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M7 4.5v15l12.5-7.5z" />
                </svg>
              )}
            </button>
            <button
              type="button"
              className="sc-icon sc-next"
              aria-label={labels.next}
              onClick={() => {
                engage();
                next();
              }}
            >
              <svg width="26" height="14" viewBox="0 0 26 14" fill="none" aria-hidden="true">
                <path
                  d="M1 7h24M19 1l6 6-6 6"
                  stroke="currentColor"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>
        </div>

        <aside
          className="sc-panel"
          aria-live="polite"
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse") st.current.hover = true;
          }}
          onPointerLeave={() => {
            st.current.hover = false;
            setRunKey((k) => k + 1);
          }}
          onClickCapture={(e) => {
            if ((e.target as HTMLElement).closest("button,a")) engage();
          }}
        >
          <div className="sc-panel-in" key={item.sku}>
            <p className="sc-cat">{item.category}</p>
            <h3 className="sc-name">
              <Link href={item.href}>{v ? `${item.name}` : item.name}</Link>
            </h3>
            <p className="sc-short">{item.short}</p>

            {item.variants && (
              <div className="sc-swatches" role="radiogroup" aria-label={labels.color}>
                {item.variants.map((o) => (
                  <button
                    key={o.sku}
                    type="button"
                    role="radio"
                    aria-checked={o.sku === vSku}
                    className="sc-swatch"
                    onClick={() => setVariantSku((m) => ({ ...m, [item.sku]: o.sku }))}
                  >
                    <span style={{ background: o.swatch }} />
                    {o.label}
                  </button>
                ))}
              </div>
            )}

            {item.specs.length > 0 && (
              <dl className="sc-specs" aria-label={labels.specs}>
                {item.specs.map((s) => (
                  <div key={s.label}>
                    <dt>{s.label}</dt>
                    <dd>{s.value}</dd>
                  </div>
                ))}
              </dl>
            )}

            <div className="sc-buy">
              <p className="sc-price">
                <strong>{item.price}</strong> <span>{item.unit}</span>
              </p>
              {item.note && <p className="sc-note">{item.note}</p>}
              <AddToCart
                sku={vSku}
                name={v ? `${item.name}, ${v.label}` : item.name}
                labels={labels.add}
                block
                size="lg"
              />
              <Link href={item.href} className="sc-more">
                {labels.details}
                <svg width="22" height="12" viewBox="0 0 26 14" fill="none" aria-hidden="true">
                  <path
                    d="M1 7h24M19 1l6 6-6 6"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
