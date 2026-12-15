"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { issueLoginCode, getCurrentCustomer, signOut, verifyLoginCode } from "@/lib/auth";
import { normalizePhone } from "@/lib/checkout/schema";
import { db } from "@/lib/db";
import { log } from "@/lib/log";
import { NoChannelError } from "@/lib/notify/sms";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export type CodeRequestResult =
  | { ok: true; phone: string; testMode: boolean }
  | { ok: false; error: "phone" | "tooMany" | "noChannel" | "server" };

/** Крок 1: телефон → код. Ліміти: 1 код на хвилину й 5 на годину на номер, 20 на годину з однієї IP. */
export async function requestLoginCode(phoneInput: string): Promise<CodeRequestResult> {
  const phone = normalizePhone(String(phoneInput ?? ""));
  if (!phone) return { ok: false, error: "phone" };
  try {
    const ip = clientIp(await headers());
    const allowed =
      (await rateLimit(`otp:ip:${ip}`, 20, 60 * 60_000)) &&
      (await rateLimit(`otp:phone-min:${phone}`, 1, 60_000)) &&
      (await rateLimit(`otp:phone-hour:${phone}`, 5, 60 * 60_000));
    if (!allowed) return { ok: false, error: "tooMany" };
    const { delivered } = await issueLoginCode(phone);
    return { ok: true, phone, testMode: !delivered };
  } catch (error) {
    // у номера немає Telegram — не збій, а підказка клієнту
    if (error instanceof NoChannelError) return { ok: false, error: "noChannel" };
    log.error("auth.code_failed", { error, phone });
    return { ok: false, error: "server" };
  }
}

export type VerifyCodeResult = { ok: true } | { ok: false; error: "code" | "tooMany" | "server" };

/** Крок 2: перевірка коду й вхід. */
export async function confirmLoginCode(phoneInput: string, codeInput: string): Promise<VerifyCodeResult> {
  const phone = normalizePhone(String(phoneInput ?? ""));
  const code = String(codeInput ?? "").replace(/\D/g, "");
  if (!phone || code.length !== 6) return { ok: false, error: "code" };
  try {
    if (!(await rateLimit(`otp:verify:${clientIp(await headers())}`, 30, 60 * 60_000)))
      return { ok: false, error: "tooMany" };
    const result = await verifyLoginCode(phone, code);
    if (result.ok) return { ok: true };
    return { ok: false, error: result.reason === "tooManyAttempts" ? "tooMany" : "code" };
  } catch (error) {
    log.error("auth.verify_failed", { error, phone });
    return { ok: false, error: "server" };
  }
}

export async function logout(): Promise<void> {
  await signOut();
}

export type RepeatResult =
  { ok: true; lines: Array<{ sku: string; qty: number }>; returnBottles: number } | { ok: false };

/** «Повторити замовлення»: склад старого замовлення (лише товари, які ще продаються). Тільки для власника замовлення. */
export async function getRepeatLines(orderId: string): Promise<RepeatResult> {
  const customer = await getCurrentCustomer();
  if (!customer || typeof orderId !== "string") return { ok: false };
  const order = await db.order.findFirst({
    where: { id: orderId, customerId: customer.id },
    include: { items: { include: { product: { select: { sku: true, isActive: true } } } } },
  });
  if (!order) return { ok: false };
  const lines = order.items
    .filter((i) => i.product.isActive)
    .map((i) => ({ sku: i.product.sku, qty: i.qty }));
  return { ok: true, lines, returnBottles: order.returnBottles };
}

export type ProfileResult = { ok: true } | { ok: false; error: "name" | "auth" | "server" };

/** Змінити імʼя в кабінеті (воно ж підставляється у форму замовлення). */
export async function updateProfileName(nameInput: string): Promise<ProfileResult> {
  const name = String(nameInput ?? "")
    .trim()
    .replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 60) return { ok: false, error: "name" };
  try {
    const customer = await getCurrentCustomer();
    if (!customer) return { ok: false, error: "auth" };
    await db.customer.update({ where: { id: customer.id }, data: { name } });
    revalidatePath("/[lang]/kabinet", "page");
    return { ok: true };
  } catch (error) {
    log.error("account.name_failed", { error });
    return { ok: false, error: "server" };
  }
}

/** Видалити збережену адресу. Лише свою; на вже оформлені замовлення не впливає (у них — копія адреси). */
export async function deleteAddress(addressId: string): Promise<ProfileResult> {
  if (typeof addressId !== "string" || !/^[0-9a-f-]{36}$/.test(addressId))
    return { ok: false, error: "server" };
  try {
    const customer = await getCurrentCustomer();
    if (!customer) return { ok: false, error: "auth" };
    await db.address.deleteMany({ where: { id: addressId, customerId: customer.id } });
    revalidatePath("/[lang]/kabinet", "page");
    return { ok: true };
  } catch (error) {
    log.error("account.address_delete_failed", { error });
    return { ok: false, error: "server" };
  }
}
