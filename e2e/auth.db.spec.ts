import { expect, test } from "@playwright/test";
import { consumeCode, hashCode } from "@/lib/auth/code";
import { db } from "@/lib/db";
import { clientIp } from "@/lib/rate-limit";

/** Захист входу: ліміт спроб коду й визначення IP для лімітів. SMS не надсилаються — код створюється в базі. */

const PHONE = "990000009";
const clean = () => db.otpCode.deleteMany({ where: { phone: PHONE } });

test.beforeEach(clean);
test.afterAll(clean);

test("паралельні спроби вгадати код не обходять ліміт у 5 спроб", async () => {
  const otp = await db.otpCode.create({
    data: { phone: PHONE, codeHash: "0".repeat(64), expiresAt: new Date(Date.now() + 60_000) },
  });
  const results = await Promise.all(
    Array.from({ length: 20 }, (_, i) => consumeCode(PHONE, String(100000 + i))),
  );
  expect(results.every((r) => !r.ok)).toBe(true);
  expect((await db.otpCode.findUniqueOrThrow({ where: { id: otp.id } })).attempts).toBe(5);
  expect(await consumeCode(PHONE, "123456")).toEqual({ ok: false, reason: "tooManyAttempts" });
});

test("правильний код спрацьовує лише один раз", async () => {
  await db.otpCode.create({
    data: { phone: PHONE, codeHash: hashCode(PHONE, "246810"), expiresAt: new Date(Date.now() + 60_000) },
  });
  const results = await Promise.all([1, 2, 3].map(() => consumeCode(PHONE, "246810")));
  expect(results.filter((r) => r.ok)).toHaveLength(1);
});

test("на Vercel підроблений заголовок Cloudflare не змінює IP для лімітів", () => {
  const headers = new Headers({ "cf-connecting-ip": "1.1.1.1", "x-real-ip": "203.0.113.7" });
  expect(clientIp(headers, true)).toBe("203.0.113.7");
  expect(clientIp(headers, false)).toBe("1.1.1.1");
});
