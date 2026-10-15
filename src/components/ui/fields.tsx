"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";

const inputBase =
  "h-[52px] w-full rounded-field bg-surface px-4 text-base text-fg ring-1 ring-inset ring-line " +
  "placeholder:text-fg-subtle transition-shadow duration-150 focus:outline-none focus:ring-2 focus:ring-link " +
  "aria-invalid:ring-2 aria-invalid:ring-danger";

type FieldShellProps = {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
};

function FieldShell({ id, label, hint, error, children }: FieldShellProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-fg-muted">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-fg-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type TextFieldProps = Omit<ComponentProps<"input">, "id"> & {
  label: string;
  hint?: string;
  error?: string;
};

/** Поле з підписом над ним. Розмір шрифту 16 px — iOS не збільшує сторінку при фокусі. */
export function TextField({ label, hint, error, className, ...props }: TextFieldProps) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(inputBase, className)}
        {...props}
      />
    </FieldShell>
  );
}

/** Телефон: фіксований префікс +380, цифрова клавіатура. Маска введення — на Етапі 5. */
export function PhoneField({ label, hint, error, className, ...props }: TextFieldProps) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <div className="relative">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-base text-fg-muted"
        >
          +380
        </span>
        <input
          id={id}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(inputBase, "pl-[4.25rem] tabular", className)}
          {...props}
        />
      </div>
    </FieldShell>
  );
}

/**
 * Вибір одного варіанта «чипсами» (дата, інтервал доставки).
 * Це звичайні radio-кнопки — працюють без JavaScript і з клавіатури.
 */
export function ChipGroup({
  name,
  legend,
  options,
  defaultValue,
}: {
  name: string;
  legend: string;
  options: Array<{ value: string; label: string; disabled?: boolean }>;
  defaultValue?: string;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-fg-muted">{legend}</legend>
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        {options.map((option) => (
          <label key={option.value} className="relative shrink-0">
            <input
              type="radio"
              name={name}
              value={option.value}
              defaultChecked={option.value === defaultValue}
              disabled={option.disabled}
              className="peer sr-only"
            />
            <span
              className={cn(
                "inline-flex h-11 cursor-pointer items-center rounded-full bg-surface px-4 text-[0.9375rem] ring-1 ring-inset ring-line",
                "transition-colors duration-150 peer-checked:bg-primary peer-checked:text-on-primary peer-checked:ring-primary",
                "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-turquoise-400",
                "peer-disabled:cursor-not-allowed peer-disabled:opacity-40",
              )}
            >
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
