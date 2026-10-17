"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { deletePromotion, savePromotion } from "@/app/admin/(panel)/content/actions";
import { Card } from "@/components/admin/ui";
import { RichText } from "@/components/content/rich-text";
import {
  ConfirmButton,
  Input,
  LangTabs,
  MarkupHelp,
  Notice,
  TextArea,
  Toggle,
  primaryBtn,
  useSave,
} from "./fields";

export type PromotionValues = {
  titleUk: string;
  titleRu: string;
  textUk: string;
  textRu: string;
  badgeUk: string;
  badgeRu: string;
  startsOn: string;
  endsOn: string;
  isActive: boolean;
  sort: string;
};

export function PromotionEditor({ id, initial }: { id: number | null; initial: PromotionValues }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const { pending, errors, notice, run } = useSave();
  const set = (k: keyof PromotionValues) => (value: string) => setV((s) => ({ ...s, [k]: value }));
  const dirty = JSON.stringify(v) !== JSON.stringify(saved);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    run(
      () => savePromotion(id, v),
      "Збережено",
      (r) => {
        setSaved(v);
        if (id === null && "id" in r && r.id) router.replace(`/admin/content/promotions/${r.id}`);
        else router.refresh();
      },
    );
  };

  const lang = (l: "Uk" | "Ru") => (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
      <div className="grid gap-5">
        <Input
          label="Назва"
          value={v[`title${l}`]}
          onChange={set(`title${l}`)}
          error={errors[`title${l}`]}
          max={120}
        />
        <Input
          label="Позначка на картці"
          hint="Коротко: «−10%», «Подарунок», «2+1». Можна залишити порожнім"
          value={v[`badge${l}`]}
          onChange={set(`badge${l}`)}
          error={errors[`badge${l}`]}
          max={30}
        />
        <TextArea
          label="Умови акції"
          value={v[`text${l}`]}
          onChange={set(`text${l}`)}
          error={errors[`text${l}`]}
          max={1000}
          rows={6}
          mono
        />
        <MarkupHelp />
      </div>
      <div aria-label="Перегляд картки" className="rounded-block bg-page p-6 ring-1 ring-line ring-inset">
        <p className="mb-3 text-xs font-medium tracking-wide text-fg-subtle uppercase">Як на сайті</p>
        {v[`badge${l}`] ? (
          <span className="inline-flex h-8 items-center rounded-full bg-accent/15 px-3 text-sm font-semibold text-accent">
            {v[`badge${l}`]}
          </span>
        ) : null}
        <p className="mt-3 text-h3">{v[`title${l}`] || "Назва акції"}</p>
        {v[`text${l}`] ? (
          <RichText
            source={v[`text${l}`]}
            locale={l === "Uk" ? "uk" : "ru"}
            tone="compact"
            className="mt-1"
          />
        ) : null}
      </div>
    </div>
  );
  const has = (l: string) => Object.keys(errors).some((k) => k.endsWith(l));

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <Card>
        <LangTabs uk={lang("Uk")} ru={lang("Ru")} ukError={has("Uk")} ruError={has("Ru")} />
      </Card>
      <Card className="grid gap-5">
        <div className="grid gap-5 sm:grid-cols-3">
          <Input
            label="Діє з"
            type="date"
            value={v.startsOn}
            onChange={set("startsOn")}
            error={errors.startsOn}
            hint="Порожньо — одразу"
          />
          <Input
            label="Діє до (включно)"
            type="date"
            value={v.endsOn}
            onChange={set("endsOn")}
            error={errors.endsOn}
            hint="Порожньо — без кінця"
          />
          <Input
            label="Порядок"
            inputMode="numeric"
            value={v.sort}
            onChange={set("sort")}
            error={errors.sort}
            hint="Менше число — вище на сторінці"
          />
        </div>
        <Toggle
          label="Показувати на сайті"
          checked={v.isActive}
          onChange={(isActive) => setV((s) => ({ ...s, isActive }))}
          hint="Акція видна на сторінці «Акції» лише в період дії"
        />
        <p className="rounded-field bg-surface-2 p-3 text-sm text-fg-muted">
          Акція — інформаційна картка. Знижку в кошику вона не дає: якщо акція змінює ціну, змініть її в
          розділі «Товари й ціни».
        </p>
      </Card>
      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-t border-line bg-page/95 px-4 py-3 backdrop-blur lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0">
        <button type="submit" disabled={pending || (!dirty && id !== null)} className={primaryBtn}>
          {id === null ? "Створити акцію" : "Зберегти"}
        </button>
        <Notice notice={notice} />
        {id !== null ? (
          <span className="ml-auto">
            <ConfirmButton
              label="Видалити"
              confirmLabel="Так, видалити акцію"
              disabled={pending}
              onConfirm={() =>
                run(
                  () => deletePromotion(id),
                  "Видалено",
                  () => router.replace("/admin/content/promotions"),
                )
              }
            />
          </span>
        ) : null}
      </div>
    </form>
  );
}
