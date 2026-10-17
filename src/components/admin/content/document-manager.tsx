"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { deleteDocument, updateDocument } from "@/app/admin/(panel)/content/actions";
import { Card } from "@/components/admin/ui";
import { DOCUMENT_MAX_BYTES } from "@/lib/content/schema";
import { ConfirmButton, Input, Notice, Toggle, primaryBtn, useSave, type FieldErrors } from "./fields";

export type DocRow = {
  id: string;
  titleUk: string;
  titleRu: string;
  fileName: string;
  mimeType: string;
  size: number;
  isPublished: boolean;
  sort: number;
  createdAt: string;
};

const sizeLabel = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} МБ` : `${Math.ceil(bytes / 1024)} КБ`;

export function DocumentManager({ docs }: { docs: DocRow[] }) {
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px] xl:items-start">
      <div className="grid min-w-0 gap-3">
        {docs.length ? (
          docs.map((d) => <DocItem key={d.id} doc={d} />)
        ) : (
          <Card>
            <p className="text-fg-muted">
              Документів ще немає. Додайте протоколи досліджень і сертифікати — вони зʼявляться на сторінці
              «Про нас» (на неї веде посилання з головної).
            </p>
          </Card>
        )}
      </div>
      <UploadForm />
    </div>
  );
}

function UploadForm() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [titles, setTitles] = useState({ titleUk: "", titleRu: "" });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) return setNotice({ ok: false, text: "Оберіть файл" });
    if (file.size > DOCUMENT_MAX_BYTES) return setNotice({ ok: false, text: "Файл більший за 8 МБ" });
    const body = new FormData();
    body.set("file", file);
    body.set("titleUk", titles.titleUk);
    body.set("titleRu", titles.titleRu);
    startTransition(async () => {
      setNotice(null);
      try {
        const res = await fetch("/admin/content/documents/upload", { method: "POST", body });
        const r = (await res.json()) as { ok: boolean; error?: string; fields?: FieldErrors };
        setErrors(r.fields ?? {});
        if (!r.ok) return setNotice({ ok: false, text: r.error ?? "Помилка" });
        setTitles({ titleUk: "", titleRu: "" });
        if (fileRef.current) fileRef.current.value = "";
        setNotice({ ok: true, text: "Документ додано — він уже на сайті" });
        router.refresh();
      } catch {
        setNotice({ ok: false, text: "Не вдалося завантажити. Перевірте інтернет і спробуйте ще раз" });
      }
    });
  };

  return (
    <Card className="xl:sticky xl:top-6">
      <h2 className="text-h3">Додати документ</h2>
      <form onSubmit={onSubmit} className="mt-4 grid gap-4">
        <div className="grid gap-1.5">
          <label htmlFor="doc-file" className="text-sm font-medium text-fg-muted">
            Файл
          </label>
          <input
            id="doc-file"
            ref={fileRef}
            type="file"
            accept="application/pdf,image/png,image/jpeg,image/webp"
            className="text-[0.9375rem] file:mr-3 file:h-10 file:rounded-full file:border-0 file:bg-surface-2 file:px-4 file:font-semibold file:text-link"
          />
          <p className="text-sm text-fg-muted">PDF, PNG, JPEG або WebP, до 8 МБ</p>
        </div>
        <Input
          label="Назва українською"
          placeholder="Протокол лабораторних досліджень, 2026"
          value={titles.titleUk}
          onChange={(titleUk) => setTitles((t) => ({ ...t, titleUk }))}
          error={errors.titleUk}
          max={160}
        />
        <Input
          label="Назва російською"
          placeholder="Протокол лабораторных исследований, 2026"
          value={titles.titleRu}
          onChange={(titleRu) => setTitles((t) => ({ ...t, titleRu }))}
          error={errors.titleRu}
          max={160}
        />
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={pending} className={primaryBtn}>
            {pending ? "Завантажую…" : "Завантажити"}
          </button>
          <Notice notice={notice} />
        </div>
      </form>
    </Card>
  );
}

function DocItem({ doc }: { doc: DocRow }) {
  const router = useRouter();
  const initial = {
    titleUk: doc.titleUk,
    titleRu: doc.titleRu,
    isPublished: doc.isPublished,
    sort: String(doc.sort),
  };
  const [v, setV] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const { pending, errors, notice, run } = useSave();
  const dirty = JSON.stringify(v) !== JSON.stringify(saved);

  return (
    <Card className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <a
          href={`/admin/content/documents/file/${doc.id}`}
          target="_blank"
          rel="noopener"
          className="font-medium text-link hover:underline"
        >
          {doc.fileName} ↗
        </a>
        <span className="text-sm text-fg-muted">
          {doc.mimeType === "application/pdf" ? "PDF" : "Зображення"} · {sizeLabel(doc.size)} ·{" "}
          {doc.createdAt}
        </span>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Input
          label="Назва українською"
          value={v.titleUk}
          onChange={(titleUk) => setV((s) => ({ ...s, titleUk }))}
          error={errors.titleUk}
          max={160}
        />
        <Input
          label="Назва російською"
          value={v.titleRu}
          onChange={(titleRu) => setV((s) => ({ ...s, titleRu }))}
          error={errors.titleRu}
          max={160}
        />
      </div>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
        <div className="w-32">
          <Input
            label="Порядок"
            inputMode="numeric"
            value={v.sort}
            onChange={(sort) => setV((s) => ({ ...s, sort }))}
            error={errors.sort}
          />
        </div>
        <div className="pb-2.5">
          <Toggle
            label="Показувати на сайті"
            checked={v.isPublished}
            onChange={(isPublished) => setV((s) => ({ ...s, isPublished }))}
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={pending || !dirty}
          onClick={() =>
            run(
              () => updateDocument(doc.id, v),
              "Збережено",
              () => setSaved(v),
            )
          }
          className={primaryBtn}
        >
          Зберегти
        </button>
        <Notice notice={notice} />
        <span className="ml-auto">
          <ConfirmButton
            label="Видалити"
            confirmLabel="Так, видалити файл"
            disabled={pending}
            onConfirm={() =>
              run(
                () => deleteDocument(doc.id),
                "Видалено",
                () => router.refresh(),
              )
            }
          />
        </span>
      </div>
    </Card>
  );
}
