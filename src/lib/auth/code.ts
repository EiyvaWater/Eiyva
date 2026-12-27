import { createHmac, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";

/** Одноразовий код входу: хеш і перевірка. Окремо від cookie/сесій, щоб покривалося тестами з базою. */

export const CODE_TTL_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (value && value.length >= 32) return value;
  if (process.env.NODE_ENV === "production")
    throw new Error("AUTH_SECRET не задано або коротший за 32 символи");
  return "dev-only-secret-change-me-dev-only-secret";
}

export const hashCode = (phone: string, code: string) =>
  createHmac("sha256", secret()).update(`${phone}:${code}`).digest("hex");

export type VerifyResult = { ok: true } | { ok: false; reason: "invalid" | "tooManyAttempts" };

/** Перевіряє код і гасить його: до 5 спроб, код спрацьовує один раз — навіть за паралельних запитів. */
export async function consumeCode(phone: string, code: string): Promise<VerifyResult> {
  const otp = await db.otpCode.findFirst({
    where: { phone, consumedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!otp) return { ok: false, reason: "invalid" };

  // спроба зараховується до перевірки й одним запитом: паралельні запити не обійдуть ліміт
  const attempt = await db.otpCode.updateMany({
    where: { id: otp.id, consumedAt: null, attempts: { lt: MAX_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (attempt.count === 0) return { ok: false, reason: "tooManyAttempts" };

  const expected = Buffer.from(otp.codeHash, "hex");
  const actual = Buffer.from(hashCode(phone, code), "hex");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return { ok: false, reason: otp.attempts + 1 >= MAX_ATTEMPTS ? "tooManyAttempts" : "invalid" };
  }

  // код одноразовий: із двох одночасних входів спрацює один
  const consumed = await db.otpCode.updateMany({
    where: { id: otp.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  if (consumed.count === 0) return { ok: false, reason: "invalid" };
  return { ok: true };
}
