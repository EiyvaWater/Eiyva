/**
 * Приймає метрики швидкості від браузерів (components/layout/web-vitals.tsx) і пише їх у журнал сервера
 * (на Vercel — Logs). Без персональних даних: лише назва метрики, значення, сторінка й тип пристрою.
 * Коли з'явиться аналітика (Етап 10), метрики можна буде надсилати туди.
 */
const NAMES = new Set(["LCP", "CLS", "INP", "FCP", "TTFB"]);

export async function POST(request: Request) {
  try {
    const text = await request.text();
    if (text.length > 2000) return new Response(null, { status: 413 });
    const m = JSON.parse(text) as Record<string, unknown>;
    if (typeof m.name !== "string" || !NAMES.has(m.name) || typeof m.value !== "number") {
      return new Response(null, { status: 400 });
    }
    console.info(
      "[web-vitals]",
      JSON.stringify({
        name: m.name,
        value: m.value,
        rating: typeof m.rating === "string" ? m.rating.slice(0, 20) : undefined,
        path: typeof m.path === "string" ? m.path.slice(0, 120) : undefined,
        device: m.device === "touch" ? "touch" : "desktop",
        connection: typeof m.connection === "string" ? m.connection.slice(0, 10) : undefined,
      }),
    );
  } catch {
    return new Response(null, { status: 400 });
  }
  return new Response(null, { status: 204 });
}
