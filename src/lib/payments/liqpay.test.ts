import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  buildApiRequest,
  buildCheckout,
  canMove,
  decodeData,
  encodeData,
  fromLiqpayAmount,
  liqpayConfigFromEnv,
  mapStatus,
  safeFields,
  sign,
  toLiqpayAmount,
  verify,
  type LiqpayConfig,
} from "./liqpay.ts";

const v7: LiqpayConfig = {
  publicKey: "sandbox_pub",
  privateKey: "sandbox_priv",
  version: 7,
  sandbox: true,
  mock: false,
};
const v3: LiqpayConfig = { ...v7, version: 3 };

test("підпис: v7 — SHA3-256, v3 — SHA-1 від private+data+private", () => {
  const data = encodeData({ a: 1 });
  const s7 = createHash("sha3-256").update(`sandbox_priv${data}sandbox_priv`).digest("base64");
  const s3 = createHash("sha1").update(`sandbox_priv${data}sandbox_priv`).digest("base64");
  assert.equal(sign(data, "sandbox_priv", 7), s7);
  assert.equal(sign(data, "sandbox_priv", 3), s3);
  assert.notEqual(s7, s3);
});

test("приклад data з документації LiqPay розбирається", () => {
  const data =
    "eyJ2ZXJzaW9uIjozLCJwdWJsaWNfa2V5IjoiaTAwMDAwMDAwIiwiYWN0aW9uIjoicGF5IiwiYW1vdW50IjozLCJjdXJyZW5jeSI6IlVBSCIsImRlc2NyaXB0aW9uIjoidGVzdCIsIm9yZGVyX2lkIjoiMDAwMDAwIn0=";
  assert.deepEqual(decodeData(data), {
    version: 3,
    public_key: "i00000000",
    action: "pay",
    amount: 3,
    currency: "UAH",
    description: "test",
    order_id: "000000",
  });
});

test("перевірка підпису: справжній — так; підмінені дані, чужий ключ, інша версія — ні", () => {
  const data = encodeData({ order_id: "EY-1", status: "success", amount: 950 });
  const signature = sign(data, v7.privateKey, 7);
  assert.equal(verify(data, signature, v7), true);
  const forged = encodeData({ order_id: "EY-1", status: "success", amount: 1 });
  assert.equal(verify(forged, signature, v7), false);
  assert.equal(verify(data, sign(data, "other", 7), v7), false);
  assert.equal(verify(data, sign(data, v7.privateKey, 3), v7), false, "SHA-1 підпис не приймається для v7");
  assert.equal(verify(data, "", v7), false);
  assert.equal(verify("", signature, v7), false);
  assert.equal(verify(data, signature.slice(0, -2), v7), false);
});

test("розбір data: лише обʼєкт JSON у base64", () => {
  assert.deepEqual(decodeData(encodeData({ x: "ї" })), { x: "ї" });
  assert.equal(decodeData("не base64!"), null);
  assert.equal(decodeData(Buffer.from("[1,2]").toString("base64")), null);
  assert.equal(decodeData(Buffer.from("not json").toString("base64")), null);
});

test("суми: копійки ↔ гривні без похибок", () => {
  assert.equal(toLiqpayAmount(95050), 950.5);
  assert.equal(toLiqpayAmount(95000), 950);
  assert.equal(fromLiqpayAmount(950.5), 95050);
  assert.equal(fromLiqpayAmount("950.50"), 95050);
  assert.equal(fromLiqpayAmount(0.1 + 0.2), 30);
  assert.equal(fromLiqpayAmount("abc"), null);
  assert.equal(fromLiqpayAmount(undefined), null);
});

test("форма оплати: параметри й підпис", () => {
  const form = buildCheckout(v7, {
    orderId: "EY-261017-1234-1",
    amountKop: 95000,
    description: "Замовлення EY-261017-1234",
    resultUrl: "https://eiyva.ua/zamovlennia/t",
    serverUrl: "https://eiyva.ua/api/payments/liqpay/callback",
    language: "uk",
    expiresAt: new Date("2026-10-17T12:00:00Z"),
  });
  assert.equal(form.action, "https://www.liqpay.ua/api/3/checkout");
  assert.equal(verify(form.data, form.signature, v7), true);
  const params = decodeData(form.data)!;
  assert.equal(params.version, 7);
  assert.equal(params.action, "pay");
  assert.equal(params.amount, 950);
  assert.equal(params.currency, "UAH");
  assert.equal(params.public_key, "sandbox_pub");
  assert.equal(params.expired_date, "2026-10-17 12:00:00");
  assert.equal("private_key" in params, false);
  assert.ok(
    !Buffer.from(form.data, "base64").toString().includes("sandbox_priv"),
    "приватний ключ не в data",
  );
});

test("запит до API підписаний і містить версію та публічний ключ", () => {
  const body = buildApiRequest(v3, { action: "status", order_id: "EY-1" });
  const data = body.get("data")!;
  assert.equal(verify(data, body.get("signature")!, v3), true);
  assert.deepEqual(decodeData(data), {
    version: 3,
    public_key: "sandbox_pub",
    action: "status",
    order_id: "EY-1",
  });
});

test("статуси LiqPay → стан оплати", () => {
  assert.equal(mapStatus("success", false), "PAID");
  assert.equal(mapStatus("sandbox", true), "PAID");
  assert.equal(mapStatus("sandbox", false), "PENDING", "sandbox не рахується на бойовому");
  assert.equal(mapStatus("reversed", false), "REFUNDED");
  for (const s of ["failure", "error", "try_again"]) assert.equal(mapStatus(s, false), "FAILED");
  for (const s of ["3ds_verify", "processing", "wait_accept", "wait_secure", "prepared", undefined, 42])
    assert.equal(mapStatus(s, false), "PENDING");
});

test("переходи стану: оплачене не «відкочується» запізнілим повідомленням", () => {
  assert.equal(canMove("PENDING", "PAID"), true);
  assert.equal(canMove("FAILED", "PAID"), true);
  assert.equal(canMove("PAID", "FAILED"), false);
  assert.equal(canMove("PAID", "PENDING"), false);
  assert.equal(canMove("PAID", "REFUNDED"), true);
  assert.equal(canMove("REFUNDED", "PAID"), false);
  assert.equal(canMove("PAID", "PAID"), false);
});

test("у журнал не потрапляють імʼя й телефон платника", () => {
  const f = safeFields({
    status: "success",
    sender_first_name: "Іван",
    sender_phone: "380671234567",
    amount: 1,
  });
  assert.equal("sender_first_name" in f, false);
  assert.equal("sender_phone" in f, false);
  assert.equal(f.status, "success");
});

test("налаштування з оточення: без ключів — вимкнено; sandbox не на бойовому", () => {
  assert.equal(liqpayConfigFromEnv({}), null);
  const c = liqpayConfigFromEnv({ LIQPAY_PUBLIC_KEY: "p", LIQPAY_PRIVATE_KEY: "k", LIQPAY_SANDBOX: "true" });
  assert.deepEqual(c, { publicKey: "p", privateKey: "k", version: 7, sandbox: true, mock: false });
  const prod = liqpayConfigFromEnv({
    LIQPAY_PUBLIC_KEY: "p",
    LIQPAY_PRIVATE_KEY: "k",
    LIQPAY_SANDBOX: "true",
    VERCEL_ENV: "production",
  });
  assert.equal(prod?.sandbox, false);
  assert.equal(
    liqpayConfigFromEnv({ LIQPAY_PUBLIC_KEY: "p", LIQPAY_PRIVATE_KEY: "k", LIQPAY_API_VERSION: "3" })
      ?.version,
    3,
  );
});

test("імітація LiqPay: лише без ключів, за прапорцем і не на бойовому сайті", () => {
  const mock = liqpayConfigFromEnv({ LIQPAY_MOCK: "true", NODE_ENV: "development" });
  assert.equal(mock?.mock, true);
  assert.equal(liqpayConfigFromEnv({ LIQPAY_MOCK: "true", NODE_ENV: "production" }), null);
  assert.equal(liqpayConfigFromEnv({ LIQPAY_MOCK: "true", VERCEL_ENV: "production" }), null);
  assert.equal(liqpayConfigFromEnv({ NODE_ENV: "development" }), null);
  // справжні ключі важливіші за імітацію
  assert.equal(
    liqpayConfigFromEnv({ LIQPAY_MOCK: "true", LIQPAY_PUBLIC_KEY: "p", LIQPAY_PRIVATE_KEY: "k" })?.mock,
    false,
  );
  const form = buildCheckout(mock!, {
    orderId: "EY-1-1",
    amountKop: 100,
    description: "x",
    resultUrl: "http://localhost:3000/x",
    serverUrl: "http://localhost:3000/cb",
    language: "uk",
  });
  assert.equal(form.action, "/api/dev/liqpay");
});
