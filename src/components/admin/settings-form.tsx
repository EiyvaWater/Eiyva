"use client";

import { useState, useTransition, type FormEvent } from "react";
import { updateSettings } from "@/app/admin/(panel)/products/actions";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/fields";

type Values = {
  deliveryFeeUah: string;
  freeFromUah: string;
  slotCapacity: string;
  sameDayEnabled: boolean;
  sameDayCutoff: string;
};

export function SettingsForm({ initial }: { initial: Values }) {
  const [values, setValues] = useState(initial);
  const [state, setState] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const set = (k: Exclude<keyof Values, "sameDayEnabled">) => (e: React.ChangeEvent<HTMLInputElement>) =>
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
      <fieldset className="grid min-w-0 gap-4 rounded-card p-4 ring-1 ring-line ring-inset">
        <legend className="px-1 font-semibold">Доставка в день замовлення</legend>
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            className="mt-0.5 size-5 shrink-0 accent-[var(--color-primary)]"
            checked={values.sameDayEnabled}
            onChange={(e) => setValues((v) => ({ ...v, sameDayEnabled: e.target.checked }))}
          />
          <span>
            Приймати замовлення на сьогодні
            <span className="block text-sm text-fg-muted">
              Клієнт побачить «Сьогодні» серед дат, якщо замовляє до вказаного часу. На сьогодні доступні лише
              інтервали, до кінця яких лишилося щонайменше 2 години
            </span>
          </span>
        </label>
        <TextField
          label="Замовити на сьогодні можна до"
          hint="Київський час. Після нього найближча дата — завтра. Цей час також показується в текстах на сайті"
          type="time"
          step={60}
          value={values.sameDayCutoff}
          onChange={set("sameDayCutoff")}
          disabled={!values.sameDayEnabled}
        />
      </fieldset>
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
