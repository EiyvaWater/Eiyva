"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { updateProfileName } from "@/app/[lang]/kabinet/actions";
import type { Messages } from "@/i18n/messages/uk";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/fields";

type Labels = Pick<
  Messages["account"],
  "name" | "edit" | "save" | "cancel" | "saved" | "nameHint" | "profileErrors"
>;

/** Імʼя в кабінеті: показ і редагування на місці. */
export function ProfileName({ name, labels }: { name: string; labels: Labels }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      setError(null);
      const result = await updateProfileName(value);
      if (!result.ok) return setError(labels.profileErrors[result.error]);
      setEditing(false);
      setSaved(true);
      router.refresh();
    });
  };

  if (!editing)
    return (
      <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <button
          type="button"
          onClick={() => {
            setEditing(true);
            setSaved(false);
          }}
          className="font-medium text-link hover:underline"
        >
          {labels.edit} {labels.name.toLowerCase()}
        </button>
        {saved ? <span className="text-success">{labels.saved}</span> : null}
      </p>
    );

  return (
    <form onSubmit={onSubmit} noValidate className="mt-4 grid gap-3">
      <TextField
        label={labels.name}
        hint={labels.nameHint}
        value={value}
        maxLength={60}
        autoComplete="name"
        autoFocus
        onChange={(e) => setValue(e.target.value)}
        error={error ?? undefined}
      />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {labels.save}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={pending}
          onClick={() => {
            setEditing(false);
            setValue(name);
            setError(null);
          }}
        >
          {labels.cancel}
        </Button>
      </div>
    </form>
  );
}
