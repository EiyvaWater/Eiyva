/**
 * Створення співробітника з терміналу (насамперед — першого адміністратора, коли в адмінці ще нікого немає).
 *   pnpm admin:create
 * Далі в адмінці: увійти з цим email і паролем → відсканувати QR-код додатком-автентифікатором.
 * Інших співробітників зручніше додавати в самій адмінці (розділ «Співробітники»).
 */
import { existsSync } from "node:fs";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client.ts";
import { hashPassword, passwordProblem } from "../../src/lib/admin/password.ts";

for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const rl = createInterface({ input: stdin, output: stdout });

/** Пароль без показу символів на екрані (читаємо клавіші напряму, замість символів — зірочки). */
function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    stdout.write(question);
    if (stdin.isTTY) stdin.setRawMode(true);
    stdin.resume();
    let value = "";
    const onData = (chunk: Buffer) => {
      for (const ch of chunk.toString("utf8")) {
        if (ch === "\r" || ch === "\n") {
          if (stdin.isTTY) stdin.setRawMode(false);
          stdin.off("data", onData);
          stdin.pause();
          stdout.write("\n");
          resolve(value);
          return;
        }
        if (ch === "\u0003") {
          // Ctrl+C
          stdout.write("\n");
          process.exit(130);
        }
        if (ch === "\u007f" || ch === "\b") {
          if (value.length > 0) {
            value = value.slice(0, -1);
            stdout.write("\b \b");
          }
          continue;
        }
        value += ch;
        stdout.write("*");
      }
    };
    stdin.on("data", onData);
  });
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

try {
  const email = (await rl.question("Email: ")).trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Некоректний email");
  const name = (await rl.question("Ім'я: ")).trim();
  if (name.length < 2) throw new Error("Вкажіть ім'я");
  const roleInput =
    (await rl.question("Роль (admin / manager / courier) [admin]: ")).trim().toLowerCase() || "admin";
  const role = ({ admin: "ADMIN", manager: "MANAGER", courier: "COURIER" } as const)[roleInput as "admin"];
  if (!role) throw new Error("Невідома роль");
  // readline більше не потрібен: далі пароль читаємо самі, щоб він не відображався
  rl.close();
  const password = await askHidden("Пароль (від 12 символів, літери й цифри): ");
  const problem = passwordProblem(password);
  if (problem) throw new Error(problem);
  const repeat = await askHidden("Ще раз пароль: ");
  if (repeat !== password) throw new Error("Паролі не збігаються");

  const passwordHash = await hashPassword(password);
  const staff = await db.staff.upsert({
    where: { email },
    // існуючий співробітник: новий пароль і скидання входу з додатком (QR доведеться відсканувати заново)
    update: {
      name,
      role,
      passwordHash,
      totpEnabled: false,
      totpSecretEnc: null,
      isActive: true,
      failedLogins: 0,
      lockedUntil: null,
    },
    create: { email, name, role, passwordHash },
  });
  await db.auditLog.create({
    data: { action: "staff.create_cli", entity: "staff", entityId: staff.id, data: { email, role } },
  });
  await db.staffSession.deleteMany({ where: { staffId: staff.id } });
  console.info(
    `\nГотово: ${name} <${email}>, роль ${role}. Увійдіть на /admin/login і підключіть додаток-автентифікатор.\n`,
  );
} catch (error) {
  console.error(`\nПомилка: ${(error as Error).message}\n`);
  process.exitCode = 1;
} finally {
  rl.close();
  await db.$disconnect();
  stdin.pause();
}
