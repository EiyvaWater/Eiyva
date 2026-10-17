"use client";

import { useState, useTransition, type FormEvent } from "react";
import { updateSettings } from "@/app/admin/(panel)/products/actions";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/fields";

type Values = { deliveryFeeUah: string; freeFromUah: string; slotCapacity: string };

export function SettingsForm({ initial }: { initial: Values }) {
  const [values, setValues] = useState(initial);
  const [state, setState] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const set = (k: keyof Values) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setValues((v) => ({ ...v, [k]: e.target.value }));

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const r = await updateSettings(values);
      setState(
        r.ok ? { ok: true, text: "Збережено — на сайті вже нові значення" } : { ok: false, text: r.error },
      );
    });
  };

  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <TextField
        label="Доставка, грн"
        hint="Якщо товарів менше, ніж на поріг безкоштовної доставки"
        inputMode="decimal"
        value={values.deliveryFeeUah}
        onChange={set("deliveryFeeUah")}
      />
      <TextField
        label="Безкоштовна доставка від, грн"
        hint="Сума товарів без застави"
        inputMode="decimal"
        value={values.freeFromUah}
        onChange={set("freeFromUah")}
      />
      <TextField
        label="Замовлень на один інтервал"
        hint="Скільки замовлень приймаємо на кожні 3 години доставки (за кількістю машин). Діє для нових дат; уже відкриті інтервали зберігають свій ліміт"
        inputMode="numeric"
        value={values.slotCapacity}
        onChange={set("slotCapacity")}
      />
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          Зберегти
        </Button>
        {state ? (
          <span className={`text-sm ${state.ok ? "text-success" : "text-danger"}`}>{state.text}</span>
        ) : null}
      </div>
    </form>
  );
}
