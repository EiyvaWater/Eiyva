"use client";

import { useReportWebVitals } from "next/web-vitals";

type Metric = Parameters<Parameters<typeof useReportWebVitals>[0]>[0];

/** Метрики, які відстежуємо: швидкість першого екрана, стрибки верстки, відгук на дії. */
const TRACKED = new Set(["LCP", "CLS", "INP", "FCP", "TTFB"]);

// посилання на функцію не змінюється — Next не надсилатиме метрики двічі
function report(metric: Metric) {
  if (!TRACKED.has(metric.name)) return;
  const data = {
    name: metric.name,
    value:
      Math.round(metric.name === "CLS" ? metric.value * 1000 : metric.value) /
      (metric.name === "CLS" ? 1000 : 1),
    rating: metric.rating,
    path: location.pathname,
    // приблизний тип пристрою — щоб окремо бачити телефони й комп'ютери
    device: window.matchMedia("(pointer: coarse)").matches ? "touch" : "desktop",
    connection: (navigator as Navigator & { connection?: { effectiveType?: string } }).connection
      ?.effectiveType,
  };
  if (process.env.NODE_ENV !== "production") {
    console.info("[web-vitals]", data.name, data.value, data.rating);
    return;
  }
  const body = JSON.stringify(data);
  if (!navigator.sendBeacon?.("/api/vitals", body)) {
    fetch("/api/vitals", { method: "POST", body, keepalive: true }).catch(() => {});
  }
}

/**
 * Збирає Core Web Vitals у реальних відвідувачів (Етап 4.6):
 * LCP ≤ 2.5 с, CLS ≤ 0.1, INP ≤ 200 мс. У розробці — у консоль, на сайті — у /api/vitals (журнал сервера).
 */
export function WebVitals() {
  useReportWebVitals(report);
  return null;
}
