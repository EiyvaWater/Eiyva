"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { payOrder } from "@/app/[lang]/zamovlennia/[token]/actions";
import { Button } from "@/components/ui/button";
import { submitToLiqpay } from "./submit-liqpay";

/** Кнопка «Оплатити»: нова спроба оплати → перехід на LiqPay. */
export function PayButton({
  token,
  locale,
  label,
  errors,
}: {
  token: string;
  locale: string;
  label: string;
  errors: { unavailable: string; error: string };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

  return (
    <div>
      <Button
        type="button"
        size="lg"
        fullWidth
        disabled={pending || leaving}
        aria-busy={pending || leaving}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            try {
              const r = await payOrder(token, locale);
              if (r.ok) {
                setLeaving(true);
                return submitToLiqpay(r.form);
              }
              if (r.reason === "paid") return router.refresh();
              setError(r.reason === "unavailable" ? errors.unavailable : errors.error);
            } catch {
              setError(errors.error);
            }
          })
        }
      >
        {label}
      </Button>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Після повернення з LiqPay оплата може підтвердитися не миттєво (3-D Secure, обробка банком):
 * кілька разів оновлюємо сторінку — сервер щоразу уточнює статус у LiqPay.
 */
export function PaymentPoller({ tries = 6, everyMs = 5000 }: { tries?: number; everyMs?: number }) {
  const router = useRouter();
  const [left, setLeft] = useState(tries);
  useEffect(() => {
    if (left <= 0) return;
    const id = setTimeout(() => {
      setLeft((n) => n - 1);
      router.refresh();
    }, everyMs);
    return () => clearTimeout(id);
  }, [left, everyMs, router]);
  return null;
}
