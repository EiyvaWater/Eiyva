import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { log } from "@/lib/log";
import { sendLoginCode } from "@/lib/notify/sms";

/**
 * Вхід клієнтів за одноразовим кодом (без паролів).
 *  - код: 6 цифр, діє 5 хвилин, до 5 спроб; у базі — лише HMAC-хеш коду;
 *  - сесія: випадковий токен у cookie (httpOnly, sameSite=lax, secure на https), у базі — лише SHA-256 токена;
 *  - сесія діє 30 днів; «Вийти» видаляє її з бази.
 */

export const SESSION_COOKIE = "eiyva_session";
const SESSION_DAYS = 30;
const CODE_TTL_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (value && value.length >= 32) return value;
  if (process.env.NODE_ENV === "production")
    throw new Error("AUTH_SECRET не задано або коротший за 32 символи");
  return "dev-only-secret-change-me-dev-only-secret";
}

const hashCode = (phone: string, code: string) =>
  createHmac("sha256", secret()).update(`${phone}:${code}`).digest("hex");
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Створює й «надсилає» код. Повертає true, якщо SMS реально відправлено (false — тестовий режим, код у консолі). */
export async function issueLoginCode(phone: string): Promise<{ delivered: boolean }> {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  // попередні невикористані коди цього номера більше не діють
  await db.otpCode.updateMany({ where: { phone, consumedAt: null }, data: { consumedAt: new Date() } });
  await db.otpCode.create({
    data: { phone, codeHash: hashCode(phone, code), expiresAt: new Date(Date.now() + CODE_TTL_MS) },
  });
  return sendLoginCode(phone, code);
}

export type VerifyResult = { ok: true } | { ok: false; reason: "invalid" | "tooManyAttempts" };

/** Перевіряє код; при успіху створює (за потреби) клієнта й сесію та ставить cookie. */
export async function verifyLoginCode(phone: string, code: string): Promise<VerifyResult> {
  const otp = await db.otpCode.findFirst({
    where: { phone, consumedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!otp) return { ok: false, reason: "invalid" };
  if (otp.attempts >= MAX_ATTEMPTS) return { ok: false, reason: "tooManyAttempts" };

  const expected = Buffer.from(otp.codeHash, "hex");
  const actual = Buffer.from(hashCode(phone, code), "hex");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    await db.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    return { ok: false, reason: otp.attempts + 1 >= MAX_ATTEMPTS ? "tooManyAttempts" : "invalid" };
  }

  await db.otpCode.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });
  const customer = await db.customer.upsert({
    where: { phone },
    create: { phone, name: "Клієнт" },
    update: {},
  });

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.session.create({ data: { id: hashToken(token), customerId: customer.id, expiresAt } });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
  log.info("auth.login", { customerId: customer.id, phone });
  return { ok: true };
}

/** Поточний клієнт за cookie (або null). Читає cookie — лише в динамічних частинах сторінки (усередині Suspense). */
export async function getCurrentCustomer() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const session = await db.session.findUnique({
    where: { id: hashToken(token) },
    include: { customer: true },
  });
  if (!session || session.expiresAt <= new Date()) return null;
  return session.customer;
}

export async function signOut(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { id: hashToken(token) } });
  jar.delete(SESSION_COOKIE);
}
