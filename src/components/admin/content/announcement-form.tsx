"use client";

import { useState, type FormEvent } from "react";
import { saveAnnouncement } from "@/app/admin/(panel)/content/actions";
import type { Announcement } from "@/lib/content/schema";
import { Card } from "@/components/admin/ui";
import { cn } from "@/lib/cn";
import { Input, Notice, Toggle, primaryBtn, useSave } from "./fields";

export function AnnouncementForm({ initial }: { initial: Announcement }) {
  const [v, setV] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const { pending, errors, notice, run } = useSave();
  const dirty = JSON.stringify(v) !== JSON.stringify(saved);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    run(
      () => saveAnnouncement(v),
      v.enabled ? "Збережено — смужка вже на сайті" : "Збережено — смужку вимкнено",
      () => setSaved(v),
    );
  };

  return (
    <form onSubmit={onSubmit} className="grid max-w-3xl gap-4">
      <Card className="grid gap-5">
        <p className="text-[0.9375rem] text-fg-muted">
          Смужка над шапкою на всіх сторінках сайту: свята, зміна графіка, важлива новина. Коротко — до 160
          символів.
        </p>
        <Toggle
          label="Показувати на сайті"
          checked={v.enabled}
          onChange={(enabled) => setV((s) => ({ ...s, enabled }))}
        />
        <Input
          label="Текст українською"
          value={v.textUk}
          onChange={(textUk) => setV((s) => ({ ...s, textUk }))}
          error={errors.textUk}
          max={160}
          placeholder="31 грудня та 1 січня не доставляємо. З Новим роком!"
        />
        <Input
          label="Текст російською"
          value={v.textRu}
          onChange={(textRu) => setV((s) => ({ ...s, textRu }))}
          error={errors.textRu}
          max={160}
          placeholder="31 декабря и 1 января не доставляем. С Новым годом!"
        />
        <Input
          label="Посилання «Детальніше» (необовʼязково)"
          value={v.href}
          onChange={(href) => setV((s) => ({ ...s, href }))}
          error={errors.href}
          max={200}
          placeholder="/aktsii"
          hint="Адреса на сайті (/aktsii) або повна (https://…)"
        />
        <fieldset className="grid gap-2">
          <legend className="text-sm font-medium text-fg-muted">Колір</legend>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["info", "Звичайне"],
                ["warning", "Важливе"],
              ] as const
            ).map(([tone, text]) => (
              <label
                key={tone}
                className={cn(
                  "inline-flex h-10 cursor-pointer items-center rounded-full px-4 text-[0.9375rem] font-medium ring-1 ring-inset",
                  v.tone === tone
                    ? "bg-primary text-on-primary ring-primary"
                    : "ring-line hover:bg-surface-2",
                )}
              >
                <input
                  type="radio"
                  name="tone"
                  value={tone}
                  checked={v.tone === tone}
                  onChange={() => setV((s) => ({ ...s, tone }))}
                  className="sr-only"
                />
                {text}
              </label>
            ))}
          </div>
        </fieldset>
        <div aria-label="Перегляд" className="overflow-hidden rounded-field ring-1 ring-line">
          <p
            className={cn(
              "px-4 py-2.5 text-center text-[0.9375rem] font-medium",
              v.tone === "warning" ? "bg-warning text-deep-950" : "bg-deep-900 text-ice-0",
            )}
          >
            {v.textUk || "Текст оголошення"}
            {v.href ? <span className="underline underline-offset-4"> Детальніше</span> : null}
          </p>
          <p className="bg-page px-4 py-2 text-xs text-fg-subtle">Шапка сайту…</p>
        </div>
      </Card>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending || !dirty} className={primaryBtn}>
          Зберегти
        </button>
        <Notice notice={notice} />
      </div>
    </form>
  );
}
