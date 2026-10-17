import { test } from "node:test";
import assert from "node:assert/strict";
import { hashPassword, passwordProblem, verifyPassword } from "./password.ts";

test("пароль: хеш перевіряється, чужий пароль — ні, сіль щоразу інша", async () => {
  const hash = await hashPassword("Водичка2026Київ");
  assert.match(hash, /^scrypt\$/);
  assert.equal(await verifyPassword("Водичка2026Київ", hash), true);
  assert.equal(await verifyPassword("водичка2026київ", hash), false);
  assert.notEqual(await hashPassword("Водичка2026Київ"), hash);
});

test("вимоги до пароля", () => {
  assert.ok(passwordProblem("short1"));
  assert.ok(passwordProblem("onlylettersherexx"));
  assert.equal(passwordProblem("normal password 42"), null);
});
