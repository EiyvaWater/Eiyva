import { log } from "@/lib/log";
import { loginSmsText } from "./sms-text";

/**
 * Надсилання коду входу клієнту. Канал — SMS_PROVIDER у .env.local / Vercel:
 *  - порожньо — ТЕСТОВИЙ РЕЖИМ (лише розробка): код друкується в терміналі `pnpm dev`;
 *  - "turbosms" — SMS через TurboSMS (https://turbosms.ua): TURBOSMS_TOKEN (Gateway API → токен, увімкнути HTTP API)
 *    і TURBOSMS_SENDER — імʼя відправника, зареєстроване в кабінеті TurboSMS (за замовчуванням Eiyva);
 *  - "telegram" — Telegram Gateway (https://core.telegram.org/gateway): код приходить у службовий чат Telegram
 *    на цей номер; $0.01 за доставлений код. Потрібен TELEGRAM_GATEWAY_TOKEN.
 * Якщо в людини немає Telegram — NoChannelError, кабінет покаже зрозуміле повідомлення.
 */

export type LoginChannel = "test" | "telegram" | "sms";

export class NoChannelError extends Error {}

export function loginChannel(): LoginChannel {
  const provider = process.env.SMS_PROVIDER;
  return provider === "telegram" ? "telegram" : provider === "turbosms" ? "sms" : "test";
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
  if (provider === "turbosms") return sendViaTurboSms(phone, code);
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

/**
 * TurboSMS HTTP API: POST https://api.turbosms.ua/message/send.json, токен у заголовку Authorization.
 * Відповідь завжди HTTP 200 — успіх визначаємо за response_code (0 — прийнято) у результаті для номера.
 */
async function sendViaTurboSms(phone: string, code: string): Promise<{ delivered: boolean }> {
  const token = process.env.TURBOSMS_TOKEN;
  // імʼя відправника — зареєстроване в TurboSMS (Senders); за замовчуванням — Eiyva
  const sender = process.env.TURBOSMS_SENDER?.trim() || "Eiyva";
  if (!token) throw new Error("TURBOSMS_TOKEN не задано");

  const res = await fetch("https://api.turbosms.ua/message/send.json", {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ recipients: [`380${phone}`], sms: { sender, text: loginSmsText(code) } }),
    signal: AbortSignal.timeout(10_000),
  });
  type Result = { response_code?: number; response_status?: string };
  const body = (await res.json().catch(() => null)) as
    (Result & { response_result?: Result[] | null }) | null;
  const recipient = body?.response_result?.[0];
  if (res.ok && recipient?.response_code === 0) return { delivered: true };

  log.error("turbosms.failed", {
    status: res.status,
    // не "code": журнал ховає поля з такою назвою як секрет (коди входу)
    responseCode: recipient?.response_code ?? body?.response_code,
    error: recipient?.response_status ?? body?.response_status,
  });
  throw new Error(`TurboSMS: ${recipient?.response_status ?? body?.response_status ?? `HTTP ${res.status}`}`);
}
