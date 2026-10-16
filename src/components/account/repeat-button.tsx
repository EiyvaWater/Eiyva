"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { getRepeatLines } from "@/app/[lang]/kabinet/actions";
import { useCart } from "@/components/cart/cart-provider";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

/** «Повторити»: кладе склад старого замовлення в кошик і веде до оформлення. Ціни — нинішні. */
export function RepeatButton({
  orderId,
  checkoutHref,
  labels,
}: {
  orderId: string;
  checkoutHref: string;
  labels: { repeat: string; repeating: string };
}) {
  const cart = useCart();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      variant="secondary"
      disabled={pending || !cart.ready}
      onClick={() =>
        startTransition(async () => {
          const result = await getRepeatLines(orderId);
          if (!result.ok || result.lines.length === 0) return;
          cart.clear();
          for (const line of result.lines) cart.add(line.sku, line.qty);
          cart.setReturnBottles(result.returnBottles);
          router.push(checkoutHref);
        })
      }
    >
      <Icon name="repeat" className="size-5" />
      {pending ? labels.repeating : labels.repeat}
    </Button>
  );
}
