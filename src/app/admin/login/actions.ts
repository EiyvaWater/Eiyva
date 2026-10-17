"use server";

import QRCode from "qrcode";
import { beginTotpSetup, codeStep, passwordStep, staffLogout } from "@/lib/admin/auth";
import { log } from "@/lib/log";
import { redirect } from "next/navigation";

export async function loginPassword(email: string, password: string) {
  try {
    return await passwordStep(email, password);
  } catch (error) {
    log.error("admin.login_error", { error });
    return { ok: false as const, error: "server" as const };
  }
}

export async function startTotpSetup() {
  const setup = await beginTotpSetup();
  if (!setup.ok) return setup;
  const qrSvg = await QRCode.toString(setup.url, { type: "svg", margin: 1, width: 220 });
  return { ok: true as const, qrSvg, secret: setup.secret };
}

export async function loginCode(code: string) {
  try {
    return await codeStep(code);
  } catch (error) {
    log.error("admin.code_error", { error });
    return { ok: false as const, error: "expired" as const };
  }
}

export async function adminLogout() {
  await staffLogout();
  redirect("/admin/login");
}
