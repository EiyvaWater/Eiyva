"use client";

import { useState } from "react";
import { saveSeoMeta } from "@/app/admin/(panel)/content/actions";
import { Card } from "@/components/admin/ui";
import { LangTabs, Notice, SeoFields, primaryBtn, secondaryBtn, useSave } from "./fields";

type Values = { titleUk: string; titleRu: string; descriptionUk: string; descriptionRu: string };

/** SEO однієї сторінки з текстами в коді: порожні поля — тексти за замовчуванням. */
export function SeoEditor({
  path,
  label,
  initial,
  defaults,
  siteHost,
}: {
  path: string;
  label: string;
  initial: Values;
  defaults: Values;
  siteHost: string;
}) {
  const [v, setV] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const { pending, errors, notice, run } = useSave();
  const dirty = JSON.stringify(v) !== JSON.stringify(saved);
  const custom = Object.values(saved).some(Boolean);
  const set = (k: keyof Values) => (value: string) => setV((s) => ({ ...s, [k]: value }));

  const lang = (l: "Uk" | "Ru") => (
    <SeoFields
      title={v[`title${l}`]}
      description={v[`description${l}`]}
      onTitle={set(`title${l}`)}
      onDescription={set(`description${l}`)}
      errors={{ title: errors[`title${l}`], description: errors[`description${l}`] }}
      fallbackTitle={defaults[`title${l}`]}
      fallbackDescription={defaults[`description${l}`]}
      url={`${siteHost}${l === "Ru" ? (path === "/" ? "/ru" : `/ru${path}`) : path}`}
    />
  );
  const save = (values: Values) =>
    run(
      () => saveSeoMeta(path, values),
      "Збережено",
      () => {
        setV(values);
        setSaved(values);
      },
    );

  return (
    <Card className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">
          {label} <span className="font-normal text-fg-muted">{path}</span>
        </h2>
        <span className={custom ? "text-sm font-medium text-link" : "text-sm text-fg-muted"}>
          {custom ? "Свої тексти" : "Тексти за замовчуванням"}
        </span>
      </div>
      <LangTabs
        uk={lang("Uk")}
        ru={lang("Ru")}
        ukError={!!(errors.titleUk || errors.descriptionUk)}
        ruError={!!(errors.titleRu || errors.descriptionRu)}
      />
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled={pending || !dirty} onClick={() => save(v)} className={primaryBtn}>
          Зберегти
        </button>
        {custom ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => save({ titleUk: "", titleRu: "", descriptionUk: "", descriptionRu: "" })}
            className={secondaryBtn}
          >
            Повернути за замовчуванням
          </button>
        ) : null}
        <Notice notice={notice} />
      </div>
    </Card>
  );
}
