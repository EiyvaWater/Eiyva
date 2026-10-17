"use client";

import { useState, useTransition } from "react";
import { updateProduct } from "@/app/admin/(panel)/products/actions";

type P = {
  sku: string;
  name: string;
  category: string;
  priceUah: string;
  depositUah: string;
  isActive: boolean;
  placeholder: boolean;
};

export function ProductRow({ product }: { product: P }) {
  const [price, setPrice] = useState(product.priceUah);
  const [deposit, setDeposit] = useState(product.depositUah);
  const [active, setActive] = useState(product.isActive);
  const [state, setState] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const dirty = price !== product.priceUah || deposit !== product.depositUah || active !== product.isActive;
  const input = "h-10 w-28 rounded-field bg-page px-3 ring-1 ring-line ring-inset tabular";

  return (
    <tr>
      <td className="px-4 py-3 lg:pl-6">
        <span className="font-medium">{product.name}</span>
        <span className="block text-sm text-fg-muted">
          {product.category} · {product.sku}
          {product.placeholder ? " · ціна-заглушка" : ""}
        </span>
      </td>
      <td className="px-4 py-3">
        <input
          aria-label={`Ціна: ${product.name}`}
          inputMode="decimal"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          className={input}
        />
      </td>
      <td className="px-4 py-3">
        <input
          aria-label={`Застава: ${product.name}`}
          inputMode="decimal"
          value={deposit}
          onChange={(e) => setDeposit(e.target.value)}
          className={input}
        />
      </td>
      <td className="px-4 py-3">
        <input
          type="checkbox"
          aria-label={`Показувати: ${product.name}`}
          checked={active}
          onChange={(e) => setActive(e.target.checked)}
          className="size-5"
        />
      </td>
      <td className="px-4 py-3 text-right">
        <button
          type="button"
          disabled={!dirty || pending}
          onClick={() =>
            startTransition(async () => {
              const r = await updateProduct(product.sku, {
                priceUah: price,
                depositUah: deposit,
                isActive: active,
              });
              setState(r.ok ? { ok: true, text: "Збережено" } : { ok: false, text: r.error });
            })
          }
          className="h-10 rounded-full bg-primary px-4 text-sm font-semibold text-on-primary disabled:opacity-40"
        >
          Зберегти
        </button>
        {state ? (
          <span className={`ml-2 text-sm ${state.ok ? "text-success" : "text-danger"}`}>{state.text}</span>
        ) : null}
      </td>
    </tr>
  );
}
