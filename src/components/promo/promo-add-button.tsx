"use client";

import { Button } from "@/components/ui/button";
import { useCart } from "@/components/cart/cart-provider";

/** Кладе в кошик товари акції (доповнює до потрібної кількості, зайвого не додає) і відкриває кошик із сумою. */
export function PromoAddButton({
  items,
  label,
  className,
}: {
  items: Array<{ sku: string; qty: number }>;
  label: string;
  className?: string;
}) {
  const cart = useCart();
  return (
    <Button
      fullWidth
      className={className}
      disabled={!cart.ready}
      onClick={() => {
        for (const { sku, qty } of items) {
          const missing = qty - cart.qtyOf(sku);
          if (missing > 0) cart.add(sku, missing);
        }
        cart.openSheet();
      }}
    >
      {label}
    </Button>
  );
}
