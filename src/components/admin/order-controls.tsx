"use client";

import { useState, useTransition } from "react";
import {
  setCourier,
  setDelivered,
  setOrderStatus,
  setSchedule,
  setStaffNote,
} from "@/app/admin/(panel)/orders/actions";
import { DELIVERY_SLOTS, slotLabel } from "@/lib/checkout/slots";
import { Button } from "@/components/ui/button";
import { STATUS_LABEL } from "./ui";

const BUTTON_LABEL: Record<string, string> = {
  CONFIRMED: "Підтвердити",
  DELIVERING: "Передати курʼєру / везуть",
  FAILED: "Не вдалося доставити",
  CANCELLED: "Скасувати",
  NEW: "Повернути в нові",
};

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
}) {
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

  const statusButtons = props.next.filter((s) => s !== "DELIVERED");
  const canDeliver = props.next.includes("DELIVERED");

  return (
    <aside className="grid min-w-0 gap-4 xl:sticky xl:top-6">
      <section className="rounded-block bg-surface p-5 shadow-soft">
        <h2 className="font-semibold">Дії</h2>
        <p className="mt-1 text-sm text-fg-muted">Зараз: {STATUS_LABEL[props.status]}</p>
        <div className="mt-4 grid gap-2">
          {statusButtons.map((s) => (
            <Button
              key={s}
              variant={s === "CANCELLED" || s === "FAILED" ? "secondary" : "primary"}
              fullWidth
              disabled={pending}
              onClick={() => {
                if (s === "CANCELLED" && !confirm("Скасувати замовлення? Місце в інтервалі звільниться."))
                  return;
                run(() => setOrderStatus(props.orderId, s), `Статус: ${STATUS_LABEL[s]}`);
              }}
            >
              {BUTTON_LABEL[s] ?? STATUS_LABEL[s]}
            </Button>
          ))}
          {statusButtons.length === 0 && !canDeliver ? (
            <p className="text-sm text-fg-muted">Подальших дій немає.</p>
          ) : null}
        </div>

        {canDeliver ? (
          <div className="mt-4 rounded-card bg-page p-4">
            <p className="font-medium">Доставлено</p>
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
              onClick={() => run(() => setDelivered(props.orderId, given, returned), "Позначено доставленим")}
            >
              Позначити доставленим
            </Button>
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
    </aside>
  );
}
