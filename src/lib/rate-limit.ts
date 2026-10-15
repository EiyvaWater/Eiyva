/**
 * Простий обмежувач частоти в пам'яті процесу: не більше `limit` подій за `windowMs` на ключ (наприклад, IP).
 * Достатньо для одного сервера; на Етапі 9 (безпека) — спільне сховище (Redis/БД), щоб працювало на кількох інстансах.
 */
const buckets = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const recent = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    buckets.set(key, recent);
    return false;
  }
  recent.push(now);
  buckets.set(key, recent);
  // прибирання, щоб мапа не росла безкінечно
  if (buckets.size > 5000) {
    for (const [k, times] of buckets) if (times.every((t) => now - t >= windowMs)) buckets.delete(k);
  }
  return true;
}
