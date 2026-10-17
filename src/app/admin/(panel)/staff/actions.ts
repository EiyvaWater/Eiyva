"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { audit, requireStaff } from "@/lib/admin/auth";
import { hashPassword } from "@/lib/admin/password";
import { PermissionError } from "@/lib/admin/permissions";
import { normalizePhone } from "@/lib/checkout/schema";
import { db } from "@/lib/db";

type Result = { ok: true; tempPassword?: string } | { ok: false; error: string };

/** Тимчасовий пароль: 16 символів без схожих літер (0/O, 1/l). Показується один раз — передати співробітнику особисто. */
function tempPassword(): string {
  const alphabet = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  while (!/\d/.test(out) || !/[a-z]/i.test(out) || out.length < 16) {
    out = Array.from({ length: 16 }, () => alphabet[randomInt(alphabet.length)]).join("");
  }
  return out;
}

async function guard<T extends Result>(fn: () => Promise<T>): Promise<Result> {
  try {
    const r = await fn();
    revalidatePath("/admin/staff");
    return r;
  } catch (error) {
    if (error instanceof PermissionError) return { ok: false, error: "Недостатньо прав" };
    const msg = String((error as Error)?.message ?? "");
    if (msg.includes("Unique constraint")) return { ok: false, error: "Такий email уже є" };
    return { ok: false, error: "Помилка" };
  }
}

export async function createStaff(input: { email: string; name: string; role: string; phone: string }) {
  return guard(async () => {
    const admin = await requireStaff("staff.manage", "action");
    const email = String(input.email ?? "")
      .trim()
      .toLowerCase();
    const name = String(input.name ?? "").trim();
    const role = ({ ADMIN: "ADMIN", MANAGER: "MANAGER", COURIER: "COURIER" } as const)[input.role as "ADMIN"];
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false as const, error: "Некоректний email" };
    if (name.length < 2) return { ok: false as const, error: "Вкажіть імʼя" };
    if (!role) return { ok: false as const, error: "Оберіть роль" };
    const phone = input.phone ? normalizePhone(input.phone) : "";
    if (phone === null) return { ok: false as const, error: "Перевірте телефон" };

    const password = tempPassword();
    const staff = await db.staff.create({
      data: { email, name, role, phone: phone ?? "", passwordHash: await hashPassword(password) },
    });
    await audit(admin, "staff.create", "staff", staff.id, { email, role });
    return { ok: true as const, tempPassword: password };
  });
}

export async function setStaffActive(staffId: string, active: boolean) {
  return guard(async () => {
    const admin = await requireStaff("staff.manage", "action");
    if (staffId === admin.id) return { ok: false as const, error: "Себе вимкнути не можна" };
    await db.$transaction([
      db.staff.update({ where: { id: staffId }, data: { isActive: active } }),
      // вимкненого одразу «викидає» з усіх пристроїв
      ...(active ? [] : [db.staffSession.deleteMany({ where: { staffId } })]),
    ]);
    await audit(admin, active ? "staff.activate" : "staff.deactivate", "staff", staffId);
    return { ok: true as const };
  });
}

/** Новий тимчасовий пароль + скидання додатку-автентифікатора (наприклад, співробітник змінив телефон). */
export async function resetStaffAccess(staffId: string) {
  return guard(async () => {
    const admin = await requireStaff("staff.manage", "action");
    const password = tempPassword();
    await db.$transaction([
      db.staff.update({
        where: { id: staffId },
        data: {
          passwordHash: await hashPassword(password),
          totpEnabled: false,
          totpSecretEnc: null,
          lastTotpStep: 0,
          failedLogins: 0,
          lockedUntil: null,
        },
      }),
      db.staffSession.deleteMany({ where: { staffId } }),
    ]);
    await audit(admin, "staff.reset_access", "staff", staffId);
    return { ok: true as const, tempPassword: password };
  });
}
