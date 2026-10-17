"use client";

import { useId, useState, useTransition, type ReactNode } from "react";
import { RichText } from "@/components/content/rich-text";
import { SEO_DESCRIPTION_MAX, SEO_TITLE_MAX } from "@/lib/content/schema";
import { cn } from "@/lib/cn";

/** Поля форм розділу «Контент»: підпис, лічильник символів, помилка під полем. */

export type FieldErrors = Record<string, string>;

const control =
  "w-full rounded-field bg-page px-3 text-base text-fg ring-1 ring-line ring-inset placeholder:text-fg-subtle " +
  "focus:ring-2 focus:ring-link focus:outline-none aria-invalid:ring-2 aria-invalid:ring-danger";

function Shell({
  id,
  label,
  hint,
  error,
  count,
  max,
  children,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  count?: number;
  max?: number;
  children: ReactNode;
}) {
  const over = max !== undefined && count !== undefined && count > max;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-fg-muted">
          {label}
        </label>
        {max !== undefined ? (
          <span className={cn("text-xs tabular", over ? "font-semibold text-danger" : "text-fg-subtle")}>
            {count}/{max}
          </span>
        ) : null}
      </div>
      {children}
      {error ? (
        <p id={`${id}-err`} className="text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p className="text-sm text-fg-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function Input({
  label,
  value,
  onChange,
  error,
  hint,
  max,
  placeholder,
  type = "text",
  inputMode,
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  hint?: ReactNode;
  max?: number;
  placeholder?: string;
  type?: "text" | "date" | "number";
  inputMode?: "numeric" | "decimal" | "text";
  className?: string;
}) {
  const id = useId();
  return (
    <Shell id={id} label={label} hint={hint} error={error} count={value.length} max={max}>
      <input
        id={id}
        type={type}
        value={value}
        inputMode={inputMode}
        placeholder={placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-err` : undefined}
        onChange={(e) => onChange(e.target.value)}
        className={cn(control, "h-11", className)}
      />
    </Shell>
  );
}

export function TextArea({
  label,
  value,
  onChange,
  error,
  hint,
  max,
  rows = 3,
  placeholder,
  mono,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  hint?: ReactNode;
  max?: number;
  rows?: number;
  placeholder?: string;
  mono?: boolean;
}) {
  const id = useId();
  return (
    <Shell id={id} label={label} hint={hint} error={error} count={value.length} max={max}>
      <textarea
        id={id}
        rows={rows}
        value={value}
        placeholder={placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-err` : undefined}
        onChange={(e) => onChange(e.target.value)}
        className={cn(control, "resize-y py-2.5 leading-relaxed", mono && "font-mono text-[0.9375rem]")}
      />
    </Shell>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  hint?: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 size-5 shrink-0 accent-[var(--color-primary)]"
      />
      <span>
        <span className="font-medium">{label}</span>
        {hint ? <span className="block text-sm text-fg-muted">{hint}</span> : null}
      </span>
    </label>
  );
}

/** Довідка з розмітки — під кожним полем тексту. */
export function MarkupHelp() {
  return (
    <details className="text-sm text-fg-muted">
      <summary className="cursor-pointer font-medium text-link select-none">Як оформити текст</summary>
      <div className="mt-2 grid gap-1 rounded-field bg-surface-2 p-3 font-mono text-[0.8125rem] leading-relaxed">
        <span>## Заголовок розділу</span>
        <span>### Підзаголовок</span>
        <span>- пункт списку · 1. нумерований пункт</span>
        <span>**жирний текст**</span>
        <span>[текст посилання](/katalog) · [сайт](https://…)</span>
        <span>[написати](mailto:info@…) · [подзвонити](tel:+380…)</span>
        <span className="font-sans">Порожній рядок — новий абзац. HTML не підтримується.</span>
      </div>
    </details>
  );
}

/** Довгий текст у розмітці з переглядом «як на сайті». */
export function MarkupField({
  label,
  value,
  onChange,
  error,
  locale,
  rows = 14,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  locale: "uk" | "ru";
  rows?: number;
  hint?: string;
}) {
  const [preview, setPreview] = useState(false);
  return (
    <div className="grid gap-2">
      <div className="flex justify-end">
        <div role="tablist" className="inline-flex rounded-full bg-surface-2 p-1 text-sm font-medium">
          {[
            [false, "Текст"],
            [true, "Перегляд"],
          ].map(([mode, text]) => (
            <button
              key={String(mode)}
              type="button"
              role="tab"
              aria-selected={preview === mode}
              onClick={() => setPreview(mode as boolean)}
              className={cn(
                "h-8 rounded-full px-3",
                preview === mode ? "bg-surface text-fg shadow-soft" : "text-fg-muted hover:text-fg",
              )}
            >
              {text as string}
            </button>
          ))}
        </div>
      </div>
      {preview ? (
        <div className="min-h-40 rounded-field bg-page p-4 ring-1 ring-line ring-inset sm:p-6">
          <p className="mb-3 text-xs font-medium tracking-wide text-fg-subtle uppercase">
            {label} — як на сайті
          </p>
          {value.trim() ? (
            <RichText source={value} locale={locale} />
          ) : (
            <p className="text-fg-subtle">Поки порожньо</p>
          )}
        </div>
      ) : (
        <TextArea
          label={label}
          value={value}
          onChange={onChange}
          error={error}
          rows={rows}
          mono
          hint={hint}
        />
      )}
      {preview && error ? <p className="text-sm text-danger">{error}</p> : null}
      <MarkupHelp />
    </div>
  );
}

/** Перемикач мов: обидві панелі лишаються в DOM (введене не губиться), позначка — якщо в мові є помилка. */
export function LangTabs({
  uk,
  ru,
  ukError,
  ruError,
  ruNote,
}: {
  uk: ReactNode;
  ru: ReactNode;
  ukError?: boolean;
  ruError?: boolean;
  ruNote?: string;
}) {
  const [lang, setLang] = useState<"uk" | "ru">("uk");
  const tab = (code: "uk" | "ru", text: string, hasError?: boolean) => (
    <button
      type="button"
      role="tab"
      aria-selected={lang === code}
      onClick={() => setLang(code)}
      className={cn(
        "relative h-10 rounded-full px-4 text-[0.9375rem] font-semibold",
        lang === code ? "bg-primary text-on-primary" : "bg-surface-2 text-fg-muted hover:text-fg",
      )}
    >
      {text}
      {hasError ? (
        <span aria-label="є помилки" className="absolute -top-0.5 -right-0.5 size-3 rounded-full bg-danger" />
      ) : null}
    </button>
  );
  return (
    <div className="grid gap-5">
      <div role="tablist" aria-label="Мова тексту" className="flex flex-wrap items-center gap-2">
        {tab("uk", "Українська", ukError)}
        {tab("ru", "Русский", ruError)}
        {lang === "ru" && ruNote ? <span className="text-sm text-fg-muted">{ruNote}</span> : null}
      </div>
      <div className={lang === "uk" ? "grid gap-5" : "hidden"}>{uk}</div>
      <div className={lang === "ru" ? "grid gap-5" : "hidden"}>{ru}</div>
    </div>
  );
}

/** Поля для Google + перегляд, як приблизно виглядатиме результат пошуку. */
export function SeoFields({
  title,
  description,
  onTitle,
  onDescription,
  errors,
  fallbackTitle,
  fallbackDescription,
  url,
}: {
  title: string;
  description: string;
  onTitle: (v: string) => void;
  onDescription: (v: string) => void;
  errors: { title?: string; description?: string };
  fallbackTitle: string;
  fallbackDescription: string;
  url: string;
}) {
  const shownTitle = title || fallbackTitle;
  const shownDescription = description || fallbackDescription;
  return (
    <fieldset className="grid min-w-0 gap-4 rounded-block bg-surface-2/60 p-4 sm:p-5">
      <legend className="sr-only">Для пошукових систем</legend>
      <p className="text-sm font-semibold">Для Google</p>
      <Input
        label="Заголовок у пошуку"
        value={title}
        onChange={onTitle}
        error={errors.title}
        max={SEO_TITLE_MAX}
        placeholder={fallbackTitle}
        hint="Порожньо — береться назва. Найкраще 50–60 символів"
      />
      <TextArea
        label="Опис у пошуку"
        value={description}
        onChange={onDescription}
        error={errors.description}
        max={SEO_DESCRIPTION_MAX}
        rows={3}
        placeholder={fallbackDescription}
        hint="Порожньо — початок тексту. Найкраще 120–160 символів"
      />
      <div
        aria-label="Приблизний вигляд у Google"
        className="rounded-field bg-page p-4 ring-1 ring-line ring-inset"
      >
        <p className="truncate text-sm text-fg-muted">{url}</p>
        <p className="mt-1 line-clamp-1 text-lg text-[#1a0dab] dark:text-[#8ab4f8]">{shownTitle || "—"}</p>
        <p className="mt-1 line-clamp-2 text-sm text-fg-muted">{shownDescription || "—"}</p>
      </div>
    </fieldset>
  );
}

/** Стан збереження форми: виклик дії, помилки полів, повідомлення. */
export function useSave<R extends { ok: boolean; error?: string; fields?: FieldErrors }>() {
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const run = (action: () => Promise<R>, success: string, after?: (r: R) => void) =>
    startTransition(async () => {
      setNotice(null);
      let r: R;
      try {
        r = await action();
      } catch {
        setNotice({ ok: false, text: "Немає звʼязку із сервером. Спробуйте ще раз" });
        return;
      }
      setErrors(r.fields ?? {});
      setNotice(r.ok ? { ok: true, text: success } : { ok: false, text: r.error ?? "Помилка" });
      if (r.ok) after?.(r);
    });
  return { pending, errors, notice, run, setNotice };
}

export function Notice({ notice }: { notice: { ok: boolean; text: string } | null }) {
  if (!notice) return null;
  return (
    <span role="status" className={cn("text-sm font-medium", notice.ok ? "text-success" : "text-danger")}>
      {notice.text}
    </span>
  );
}

/** Кнопка з підтвердженням другим натисканням (без системного вікна). */
export function ConfirmButton({
  label,
  confirmLabel,
  onConfirm,
  disabled,
}: {
  label: string;
  confirmLabel: string;
  onConfirm: () => void;
  disabled?: boolean;
}) {
  const [armed, setArmed] = useState(false);
  return armed ? (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setArmed(false);
          onConfirm();
        }}
        className="h-10 rounded-full bg-danger px-4 text-sm font-semibold text-white disabled:opacity-40"
      >
        {confirmLabel}
      </button>
      <button
        type="button"
        onClick={() => setArmed(false)}
        className="h-10 px-2 text-sm font-medium text-fg-muted"
      >
        Скасувати
      </button>
    </span>
  ) : (
    <button
      type="button"
      disabled={disabled}
      onClick={() => setArmed(true)}
      className="h-10 rounded-full px-3 text-sm font-medium text-danger hover:bg-danger/10 disabled:opacity-40"
    >
      {label}
    </button>
  );
}

export const primaryBtn =
  "inline-flex h-11 items-center justify-center rounded-full bg-primary px-5 font-semibold text-on-primary disabled:opacity-40";
export const secondaryBtn =
  "inline-flex h-11 items-center justify-center rounded-full bg-surface px-5 font-semibold text-link ring-1 ring-line ring-inset hover:bg-surface-2 disabled:opacity-40";
