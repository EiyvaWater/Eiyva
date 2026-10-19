import { log } from "@/lib/log";

/**
 * Надсилання коду входу клієнту. Канал — SMS_PROVIDER у .env.local / Vercel:
 *  - порожньо — ТЕСТОВИЙ РЕЖИМ (лише розробка): код друкується в терміналі `pnpm dev`;
 *  - "telegram" — Telegram Gateway (https://core.telegram.org/gateway): код приходить у службовий чат Telegram
 *    на цей номер; $0.01 за доставлений код. Потрібен TELEGRAM_GATEWAY_TOKEN.
 * Якщо в людини немає Telegram — NoChannelError, кабінет покаже зрозуміле повідомлення.
 */

export type LoginChannel = "test" | "telegram";

export class NoChannelError extends Error {}

export function loginChannel(): LoginChannel {
  return process.env.SMS_PROVIDER === "telegram" ? "telegram" : "test";
}

/** Скільки діє код у Telegram (сек.); не довше, ніж код дійсний у нас (5 хв). Недоставлене за цей час — не оплачується. */
const TELEGRAM_TTL = 300;

export async function sendLoginCode(phone: string, code: string): Promise<{ delivered: boolean }> {
  const provider = process.env.SMS_PROVIDER;
  if (!provider) {
    if (process.env.NODE_ENV === "production") throw new Error("Канал надсилання кодів не налаштовано");
    // свідомо без log(): у журнал коди не пишемо — це лише підказка розробнику в терміналі
    console.info(`\n  🔑 Код входу для +380 ${phone}: ${code}  (тестовий режим, нічого не надсилається)\n`);
    return { delivered: false };
  }
  if (provider === "telegram") return sendViaTelegram(phone, code);
  log.error("sms.provider_unknown", { provider });
  throw new Error(`Невідомий SMS_PROVIDER: ${provider}`);
}

/**
 * Лише для перевірки (не на бойовому сайті): LOGIN_CODE_TEST_RECIPIENT=+48… — коди для будь-якого +380
 * надходять на цей номер. Telegram надсилає безкоштовно лише на власний номер власника акаунта Gateway.
 */
function recipient(phone: string): string {
  const test = process.env.LOGIN_CODE_TEST_RECIPIENT?.trim();
  const production = process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production";
  if (test && !production && /^\+\d{8,15}$/.test(test)) return test;
  return `+380${phone}`;
}

async function sendViaTelegram(phone: string, code: string): Promise<{ delivered: boolean }> {
  const token = process.env.TELEGRAM_GATEWAY_TOKEN;
  if (!token) throw new Error("TELEGRAM_GATEWAY_TOKEN не задано");

  const res = await fetch("https://gatewayapi.telegram.org/sendVerificationMessage", {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ phone_number: recipient(phone), code, ttl: TELEGRAM_TTL }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
  if (body?.ok) return { delivered: true };

  const error = String(body?.error ?? `HTTP ${res.status}`);
  // проблеми нашого облікового запису (токен, баланс) — це збій сервісу, а не відсутність Telegram у клієнта
  if (/TOKEN|BALANCE|FLOOD|INTERNAL/i.test(error) || res.status >= 500) {
    log.error("telegram_gateway.failed", { error, status: res.status });
    throw new Error(`Telegram Gateway: ${error}`);
  }
  log.warn("telegram_gateway.not_delivered", { error, phone });
  throw new NoChannelError(error);
}
