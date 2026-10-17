"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { deleteArticle, saveArticle } from "@/app/admin/(panel)/content/actions";
import { plainText } from "@/lib/content/markup";
import { slugify } from "@/lib/content/schema";
import { Card } from "@/components/admin/ui";
import {
  ConfirmButton,
  Input,
  LangTabs,
  MarkupField,
  Notice,
  SeoFields,
  TextArea,
  primaryBtn,
  secondaryBtn,
  useSave,
} from "./fields";

export type ArticleValues = {
  slug: string;
  titleUk: string;
  titleRu: string;
  excerptUk: string;
  excerptRu: string;
  bodyUk: string;
  bodyRu: string;
  seoTitleUk: string;
  seoTitleRu: string;
  seoDescriptionUk: string;
  seoDescriptionRu: string;
};

export function ArticleEditor({
  id,
  initial,
  published,
  siteUrl,
}: {
  id: number | null;
  initial: ArticleValues;
  published: boolean;
  siteUrl: string;
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [saved, setSaved] = useState({ values: initial, published });
  // адреса підставляється з назви, доки її не змінили вручну (лише для нової статті)
  const [slugTouched, setSlugTouched] = useState(id !== null);
  const { pending, errors, notice, run } = useSave();
  const dirty = JSON.stringify(v) !== JSON.stringify(saved.values);

  const set = (k: keyof ArticleValues) => (value: string) =>
    setV((s) => {
      const next = { ...s, [k]: value };
      if (k === "titleUk" && !slugTouched) next.slug = slugify(value);
      return next;
    });

  const save = (publish: boolean) =>
    run(
      () => saveArticle(id, { ...v, published: publish }),
      publish
        ? saved.published
          ? "Збережено — на сайті вже нова версія"
          : "Опубліковано"
        : saved.published
          ? "Знято з публікації"
          : "Чернетку збережено",
      (r) => {
        setSaved({ values: v, published: publish });
        if (id === null && "id" in r && r.id) router.replace(`/admin/content/articles/${r.id}`);
        else router.refresh();
      },
    );

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    save(saved.published);
  };

  const path = `/blog/${v.slug || "…"}`;
  const lang = (l: "Uk" | "Ru") => (
    <>
      <Input
        label="Назва"
        value={v[`title${l}`]}
        onChange={set(`title${l}`)}
        error={errors[`title${l}`]}
        max={160}
      />
      <TextArea
        label="Анонс"
        hint="1–2 речення для списку статей і для Google"
        value={v[`excerpt${l}`]}
        onChange={set(`excerpt${l}`)}
        error={errors[`excerpt${l}`]}
        max={300}
        rows={2}
      />
      <MarkupField
        label="Текст статті"
        value={v[`body${l}`]}
        onChange={set(`body${l}`)}
        error={errors[`body${l}`]}
        locale={l === "Uk" ? "uk" : "ru"}
        rows={20}
      />
      <SeoFields
        title={v[`seoTitle${l}`]}
        description={v[`seoDescription${l}`]}
        onTitle={set(`seoTitle${l}`)}
        onDescription={set(`seoDescription${l}`)}
        errors={{ title: errors[`seoTitle${l}`], description: errors[`seoDescription${l}`] }}
        fallbackTitle={v[`title${l}`] ? `${v[`title${l}`]} — Eiyva` : ""}
        fallbackDescription={v[`excerpt${l}`] || plainText(v[`body${l}`], 160)}
        url={`${siteUrl.replace(/^https?:\/\//, "")}${l === "Ru" ? "/ru" : ""}${path}`}
      />
    </>
  );
  const has = (l: string) => Object.keys(errors).some((k) => k.endsWith(l));

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <Card className="grid gap-5">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={
              saved.published
                ? "rounded-full bg-success/15 px-3 py-1 text-sm font-medium text-success"
                : "rounded-full bg-fg/10 px-3 py-1 text-sm font-medium text-fg-muted"
            }
          >
            {saved.published ? "Опублікована" : "Чернетка — на сайті не видно"}
          </span>
          {saved.published && id !== null ? (
            <a
              href={`/blog/${saved.values.slug}`}
              target="_blank"
              rel="noopener"
              className="text-sm font-medium text-link hover:underline"
            >
              Відкрити на сайті ↗
            </a>
          ) : null}
        </div>
        <Input
          label="Адреса статті"
          value={v.slug}
          onChange={(value) => {
            setSlugTouched(true);
            setV((s) => ({ ...s, slug: value }));
          }}
          error={errors.slug}
          max={120}
          hint={
            saved.published
              ? `${path} — зміна адреси опублікованої статті зламає старі посилання на неї`
              : `${path} — латиниця, цифри й дефіси; підставляється з назви`
          }
        />
      </Card>
      <Card>
        <LangTabs
          uk={lang("Uk")}
          ru={lang("Ru")}
          ukError={has("Uk")}
          ruError={has("Ru")}
          ruNote="Порожній текст — на російській версії покажемо український"
        />
      </Card>
      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-t border-line bg-page/95 px-4 py-3 backdrop-blur lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0">
        {saved.published ? (
          <>
            <button type="submit" disabled={pending || !dirty} className={primaryBtn}>
              Зберегти
            </button>
            <button type="button" disabled={pending} onClick={() => save(false)} className={secondaryBtn}>
              Зняти з публікації
            </button>
          </>
        ) : (
          <>
            <button type="button" disabled={pending} onClick={() => save(true)} className={primaryBtn}>
              Опублікувати
            </button>
            <button type="submit" disabled={pending || (!dirty && id !== null)} className={secondaryBtn}>
              Зберегти чернетку
            </button>
          </>
        )}
        <Notice notice={notice} />
        {id !== null ? (
          <span className="ml-auto">
            <ConfirmButton
              label="Видалити"
              confirmLabel="Так, видалити статтю"
              disabled={pending}
              onConfirm={() =>
                run(
                  () => deleteArticle(id),
                  "Видалено",
                  () => router.replace("/admin/content/articles"),
                )
              }
            />
          </span>
        ) : null}
      </div>
    </form>
  );
}
