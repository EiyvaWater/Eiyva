import { test } from "node:test";
import assert from "node:assert/strict";
import { log } from "./log.ts";

test("журнал приховує персональні дані й секрети", () => {
  const lines: string[] = [];
  const original = console.info;
  console.info = (line: string) => lines.push(line);
  try {
    log.info("order.created", {
      number: "EY-1",
      phone: "671234567",
      name: "Олена",
      email: "olena@example.com",
      nested: { street: "Хрещатик", token: "abc" },
    });
  } finally {
    console.info = original;
  }
  const entry = JSON.parse(lines[0]);
  assert.equal(entry.event, "order.created");
  assert.equal(entry.number, "EY-1");
  assert.equal(entry.phone, "***4567");
  assert.equal(entry.name, "[hidden]");
  assert.equal(entry.email, "o***@example.com");
  assert.equal(entry.nested.street, "[hidden]");
  assert.equal(entry.nested.token, "[secret]");
});
