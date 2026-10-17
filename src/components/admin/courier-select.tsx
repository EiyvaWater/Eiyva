"use client";

import { useState, useTransition } from "react";
import { setCourier } from "@/app/admin/(panel)/orders/actions";

/** Вибір курʼєра прямо в списку доставок (зберігається одразу). */
export function CourierSelect({
  orderId,
  courierId,
  couriers,
}: {
  orderId: string;
  courierId: string | null;
  couriers: Array<{ id: string; name: string }>;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(false);
  return (
    <select
      aria-label="Курʼєр"
      defaultValue={courierId ?? ""}
      disabled={pending}
      aria-invalid={error || undefined}
      onChange={(e) => {
        const value = e.target.value || null;
        startTransition(async () => setError(!(await setCourier(orderId, value)).ok));
      }}
      className="h-10 w-full rounded-field bg-page px-2 text-sm ring-1 ring-line ring-inset aria-invalid:ring-danger"
    >
      <option value="">— курʼєр —</option>
      {couriers.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  );
}
