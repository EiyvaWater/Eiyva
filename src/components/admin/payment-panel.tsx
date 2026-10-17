"use client";

import { useState, useTransition } from "react";
import { checkOrderPayment, refundOrderPayment } from "@/app/admin/(panel)/orders/actions";
import { cn } from "@/lib/cn";

export type PaymentRow = {
  providerOrderId: string;
  state: "PENDING" | "PAID" | "FAILED" | "REFUNDED";
  providerStatus: string;
  amount: string;
  paytype: string;
  cardMask: string;
  created: string;
  paid: string;
  refunded: string;
};

const STATE: Record<PaymentRow["state"], { text: string; tone: string }> = {
  PENDING: { text: "Очікує", tone: "bg-warning/15 text-warning" },
  PAID: { text: "Оплачено", tone: "bg-success/15 text-success" },
  FAILED: { text: "Не пройшла", tone: "bg-danger/10 text-danger" },
  REFUNDED: { text: "Повернено", tone: "bg-fg/10 text-fg-muted" },
};

/** Оплата онлайн у картці замовлення: спроби оплати, перевірка статусу в LiqPay, повернення (лише адмін). */
export function PaymentPanel({
  orderId,
  payments,
  canRefund,
  orderCancelled,
}: {
  orderId: string;
  payments: PaymentRow[];
  canRefund: boolean;
  orderCancelled: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, success: string) =>
    startTransition(async () => {
      setNotice(null);
      try {
        const r = await fn();
        setNotice(r.ok ? { ok: true, text: success } : { ok: false, text: r.error ?? "Помилка" });
      } catch {
        setNotice({ ok: false, text: "Немає звʼязку із сервером" });
      }
    });
  const paid = payments.find((p) => p.state === "PAID");

  return (
    <div className="grid gap-3">
      {orderCancelled && paid ? (
        <p className="rounded-field bg-danger/10 p-3 text-sm text-danger">
          Замовлення скасовано, але оплату отримано — поверніть кошти клієнту.
        </p>
      ) : null}
      {payments.length ? (
        <ul className="grid gap-2">
          {payments.map((p) => (
            <li
              key={p.providerOrderId}
              className="rounded-field bg-page p-3 text-[0.9375rem] ring-1 ring-line ring-inset"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium tabular">{p.providerOrderId}</span>
                <span className={cn("rounded-full px-2.5 py-0.5 text-sm font-medium", STATE[p.state].tone)}>
                  {STATE[p.state].text}
                </span>
              </div>
              <p className="mt-1 text-sm text-fg-muted">
                {p.amount} · створено {p.created}
                {p.providerStatus ? ` · LiqPay: ${p.providerStatus}` : ""}
                {p.cardMask ? ` · ${p.cardMask}` : ""}
                {p.paytype ? ` (${p.paytype})` : ""}
                {p.paid ? ` · оплачено ${p.paid}` : ""}
                {p.refunded ? ` · повернено ${p.refunded}` : ""}
              </p>
              {canRefund && p.state === "PAID" ? (
                confirm === p.providerOrderId ? (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="text-sm">Повернути {p.amount} на картку клієнта?</span>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => {
                        setConfirm(null);
                        run(() => refundOrderPayment(orderId, p.providerOrderId), "Кошти повернено");
                      }}
                      className="h-9 rounded-full bg-danger px-4 text-sm font-semibold text-white disabled:opacity-40"
                    >
                      Так, повернути
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirm(null)}
                      className="h-9 px-2 text-sm text-fg-muted"
                    >
                      Скасувати
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => setConfirm(p.providerOrderId)}
                    className="mt-2 h-9 rounded-full px-3 text-sm font-medium text-danger ring-1 ring-danger/40 ring-inset hover:bg-danger/10 disabled:opacity-40"
                  >
                    Повернути кошти
                  </button>
                )
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-fg-muted">Клієнт ще не переходив до оплати.</p>
      )}
      {!payments.some((p) => p.state === "PAID" || p.state === "REFUNDED") &&
      payments.some((p) => p.state === "PENDING" || p.state === "FAILED") ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => checkOrderPayment(orderId), "Статус оновлено")}
          className="h-10 w-fit rounded-full bg-surface px-4 text-sm font-semibold text-link ring-1 ring-line ring-inset hover:bg-surface-2 disabled:opacity-40"
        >
          {pending ? "Перевіряю…" : "Перевірити статус у LiqPay"}
        </button>
      ) : null}
      {notice ? (
        <p role="status" className={cn("text-sm font-medium", notice.ok ? "text-success" : "text-danger")}>
          {notice.text}
        </p>
      ) : null}
    </div>
  );
}
