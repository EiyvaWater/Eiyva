"use client";

import { useState, type FormEvent } from "react";
import { saveSitePage } from "@/app/admin/(panel)/content/actions";
import { plainText } from "@/lib/content/markup";
import { Card } from "@/components/admin/ui";
import { Input, LangTabs, MarkupField, Notice, SeoFields, primaryBtn, useSave } from "./fields";

export type SitePageValues = {
  titleUk: string;
  titleRu: string;
  bodyUk: string;
  bodyRu: string;
  seoTitleUk: string;
  seoTitleRu: string;
  seoDescriptionUk: string;
  seoDescriptionRu: string;
};

export function SitePageEditor({
  pageKey,
  initial,
  siteUrl,
  path,
}: {
  pageKey: string;
  initial: SitePageValues;
  siteUrl: string;
  path: string;
}) {
  const [v, setV] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const { pending, errors, notice, run } = useSave();
  const set = (k: keyof SitePageValues) => (value: string) => setV((s) => ({ ...s, [k]: value }));
  const dirty = JSON.stringify(v) !== JSON.stringify(saved);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    run(
      () => saveSitePage(pageKey, v),
      "Збережено — на сайті вже новий текст",
      () => setSaved(v),
    );
  };

  const lang = (l: "Uk" | "Ru") => {
    const locale = l === "Uk" ? "uk" : "ru";
    const prefix = l === "Ru" ? "/ru" : "";
    return (
      <>
        <Input
          label="Заголовок"
          value={v[`title${l}`]}
          onChange={set(`title${l}`)}
          error={errors[`title${l}`]}
          max={160}
        />
        <MarkupField
          label="Текст сторінки"
          value={v[`body${l}`]}
          onChange={set(`body${l}`)}
          error={errors[`body${l}`]}
          locale={locale}
          rows={18}
        />
        <SeoFields
          title={v[`seoTitle${l}`]}
          description={v[`seoDescription${l}`]}
          onTitle={set(`seoTitle${l}`)}
          onDescription={set(`seoDescription${l}`)}
          errors={{ title: errors[`seoTitle${l}`], description: errors[`seoDescription${l}`] }}
          fallbackTitle={v[`title${l}`] ? `${v[`title${l}`]} — Eiyva` : ""}
          fallbackDescription={plainText(v[`body${l}`], 160)}
          url={`${siteUrl.replace(/^https?:\/\//, "")}${prefix}${path}`}
        />
      </>
    );
  };
  const has = (l: string) => Object.keys(errors).some((k) => k.endsWith(l));

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <Card>
        <LangTabs uk={lang("Uk")} ru={lang("Ru")} ukError={has("Uk")} ruError={has("Ru")} />
      </Card>
      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-t border-line bg-page/95 px-4 py-3 backdrop-blur lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0">
        <button type="submit" disabled={pending || !dirty} className={primaryBtn}>
          {pending ? "Зберігаю…" : "Зберегти"}
        </button>
        {dirty && !pending ? <span className="text-sm text-fg-muted">Є незбережені зміни</span> : null}
        <Notice notice={notice} />
      </div>
    </form>
  );
}
