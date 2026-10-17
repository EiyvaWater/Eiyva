import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import {
  base32Decode,
  base32Encode,
  decryptSecret,
  encryptSecret,
  totpCode,
  totpStep,
  verifyTotp,
} from "./totp.ts";

// Тестовий секрет із RFC 6238: ASCII "12345678901234567890"
const RFC_SECRET = base32Encode(Buffer.from("12345678901234567890"));

test("коди збігаються з еталонними значеннями RFC 6238", () => {
  assert.equal(totpCode(RFC_SECRET, totpStep(59_000), 8), "94287082");
  assert.equal(totpCode(RFC_SECRET, totpStep(1111111109_000), 8), "07081804");
  assert.equal(totpCode(RFC_SECRET, totpStep(2000000000_000), 8), "69279037");
});

test("base32 туди й назад", () => {
  const buf = randomBytes(20);
  assert.deepEqual(base32Decode(base32Encode(buf)), buf);
});

test("перевірка коду: допуск ±30 с і заборона повтору", () => {
  const now = 1_800_000_000_000;
  const step = totpStep(now);
  const code = totpCode(RFC_SECRET, step);
  assert.equal(verifyTotp(RFC_SECRET, code, 0, now), step);
  assert.equal(verifyTotp(RFC_SECRET, code, 0, now + 30_000), step); // на крок пізніше — ще приймаємо
  assert.equal(verifyTotp(RFC_SECRET, code, 0, now + 90_000), null); // занадто пізно
  assert.equal(verifyTotp(RFC_SECRET, code, step, now), null); // той самий код удруге — ні
  assert.equal(verifyTotp(RFC_SECRET, "12345", 0, now), null);
});

test("шифрування секрету: розшифровується лише правильним ключем", () => {
  const k1 = randomBytes(32);
  const k2 = randomBytes(32);
  const enc = encryptSecret(RFC_SECRET, k1);
  assert.equal(decryptSecret(enc, k1), RFC_SECRET);
  assert.throws(() => decryptSecret(enc, k2));
});
