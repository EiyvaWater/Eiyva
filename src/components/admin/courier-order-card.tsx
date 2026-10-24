"use client";

import { useState, useTransition } from "react";
import { setDelivered, setOrderStatus } from "@/app/admin/(panel)/orders/actions";
import { Button } from "@/components/ui/button";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import { StatusBadge } from "./ui";

type Order = {
  id: string;
  number: string;
  status: string;
  slot: string;
  address: string;
  mapQuery: string;
  name: string;
  phone: string;
  phoneHref: string;
  items: string;
  bottles: number;
  returnBottles: number;
  total: string;
  /** Оплачено онлайн — гроші з клієнта не брати */
  paidOnline: boolean;
  /** Інтервал уже минув, а замовлення не доставлене */
  overdue: boolean;
  comment: string;
};

/** Картка доставки для курʼєра: великі кнопки під палець, тара — лічильниками. */
export function CourierOrderCard({ order }: { order: Order }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [delivering, setDelivering] = useState(false);
  const [given, setGiven] = useState(order.bottles);
  const [returned, setReturned] = useState(order.returnBottles);
  const done = order.status === "DELIVERED";

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    startTransition(async () => {
      setError(null);
      const r = await fn();
      if (!r.ok) setError(r.error ?? "Помилка");
      else setDelivering(false);
    });

  return (
    <article className={`rounded-block bg-surface p-4 shadow-soft ${done ? "opacity-60" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold tabular">{order.slot}</span>
        <StatusBadge status={order.status} overdue={order.overdue} />
      </div>
      <p className="mt-2 text-lg leading-snug font-semibold">{order.address}</p>
      <p className="mt-1 text-[0.9375rem]">
        {order.name} ·{" "}
        <a href={order.phoneHref} className="font-medium text-link tabular">
          {order.phone}
        </a>
      </p>
      <p className="mt-1 text-[0.9375rem] text-fg-muted">{order.items}</p>
      <p className="mt-1 text-[0.9375rem]">
        {order.paidOnline ? (
          <b className="text-success">Оплачено онлайн — грошей не брати</b>
        ) : (
          <>
            До сплати: <b className="tabular">{order.total}</b>
          </>
        )}
        {order.returnBottles ? ` · забрати порожніх: ${order.returnBottles}` : ""}
      </p>
      {order.comment ? (
        <p className="mt-1 rounded-field bg-warning/10 px-3 py-2 text-sm">💬 {order.comment}</p>
      ) : null}

      {!done ? (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.mapQuery)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-12 items-center justify-center rounded-full bg-surface-2 font-semibold text-link"
          >
            Маршрут
          </a>
          <a
            href={order.phoneHref}
            className="inline-flex h-12 items-center justify-center rounded-full bg-surface-2 font-semibold text-link"
          >
            Подзвонити
          </a>
          {order.status === "CONFIRMED" ? (
            <Button
              fullWidth
              className="col-span-2"
              disabled={pending}
              onClick={() => run(() => setOrderStatus(order.id, "DELIVERING"))}
            >
              Виїхав до клієнта
            </Button>
          ) : null}
          {order.status === "DELIVERING" && !delivering ? (
            <>
              <Button fullWidth disabled={pending} onClick={() => setDelivering(true)}>
                Доставлено
              </Button>
              <Button
                variant="secondary"
                fullWidth
                disabled={pending}
                onClick={() => run(() => setOrderStatus(order.id, "FAILED"))}
              >
                Не вдалося
              </Button>
            </>
          ) : null}
        </div>
      ) : null}

      {delivering ? (
        <div className="mt-4 grid gap-3 rounded-card bg-page p-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[0.9375rem]">Видав повних 19 л</span>
            <QuantityStepper
              value={given}
              min={0}
              onChange={setGiven}
              label="Видано повних"
              decreaseLabel="Менше"
              increaseLabel="Більше"
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[0.9375rem]">Забрав порожніх</span>
            <QuantityStepper
              value={returned}
              min={0}
              onChange={setReturned}
              label="Забрано порожніх"
              decreaseLabel="Менше"
              increaseLabel="Більше"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" fullWidth disabled={pending} onClick={() => setDelivering(false)}>
              Назад
            </Button>
            <Button
              fullWidth
              disabled={pending}
              onClick={() => run(() => setDelivered(order.id, given, returned))}
            >
              Підтвердити
            </Button>
          </div>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </article>
  );
}
