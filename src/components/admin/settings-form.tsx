"use client";

import { useState, useTransition, type FormEvent } from "react";
import { updateSettings } from "@/app/admin/(panel)/products/actions";
import type { PromoSwitches } from "@/lib/pricing";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/fields";

type Values = {
  deliveryFeeUah: string;
  freeFromBottles: string;
  slotCapacity: string;
  sameDayEnabled: boolean;
  sameDayCutoff: string;
  promos: PromoSwitches;
};

const PROMOS: Array<{ key: keyof PromoSwitches; title: string; hint: string }> = [
  {
    key: "starter",
    title: "Стартовий набір — 399 грн",
    hint: "2 бутлі 19 л і помпа Clover M4; лише перше замовлення на телефон і адресу",
  },
  { key: "pack", title: "5 + 1", hint: "Кожен шостий бутель 19 л в одному замовленні — безкоштовно" },
];

export function SettingsForm({ initial }: { initial: Values }) {
  const [values, setValues] = useState(initial);
  const [state, setState] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const set =
    (k: Exclude<keyof Values, "sameDayEnabled" | "promos">) => (e: React.ChangeEvent<HTMLInputElement>) =>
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
        hint="Якщо в замовленні менше бутлів води, ніж на безкоштовну доставку"
        inputMode="decimal"
        value={values.deliveryFeeUah}
        onChange={set("deliveryFeeUah")}
      />
      <TextField
        label="Безкоштовна доставка від, бутлів"
        hint="Кількість бутлів води 19 л у замовленні; помпи, кулери й аксесуари не враховуються"
        inputMode="numeric"
        value={values.freeFromBottles}
        onChange={set("freeFromBottles")}
      />
      <TextField
        label="Замовлень на один інтервал"
        hint="Скільки замовлень приймаємо на кожен інтервал доставки (за кількістю машин). Діє для нових дат; уже відкриті інтервали зберігають свій ліміт"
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
      <fieldset className="grid min-w-0 gap-4 rounded-card p-4 ring-1 ring-line ring-inset">
        <legend className="px-1 font-semibold">Акції</legend>
        {PROMOS.map(({ key, title, hint }) => (
          <label key={key} className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              className="mt-0.5 size-5 shrink-0 accent-[var(--color-primary)]"
              checked={values.promos[key]}
              onChange={(e) => setValues((v) => ({ ...v, promos: { ...v.promos, [key]: e.target.checked } }))}
            />
            <span>
              {title}
              <span className="block text-sm text-fg-muted">{hint}</span>
            </span>
          </label>
        ))}
        <p className="text-sm text-fg-muted">
          В одному замовленні діє одна акція — найвигідніша для клієнта. Вимкнена акція зникає і з сайту, і з
          розрахунку.
        </p>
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
