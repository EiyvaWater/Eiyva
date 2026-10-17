/**
 * Права в адмінці (RBAC). Одна таблиця на весь проєкт — її перевіряє кожна дія на сервері (requireStaff),
 * а меню лише ховає недоступні розділи. Матриця — docs/architecture.md, розділ 11.
 */

export type Role = "ADMIN" | "MANAGER" | "COURIER";

export const PERMISSIONS = {
  "dashboard.view": ["ADMIN", "MANAGER"],
  "orders.view": ["ADMIN", "MANAGER"],
  "orders.update": ["ADMIN", "MANAGER"],
  /** Видалити замовлення назавжди (тестові, дублікати) — лише адміністратор */
  "orders.delete": ["ADMIN"],
  "deliveries.view": ["ADMIN", "MANAGER"],
  "deliveries.assign": ["ADMIN", "MANAGER"],
  /** Курʼєр: лише свої доставки — перевіряється додатково за courierId */
  "courier.own": ["COURIER", "ADMIN", "MANAGER"],
  "customers.view": ["ADMIN", "MANAGER"],
  "bottles.update": ["ADMIN", "MANAGER"],
  "products.update": ["ADMIN", "MANAGER"],
  "prices.update": ["ADMIN", "MANAGER"],
  /** Оплати замовлень: перегляд і перевірка статусу в LiqPay */
  "payments.view": ["ADMIN", "MANAGER"],
  /** Повернення коштів клієнту — лише адміністратор */
  "payments.refund": ["ADMIN"],
  /** Сторінки, статті, акції, документи, SEO, оголошення */
  "content.manage": ["ADMIN", "MANAGER"],
  "settings.update": ["ADMIN"],
  "staff.manage": ["ADMIN"],
  "audit.view": ["ADMIN", "MANAGER"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: Role, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly Role[]).includes(role);
}

/** Куди вести співробітника після входу. */
export function homeFor(role: Role): string {
  return role === "COURIER" ? "/admin/courier" : "/admin";
}

export class PermissionError extends Error {
  permission: Permission;
  constructor(permission: Permission) {
    super(`Немає права: ${permission}`);
    this.permission = permission;
  }
}

/**
 * Переходи статусів замовлення, дозволені в адмінці.
 * Курʼєр може лише DELIVERING → DELIVERED/FAILED у своїх доставках (і CONFIRMED → DELIVERING, коли виїхав).
 */
export const STATUS_FLOW: Record<string, readonly string[]> = {
  NEW: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["DELIVERING", "CANCELLED", "NEW"],
  DELIVERING: ["DELIVERED", "FAILED", "CONFIRMED"],
  FAILED: ["CONFIRMED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: ["NEW"],
};

export const COURIER_FLOW: Record<string, readonly string[]> = {
  CONFIRMED: ["DELIVERING"],
  DELIVERING: ["DELIVERED", "FAILED"],
};

export function canChangeStatus(role: Role, from: string, to: string): boolean {
  const flow = role === "COURIER" ? COURIER_FLOW : STATUS_FLOW;
  return (flow[from] ?? []).includes(to);
}
