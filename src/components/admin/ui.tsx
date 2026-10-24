import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { slotLabel } from "@/lib/checkout/slots";
import { formatMoney } from "@/lib/format";

export const STATUS_LABEL: Record<string, string> = {
  NEW: "Нове",
  CONFIRMED: "Підтверджено",
  DELIVERING: "Везуть",
  DELIVERED: "Доставлено",
  FAILED: "Не доставлено",
  CANCELLED: "Скасовано",
};

const STATUS_TONE: Record<string, string> = {
  NEW: "bg-warning/15 text-warning",
  CONFIRMED: "bg-link/10 text-link",
  DELIVERING: "bg-primary/15 text-link",
  DELIVERED: "bg-success/15 text-success",
  FAILED: "bg-danger/10 text-danger",
  CANCELLED: "bg-fg/10 text-fg-muted",
};

/** Статус замовлення; overdue — ще й червона позначка «Прострочено» (див. isOverdue у lib/checkout/slots). */
export function StatusBadge({ status, overdue = false }: { status: string; overdue?: boolean }) {
  const badge = (
    <span
      className={cn(
        "inline-flex h-7 items-center rounded-full px-3 text-sm font-medium whitespace-nowrap",
        STATUS_TONE[status],
      )}
    >
      {STATUS_LABEL[status] ?? status}
    </span>
  );
  if (!overdue) return badge;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {badge}
      <OverdueBadge />
    </span>
  );
}

export function OverdueBadge() {
  return (
    <span
      title="Інтервал доставки вже минув, а замовлення не доставлене й не скасоване"
      className="inline-flex h-7 items-center gap-1 rounded-full bg-danger px-3 text-sm font-semibold whitespace-nowrap text-white"
    >
      <span aria-hidden="true">!</span>
      Прострочено
    </span>
  );
}

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <h1 className="text-h2">{title}</h1>
      {children}
    </div>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-block bg-surface p-5 shadow-soft lg:p-6", className)}>{children}</section>
  );
}

export const money = (kop: number) => formatMoney(kop, "uk");
export const phone = (digits: string) =>
  digits ? `+380 ${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5, 7)} ${digits.slice(7)}` : "—";

/** Дата доставки (календарна, без часового поясу). */
export function deliveryDay(date: Date, withWeekday = true) {
  return new Intl.DateTimeFormat("uk-UA", {
    ...(withWeekday ? { weekday: "short" } : {}),
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(date);
}

/** Момент часу за Києвом. */
export function kyivTime(date: Date) {
  return new Intl.DateTimeFormat("uk-UA", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Kyiv",
  }).format(date);
}

export const slot = slotLabel;

export function addressLine(o: {
  street: string;
  house: string;
  apartment: string;
  entrance?: string;
  floor?: string;
  company?: string;
}) {
  return [
    o.company,
    `${o.street}, ${o.house}`,
    o.apartment ? `кв./оф. ${o.apartment}` : "",
    o.entrance ? `підʼїзд ${o.entrance}` : "",
    o.floor ? `поверх ${o.floor}` : "",
  ]
    .filter(Boolean)
    .join(", ");
}
