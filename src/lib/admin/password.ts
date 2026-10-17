import { randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from "node:crypto";

/**
 * Паролі співробітників: scrypt (вбудований у Node, стійкий до перебору на відеокартах).
 * Формат рядка в базі: scrypt$N$r$p$<сіль base64>$<хеш base64> — параметри зберігаються разом із хешем,
 * тож їх можна посилити згодом без зміни старих паролів.
 */

const N = 2 ** 15;
const R = 8;
const P = 1;
const KEY_LEN = 64;

function scrypt(password: string, salt: Buffer, keylen: number, options: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scryptCb(password, salt, keylen, options, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password.normalize("NFKC"), salt, KEY_LEN, {
    N,
    r: R,
    p: P,
    maxmem: 128 * N * R * 2,
  });
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, n, r, p, saltB64, keyB64] = stored.split("$");
  if (algo !== "scrypt" || !saltB64 || !keyB64) return false;
  const expected = Buffer.from(keyB64, "base64");
  const key = await scrypt(password.normalize("NFKC"), Buffer.from(saltB64, "base64"), expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
    maxmem: 128 * Number(n) * Number(r) * 2,
  });
  return key.length === expected.length && timingSafeEqual(key, expected);
}

/** Мінімальні вимоги до пароля співробітника. */
export function passwordProblem(password: string): string | null {
  if (password.length < 12) return "Пароль має містити щонайменше 12 символів";
  if (password.length > 200) return "Задовгий пароль";
  if (!/[a-zа-яії]/i.test(password) || !/\d/.test(password)) return "Пароль має містити літери й цифри";
  return null;
}
