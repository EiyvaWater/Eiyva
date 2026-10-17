import { createHash, timingSafeEqual } from "node:crypto";

/**
 * LiqPay — підпис, перевірка й розбір даних (без мережі й бази, тому покривається unit-тестами).
 * Документація: https://www.liqpay.ua/doc/api/internet_acquiring/checkout, /doc/api/callback
 *
 *   data      = base64( JSON параметрів )
 *   signature = base64( hash( private_key + data + private_key ) )
 *
 * Алгоритм залежить від версії API: v7 (поточна) — SHA3-256, v3 (стара) — SHA-1.
 * Перевірка відповіді — тим самим алгоритмом, що й запит; «запасного» SHA-1 за даними з відповіді немає.
 */

export const LIQPAY_CHECKOUT_URL = "https://www.liqpay.ua/api/3/checkout";
export const LIQPAY_API_URL = "https://www.liqpay.ua/api/request";
/** Імітація сторінки оплати для розробки без ключів (LIQPAY_MOCK=true; на бойовому сайті вимкнена) */
export const LIQPAY_MOCK_URL = "/api/dev/liqpay";

export type LiqpayVersion = 3 | 7;

export type LiqpayConfig = {
  publicKey: string;
  privateKey: string;
  version: LiqpayVersion;
  /** Тестовий режим: статус "sandbox" вважається успішною оплатою (лише не на бойовому сайті) */
  sandbox: boolean;
  /** Імітація LiqPay для розробки: без ключів і без мережі, сторінка оплати — /api/dev/liqpay */
  mock: boolean;
};

export function encodeData(params: Record<string, unknown>): string {
  return Buffer.from(JSON.stringify(params), "utf8").toString("base64");
}

export function decodeData(data: string): Record<string, unknown> | null {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data) || data.length > 64_000) return null;
  try {
    const value: unknown = JSON.parse(Buffer.from(data, "base64").toString("utf8"));
    return value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function sign(data: string, privateKey: string, version: LiqpayVersion): string {
  const algorithm = version === 7 ? "sha3-256" : "sha1";
  return createHash(algorithm)
    .update(privateKey + data + privateKey, "utf8")
    .digest("base64");
}

/** Порівняння за сталий час (не підказує, скільки символів підпису збіглося). */
export function verify(data: string, signature: string, config: LiqpayConfig): boolean {
  if (typeof data !== "string" || typeof signature !== "string" || !data || !signature) return false;
  const expected = Buffer.from(sign(data, config.privateKey, config.version));
  const received = Buffer.from(signature);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

/** Копійки → сума для LiqPay (950 грн, 950.5 грн). */
export const toLiqpayAmount = (kop: number) => Math.round(kop) / 100;
/** Сума з відповіді LiqPay → копійки (950.5 → 95050). */
export const fromLiqpayAmount = (amount: unknown) => {
  const n = typeof amount === "string" ? Number(amount) : amount;
  return typeof n === "number" && Number.isFinite(n) ? Math.round(n * 100) : null;
};

export type CheckoutForm = { action: string; data: string; signature: string };

/** Параметри переходу на сторінку оплати LiqPay (браузер надсилає їх POST-формою). */
export function buildCheckout(
  config: LiqpayConfig,
  p: {
    orderId: string;
    amountKop: number;
    description: string;
    resultUrl: string;
    serverUrl: string;
    language: "uk" | "en";
    /** Термін дії посилання на оплату */
    expiresAt?: Date;
    paytypes?: string;
  },
): CheckoutForm {
  const params: Record<string, unknown> = {
    version: config.version,
    public_key: config.publicKey,
    action: "pay",
    amount: toLiqpayAmount(p.amountKop),
    currency: "UAH",
    description: p.description,
    order_id: p.orderId,
    result_url: p.resultUrl,
    server_url: p.serverUrl,
    language: p.language,
  };
  if (p.expiresAt) params.expired_date = liqpayDate(p.expiresAt);
  if (p.paytypes) params.paytypes = p.paytypes;
  const data = encodeData(params);
  return {
    action: config.mock ? LIQPAY_MOCK_URL : LIQPAY_CHECKOUT_URL,
    data,
    signature: sign(data, config.privateKey, config.version),
  };
}

/** Запит до API (status, refund): тіло форми для POST на LIQPAY_API_URL. */
export function buildApiRequest(config: LiqpayConfig, params: Record<string, unknown>): URLSearchParams {
  const data = encodeData({ version: config.version, public_key: config.publicKey, ...params });
  return new URLSearchParams({ data, signature: sign(data, config.privateKey, config.version) });
}

/** "2026-10-17 13:05:00" за UTC — формат expired_date у LiqPay. */
export function liqpayDate(date: Date): string {
  return date.toISOString().slice(0, 19).replace("T", " ");
}

// ───────────── Статуси ─────────────

export type PaymentState = "PENDING" | "PAID" | "FAILED" | "REFUNDED";

const FAILED = new Set(["failure", "error", "try_again", "unsubscribed"]);
/**
 * Статус LiqPay → наш стан оплати.
 * success (і sandbox у тестовому режимі) — оплачено; reversed — повернено; failure/error/try_again — не вдалося;
 * усе інше (3ds_verify, processing, wait_accept, wait_secure…) — ще в процесі, перевіримо пізніше.
 */
export function mapStatus(status: unknown, sandbox: boolean): PaymentState {
  if (status === "success" || (sandbox && status === "sandbox")) return "PAID";
  if (status === "reversed") return "REFUNDED";
  if (typeof status === "string" && FAILED.has(status)) return "FAILED";
  return "PENDING";
}

/** Дозволені зміни стану: оплачене не стає «не вдалося» від запізнілого повідомлення, повернене — остаточне. */
export function canMove(from: PaymentState, to: PaymentState): boolean {
  if (from === to) return false;
  if (from === "REFUNDED") return false;
  if (from === "PAID") return to === "REFUNDED";
  return true; // PENDING/FAILED → будь-який (повторна спроба оплати тим самим order_id неможлива, але статус уточнюється)
}

/** Поля відповіді, які зберігаємо (без імені й телефону платника). */
export function safeFields(d: Record<string, unknown>) {
  const pick = (k: string) => (typeof d[k] === "string" || typeof d[k] === "number" ? d[k] : undefined);
  return {
    status: pick("status"),
    order_id: pick("order_id"),
    payment_id: pick("payment_id"),
    amount: pick("amount"),
    currency: pick("currency"),
    paytype: pick("paytype"),
    action: pick("action"),
    err_code: pick("err_code"),
    err_description: pick("err_description"),
    sender_card_mask2: pick("sender_card_mask2"),
    end_date: pick("end_date"),
    refund_amount: pick("refund_amount"),
  };
}

/** Налаштування з оточення; null — онлайн-оплата вимкнена (ключі не задані). */
export function liqpayConfigFromEnv(
  env: Record<string, string | undefined> = process.env,
): LiqpayConfig | null {
  const publicKey = env.LIQPAY_PUBLIC_KEY?.trim();
  const privateKey = env.LIQPAY_PRIVATE_KEY?.trim();
  const production = env.NODE_ENV === "production" || env.VERCEL_ENV === "production";
  if (!publicKey || !privateKey) {
    // без ключів — лише імітація для розробки, якщо її явно ввімкнули
    if (env.LIQPAY_MOCK === "true" && !production)
      return {
        publicKey: "mock_public",
        privateKey: "mock_private_dev_only",
        version: 7,
        sandbox: true,
        mock: true,
      };
    return null;
  }
  const version = env.LIQPAY_API_VERSION === "3" ? 3 : 7;
  // тестовий режим ніколи не вмикається на бойовому сайті
  const sandbox = env.LIQPAY_SANDBOX === "true" && env.VERCEL_ENV !== "production";
  return { publicKey, privateKey, version, sandbox, mock: false };
}
