import { test } from "node:test";
import assert from "node:assert/strict";
import { loginSmsText } from "./sms-text.ts";

test("SMS з кодом вміщується в одне повідомлення кирилицею (≤ 70 символів)", () => {
  const text = loginSmsText("482913");
  assert.ok(text.length <= 70, `${text.length}: ${text}`);
  assert.match(text, /482913/);
});
