import { db } from "@/lib/db";

/**
 * Обмеження частоти — у PostgreSQL (таблиця rate_limits), тож працює однаково після перезапуску
 * і на кількох серверах одночасно. Фіксоване вікно: не більше `limit` подій за `windowMs` на ключ.
 * Ключ — наприклад "order:ip:1.2.3.4" або "otp:phone:671234567".
 * Повертає true, якщо дію дозволено (і вже зараховує її).
 */
export async function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): Promise<boolean> {
  const windowStart = new Date(Math.floor(now / windowMs) * windowMs);
  const rows = await db.$queryRaw<Array<{ count: number }>>`
    INSERT INTO "rate_limits" ("key", "windowStart", "count")
    VALUES (${key.slice(0, 120)}, ${windowStart}, 1)
    ON CONFLICT ("key", "windowStart") DO UPDATE SET "count" = "rate_limits"."count" + 1
    RETURNING "count"`;

  // зрідка прибираємо старі вікна, щоб таблиця не росла
  if (Math.random() < 0.01) {
    void db.rateLimit
      .deleteMany({ where: { windowStart: { lt: new Date(now - 24 * 60 * 60 * 1000) } } })
      .catch(() => {});
  }
  return (rows[0]?.count ?? 0) <= limit;
}

/**
 * IP клієнта з заголовків проксі.
 * На Vercel — лише заголовки, які ставить сам Vercel: інші (cf-connecting-ip) відвідувач може підробити
 * й обійти ліміти на SMS-коди та вхід. На власному сервері — Cloudflare або nginx.
 */
export function clientIp(h: Headers, onVercel = Boolean(process.env.VERCEL)): string {
  if (onVercel) {
    return (
      h.get("x-real-ip") ||
      h.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
      h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "local"
    );
  }
  return (
    h.get("cf-connecting-ip") ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "local"
  );
}
