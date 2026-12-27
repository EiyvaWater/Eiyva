/**
 * Журнал сервера: один рядок JSON на подію (зручно шукати й збирати в сервісі логів).
 * Персональні дані автоматично приховуються: телефон, ім'я, адреса, коментар, токени, коди.
 *   log.info("order.created", { number, totalKop, phone })  →  {"level":"info","event":"order.created",...,"phone":"***4567"}
 */

const SECRET_KEYS = new Set([
  "token",
  "publicToken",
  "code",
  "password",
  "secret",
  "cookie",
  "authorization",
]);
const PERSONAL_KEYS = new Set([
  "name",
  "contactName",
  "street",
  "house",
  "apartment",
  "address",
  "comment",
  "company",
]);

function redact(key: string, value: unknown): unknown {
  if (SECRET_KEYS.has(key)) return "[secret]";
  if (PERSONAL_KEYS.has(key)) return "[hidden]";
  // п***@gmail.com: видно, чий це вхід, але не вся адреса
  if (key === "email" && typeof value === "string") return value.replace(/^(.).*?(?=@|$)/, "$1***");
  if ((key === "phone" || key === "contactPhone") && typeof value === "string")
    return `***${value.slice(-4)}`;
  if (value instanceof Error) return { message: value.message, name: value.name, stack: value.stack };
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, redact(k, v)]));
  }
  return value;
}

type Fields = Record<string, unknown>;

function write(level: "info" | "warn" | "error", event: string, fields: Fields = {}) {
  const line = JSON.stringify({
    time: new Date().toISOString(),
    level,
    event,
    ...(redact("", fields) as Fields),
  });
  if (process.env.NODE_ENV === "development") devFile(line);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.info(line);
}

export const log = {
  info: (event: string, fields?: Fields) => write("info", event, fields),
  warn: (event: string, fields?: Fields) => write("warn", event, fields),
  error: (event: string, fields?: Fields) => write("error", event, fields),
};

/** Лише в розробці: копія журналу в .next/dev-server.log (зручно переглядати помилки без терміналу). */
function devFile(line: string) {
  import("node:fs").then((fs) => fs.appendFileSync(".next/dev-server.log", line + "\n")).catch(() => {});
}
