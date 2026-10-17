"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  setCourier,
  removeOrder,
  setDelivered,
  setOrderStatus,
  setSchedule,
  setStaffNote,
} from "@/app/admin/(panel)/orders/actions";
import { DELIVERY_SLOTS, slotLabel } from "@/lib/checkout/slots";
import { Button } from "@/components/ui/button";
import { STATUS_LABEL } from "./ui";

/** Наступний крок уперед для кожного статусу */
const FORWARD: Record<string, { to: string; label: string }> = {
  NEW: { to: "CONFIRMED", label: "Підтвердити замовлення" },
  CONFIRMED: { to: "DELIVERING", label: "Везуть — передати курʼєру" },
  DELIVERING: { to: "DELIVERED", label: "Доставлено" },
  FAILED: { to: "CONFIRMED", label: "Доставити ще раз" },
  CANCELLED: { to: "NEW", label: "Відновити замовлення" },
};
/** Крок назад (якщо помилково натиснули) */
const BACK: Record<string, string> = { CONFIRMED: "NEW", DELIVERING: "CONFIRMED" };

const STEPS = ["NEW", "CONFIRMED", "DELIVERING", "DELIVERED"] as const;
const STEP_LABEL: Record<string, string> = {
  NEW: "Нове",
  CONFIRMED: "Підтверджено",
  DELIVERING: "Везуть",
  DELIVERED: "Доставлено",
};

/** Шлях замовлення: пройдені кроки — з галочкою, поточний — виділений; «не доставлено» й «скасовано» — окремо. */
function StatusSteps({ status }: { status: string }) {
  const off = status === "CANCELLED";
  const failed = status === "FAILED";
  // «не вдалося доставити» стоїть на місці кроку «Везуть»
  const current = failed ? 2 : STEPS.indexOf(status as (typeof STEPS)[number]);
  return (
    <div className="mt-3">
      {off ? (
        <p className="mb-3 rounded-field bg-danger/10 px-3 py-2 text-sm font-medium text-danger">Скасовано</p>
      ) : null}
      <ol className={`grid grid-cols-4 ${off ? "opacity-40" : ""}`}>
        {STEPS.map((step, i) => {
          const done = !off && i < current;
          const now = !off && i === current;
          const bad = now && failed;
          return (
            <li key={step} className="relative flex flex-col items-center text-center">
              {i > 0 ? (
                <span
                  aria-hidden="true"
                  className={`absolute top-3.5 right-1/2 h-0.5 w-full -translate-y-1/2 ${
                    done || now ? "bg-primary" : "bg-line"
                  }`}
                />
              ) : null}
              <span
                className={`relative z-10 flex size-7 items-center justify-center rounded-full text-xs font-semibold ${
                  bad
                    ? "bg-danger text-white"
                    : now
                      ? "bg-primary text-on-primary ring-4 ring-primary/20"
                      : done
                        ? "bg-primary text-on-primary"
                        : "bg-surface-2 text-fg-muted ring-1 ring-line"
                }`}
                aria-hidden="true"
              >
                {bad ? "!" : done ? "✓" : i + 1}
              </span>
              <span
                className={`mt-1.5 text-xs leading-tight ${
                  bad ? "font-semibold text-danger" : now ? "font-semibold text-fg" : "text-fg-muted"
                }`}
              >
                {bad ? "Не доставлено" : STEP_LABEL[step]}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="sr-only">Поточний статус: {STATUS_LABEL[status]}</p>
    </div>
  );
}

/** Права колонка картки замовлення: статус, курʼєр, «доставлено» з тарою, нотатка менеджера. */
export function OrderControls(props: {
  orderId: string;
  status: string;
  next: string[];
  canAssign: boolean;
  couriers: Array<{ id: string; name: string }>;
  courierId: string | null;
  staffNote: string;
  defaultGiven: number;
  defaultReturned: number;
  /** Поточна дата (yyyy-mm-dd) та інтервал; canReschedule — чи можна переносити */
  date: string;
  slot: string;
  canReschedule: boolean;
  /** Оплачено онлайн — попередження при скасуванні */
  paidOnline: boolean;
  /** Адміністратор: може видалити замовлення назавжди */
  canDelete: boolean;
  orderNumber: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [note, setNote] = useState(props.staffNote);
  const [given, setGiven] = useState(props.defaultGiven);
  const [returned, setReturned] = useState(props.defaultReturned);
  const [date, setDate] = useState(props.date);
  const [slot, setSlot] = useState(props.slot);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, success: string) =>
    startTransition(async () => {
      setMessage(null);
      const r = await fn();
      setMessage(r.ok ? { ok: true, text: success } : { ok: false, text: r.error ?? "Помилка" });
    });

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);

  // головна дія — наступний крок уперед; «назад» і «скасувати» — дрібними посиланнями
  const forward = FORWARD[props.status];
  const mainAction = forward && props.next.includes(forward.to) ? forward : null;
  const canDeliver = props.next.includes("DELIVERED");
  const back = BACK[props.status] && props.next.includes(BACK[props.status]) ? BACK[props.status] : null;
  const canCancel = props.next.includes("CANCELLED");

  return (
    <aside className="grid min-w-0 gap-4 xl:sticky xl:top-6">
      <section className="rounded-block bg-surface p-5 shadow-soft">
        <h2 className="font-semibold">Статус</h2>
        <StatusSteps status={props.status} />

        <div className="mt-5 grid gap-2">
          {mainAction ? (
            props.status === "DELIVERING" ? null : (
              <Button
                variant={props.status === "CANCELLED" ? "secondary" : "primary"}
                fullWidth
                disabled={pending}
                onClick={() =>
                  run(
                    () => setOrderStatus(props.orderId, mainAction.to),
                    `Статус: ${STATUS_LABEL[mainAction.to]}`,
                  )
                }
              >
                {mainAction.label}
              </Button>
            )
          ) : props.status === "DELIVERED" ? (
            <p className="rounded-field bg-success/10 px-4 py-3 text-[0.9375rem] text-success">
              Замовлення виконано.
            </p>
          ) : null}

          {canDeliver ? (
            <div className="rounded-card bg-page p-4">
              <p className="font-medium">Доставлено — скільки бутлів</p>
              <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                <label className="grid gap-1">
                  <span className="text-fg-muted">Видано повних</span>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={given}
                    onChange={(e) => setGiven(Number(e.target.value))}
                    className="h-11 rounded-field bg-surface px-3 ring-1 ring-line ring-inset tabular"
                  />
                </label>
                <label className="grid gap-1">
                  <span className="text-fg-muted">Забрано порожніх</span>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={returned}
                    onChange={(e) => setReturned(Number(e.target.value))}
                    className="h-11 rounded-field bg-surface px-3 ring-1 ring-line ring-inset tabular"
                  />
                </label>
              </div>
              <Button
                fullWidth
                className="mt-3"
                disabled={pending}
                onClick={() =>
                  run(() => setDelivered(props.orderId, given, returned), "Позначено доставленим")
                }
              >
                Доставлено
              </Button>
            </div>
          ) : null}

          {props.next.includes("FAILED") ? (
            <Button
              variant="secondary"
              fullWidth
              disabled={pending}
              onClick={() =>
                run(() => setOrderStatus(props.orderId, "FAILED"), "Позначено: не вдалося доставити")
              }
            >
              Не вдалося доставити
            </Button>
          ) : null}
        </div>

        {/* другорядні дії — дрібніше, щоб не натиснути випадково */}
        {back || canCancel ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line pt-4 text-sm">
            {back ? (
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  run(() => setOrderStatus(props.orderId, back), `Статус: ${STATUS_LABEL[back]}`)
                }
                className="font-medium text-link hover:underline disabled:opacity-40"
              >
                ← Повернути: {STATUS_LABEL[back]}
              </button>
            ) : (
              <span />
            )}
            {canCancel && !cancelOpen ? (
              <button
                type="button"
                disabled={pending}
                onClick={() => setCancelOpen(true)}
                className="font-medium text-danger hover:underline disabled:opacity-40"
              >
                Скасувати замовлення
              </button>
            ) : null}
          </div>
        ) : null}

        {cancelOpen ? (
          <div className="mt-3 grid gap-3 rounded-card bg-danger/5 p-4 ring-1 ring-danger/30 ring-inset">
            <p className="font-medium">Скасувати замовлення?</p>
            <p className="text-sm text-fg-muted">
              Місце в інтервалі звільниться. Замовлення лишиться в списку зі статусом «Скасовано».
              {props.paidOnline ? " Оплачено онлайн — після скасування поверніть кошти в блоці оплати." : ""}
            </p>
            <input
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              maxLength={200}
              placeholder="Причина (необовʼязково): клієнт передумав…"
              aria-label="Причина скасування"
              className="h-11 rounded-field bg-surface px-3 ring-1 ring-line ring-inset"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setCancelOpen(false);
                  run(() => setOrderStatus(props.orderId, "CANCELLED", cancelReason), "Замовлення скасовано");
                }}
                className="h-10 rounded-full bg-danger px-4 text-sm font-semibold text-white disabled:opacity-40"
              >
                Так, скасувати
              </button>
              <button
                type="button"
                onClick={() => setCancelOpen(false)}
                className="h-10 rounded-full px-4 text-sm font-medium text-fg-muted hover:bg-surface-2"
              >
                Ні
              </button>
            </div>
          </div>
        ) : null}

        {message ? (
          <p role="status" className={`mt-3 text-sm ${message.ok ? "text-success" : "text-danger"}`}>
            {message.text}
          </p>
        ) : null}
      </section>

      {props.canReschedule ? (
        <section className="rounded-block bg-surface p-5 shadow-soft">
          <h2 className="font-semibold">Дата й інтервал</h2>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <input
              type="date"
              aria-label="Дата доставки"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-11 min-w-0 rounded-field bg-page px-2 ring-1 ring-line ring-inset"
            />
            <select
              aria-label="Інтервал"
              value={slot}
              onChange={(e) => setSlot(e.target.value)}
              className="h-11 min-w-0 rounded-field bg-page px-2 ring-1 ring-line ring-inset"
            >
              {DELIVERY_SLOTS.map((s) => (
                <option key={s} value={s}>
                  {slotLabel(s)}
                </option>
              ))}
            </select>
          </div>
          <Button
            variant="secondary"
            className="mt-3"
            disabled={pending || (date === props.date && slot === props.slot)}
            onClick={() => run(() => setSchedule(props.orderId, date, slot), "Доставку перенесено")}
          >
            Перенести
          </Button>
        </section>
      ) : null}

      {props.canAssign ? (
        <section className="rounded-block bg-surface p-5 shadow-soft">
          <label className="grid gap-2">
            <span className="font-semibold">Курʼєр</span>
            <select
              defaultValue={props.courierId ?? ""}
              disabled={pending}
              onChange={(e) =>
                run(() => setCourier(props.orderId, e.target.value || null), "Курʼєра збережено")
              }
              className="h-11 w-full min-w-0 rounded-field bg-page px-3 ring-1 ring-line ring-inset"
            >
              <option value="">— не призначено —</option>
              {props.couriers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          {props.couriers.length === 0 ? (
            <p className="mt-2 text-sm text-fg-muted">Курʼєрів ще немає — додайте в «Співробітники».</p>
          ) : null}
        </section>
      ) : null}

      <section className="rounded-block bg-surface p-5 shadow-soft">
        <label className="grid gap-2">
          <span className="font-semibold">Нотатка (бачать лише співробітники)</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={3}
            className="rounded-field bg-page px-3 py-2 ring-1 ring-line ring-inset"
          />
        </label>
        <Button
          variant="secondary"
          className="mt-3"
          disabled={pending || note === props.staffNote}
          onClick={() => run(() => setStaffNote(props.orderId, note), "Нотатку збережено")}
        >
          Зберегти нотатку
        </Button>
      </section>

      {props.canDelete ? (
        <section className="rounded-block p-5 ring-1 ring-danger/25 ring-inset">
          {deleteOpen ? (
            <div className="grid gap-3">
              <p className="font-medium">Видалити {props.orderNumber} назавжди?</p>
              <p className="text-sm text-fg-muted">
                Зникне разом з історією й спробами оплати; відновити не можна. Для звичайних відмов краще
                «Скасувати». У журналі дій лишиться запис про видалення.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    startTransition(async () => {
                      const r = await removeOrder(props.orderId);
                      if (r.ok) return router.replace("/admin/orders");
                      setDeleteOpen(false);
                      setMessage({ ok: false, text: r.error });
                    })
                  }
                  className="h-10 rounded-full bg-danger px-4 text-sm font-semibold text-white disabled:opacity-40"
                >
                  Так, видалити
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteOpen(false)}
                  className="h-10 rounded-full px-4 text-sm font-medium text-fg-muted hover:bg-surface-2"
                >
                  Ні
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={pending}
              onClick={() => setDeleteOpen(true)}
              className="text-sm font-medium text-danger hover:underline disabled:opacity-40"
            >
              Видалити замовлення назавжди
            </button>
          )}
        </section>
      ) : null}
    </aside>
  );
}
