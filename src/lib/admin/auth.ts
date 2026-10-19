import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { log } from "@/lib/log";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { verifyPassword } from "./password";
import { can, homeFor, PermissionError, type Permission, type Role } from "./permissions";
import { decryptSecret, encryptSecret, generateTotpSecret, otpauthUrl, verifyTotp } from "./totp";

/**
 * Вхід співробітників: email + пароль → код із додатку (TOTP), обовʼязково для всіх.
 *  - 5 невдалих спроб (пароль або код) → блокування на 15 хвилин;
 *  - сесія 12 годин, cookie лише для /admin (httpOnly, sameSite=strict, secure на https);
 *  - у базі — лише SHA-256 токена сесії; секрет TOTP зашифрований.
 * Кожна сторінка й дія адмінки викликає requireStaff(право) — це головна перевірка доступу.
 */

const COOKIE = "eiyva_staff";
const SESSION_HOURS = 12;
const MAX_FAILS = 5;
const LOCK_MINUTES = 15;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export type StaffUser = { id: string; email: string; name: string; role: Role; phone: string };

async function requestMeta() {
  const h = await headers();
  return { ip: clientIp(h), userAgent: (h.get("user-agent") ?? "").slice(0, 300) };
}

async function registerFailure(staffId: string, failedLogins: number) {
  const fails = failedLogins + 1;
  await db.staff.update({
    where: { id: staffId },
    data:
      fails >= MAX_FAILS
        ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) }
        : { failedLogins: fails },
  });
}

export type PasswordStepResult =
  { ok: true; next: "setup" | "code" } | { ok: false; error: "invalid" | "locked" | "tooMany" };

/** Крок 1: email + пароль. Створює «неповну» сесію (лише для введення коду). */
export async function passwordStep(emailInput: string, password: string): Promise<PasswordStepResult> {
  const { ip, userAgent } = await requestMeta();
  if (!(await rateLimit(`admin-login:ip:${ip}`, 20, 15 * 60_000))) return { ok: false, error: "tooMany" };

  const email = String(emailInput ?? "")
    .trim()
    .toLowerCase()
    .slice(0, 120);
  const staff = await db.staff.findUnique({ where: { email } });
  // однакова відповідь і схожий час для «немає такого email» і «невірний пароль»
  if (!staff || !staff.isActive) {
    await verifyPassword(
      String(password ?? ""),
      "scrypt$32768$8$1$AAAAAAAAAAAAAAAAAAAAAA==$" + "A".repeat(86) + "==",
    );
    log.warn("admin.login_failed", { email, ip });
    return { ok: false, error: "invalid" };
  }
  if (staff.lockedUntil && staff.lockedUntil > new Date()) return { ok: false, error: "locked" };

  if (!(await verifyPassword(String(password ?? ""), staff.passwordHash))) {
    await registerFailure(staff.id, staff.failedLogins);
    log.warn("admin.login_failed", { staffId: staff.id, ip });
    return { ok: false, error: "invalid" };
  }

  // прибирання: прострочені сесії цього співробітника й незавершені входи (без коду) старші за 15 хвилин
  await db.staffSession.deleteMany({
    where: {
      staffId: staff.id,
      OR: [
        { expiresAt: { lt: new Date() } },
        { mfaPassed: false, createdAt: { lt: new Date(Date.now() - 15 * 60_000) } },
      ],
    },
  });

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 3600_000);
  await db.staffSession.create({
    data: { id: hashToken(token), staffId: staff.id, expiresAt, ip, userAgent, mfaPassed: false },
  });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/admin",
    expires: expiresAt,
  });
  return { ok: true, next: staff.totpEnabled ? "code" : "setup" };
}

async function currentSession() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const session = await db.staffSession.findUnique({
    where: { id: hashToken(token) },
    include: { staff: true },
  });
  if (!session || session.expiresAt <= new Date() || !session.staff.isActive) return null;
  return session;
}

/**
 * Назва запису в додатку-автентифікаторі. Для кожного сайту своя (локальний, тестовий, бойовий),
 * інакше Google Authenticator плутає або перезаписує записи з однаковою назвою й email.
 */
function totpIssuer(): string {
  try {
    const host = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "").host;
    return host ? `Eiyva Admin (${host})` : "Eiyva Admin";
  } catch {
    return "Eiyva Admin";
  }
}

/** Для першого входу: новий секрет TOTP і посилання для QR-коду (поки код не підтверджено — вхід не завершено). */
export async function beginTotpSetup(): Promise<{ ok: true; url: string; secret: string } | { ok: false }> {
  const session = await currentSession();
  if (!session || session.staff.totpEnabled) return { ok: false };
  const secret = generateTotpSecret();
  await db.staff.update({ where: { id: session.staffId }, data: { totpSecretEnc: encryptSecret(secret) } });
  return { ok: true, url: otpauthUrl(secret, session.staff.email, totpIssuer()), secret };
}

export type CodeStepResult = { ok: true; home: string } | { ok: false; error: "code" | "locked" | "expired" };

/** Крок 2: код із додатку. Завершує вхід (і вмикає TOTP при першому вході). */
export async function codeStep(code: string): Promise<CodeStepResult> {
  const session = await currentSession();
  if (!session || !session.staff.totpSecretEnc) return { ok: false, error: "expired" };
  if (!session.mfaPassed && session.createdAt < new Date(Date.now() - 15 * 60_000))
    return { ok: false, error: "expired" };
  const staff = session.staff;
  if (staff.lockedUntil && staff.lockedUntil > new Date()) return { ok: false, error: "locked" };

  const step = verifyTotp(
    decryptSecret(staff.totpSecretEnc!),
    String(code ?? "").replace(/\D/g, ""),
    staff.lastTotpStep,
  );
  if (step === null) {
    await registerFailure(staff.id, staff.failedLogins);
    log.warn("admin.totp_failed", { staffId: staff.id });
    return { ok: false, error: "code" };
  }

  await db.$transaction([
    db.staff.update({
      where: { id: staff.id },
      data: {
        totpEnabled: true,
        lastTotpStep: step,
        failedLogins: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    }),
    db.staffSession.update({ where: { id: session.id }, data: { mfaPassed: true } }),
    db.auditLog.create({
      data: {
        staffId: staff.id,
        action: staff.totpEnabled ? "auth.login" : "auth.totp_enabled",
        entity: "staff",
        entityId: staff.id,
        ip: session.ip,
      },
    }),
  ]);
  return { ok: true, home: homeFor(staff.role) };
}

/** Поточний співробітник із пройденим другим фактором (або null). */
export async function getStaff(): Promise<StaffUser | null> {
  const session = await currentSession();
  if (!session || !session.mfaPassed) return null;
  const { id, email, name, role, phone } = session.staff;
  return { id, email, name, role, phone };
}

/**
 * Головна перевірка доступу: на сторінках — перенаправляє на вхід / на свою головну,
 * у серверних діях — mode "action" кидає помилку (дія не виконується).
 */
export async function requireStaff(
  permission?: Permission,
  mode: "page" | "action" = "page",
): Promise<StaffUser> {
  const staff = await getStaff();
  if (!staff) {
    if (mode === "action") throw new PermissionError(permission ?? "dashboard.view");
    redirect("/admin/login");
  }
  if (permission && !can(staff.role, permission)) {
    log.warn("admin.forbidden", { staffId: staff.id, permission });
    if (mode === "action") throw new PermissionError(permission);
    redirect(homeFor(staff.role));
  }
  return staff;
}

export async function staffLogout(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.staffSession.deleteMany({ where: { id: hashToken(token) } });
  jar.delete({ name: COOKIE, path: "/admin" });
}

/** Запис у журнал дій (не можна змінити чи видалити — тригер у базі). */
export async function audit(
  staff: StaffUser | null,
  action: string,
  entity: string,
  entityId: string,
  data: object = {},
) {
  const { ip } = await requestMeta();
  await db.auditLog.create({ data: { staffId: staff?.id, action, entity, entityId, data, ip } });
}
