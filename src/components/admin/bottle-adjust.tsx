"use client";

import { useState, useTransition } from "react";
import { adjustBottles } from "@/app/admin/(panel)/customers/actions";

export function BottleAdjust({ customerId }: { customerId: string }) {
  const [delta, setDelta] = useState("");
  const [note, setNote] = useState("");
  const [state, setState] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <details className="mt-4 text-sm">
      <summary className="cursor-pointer font-medium text-link">Виправити баланс вручну</summary>
      <div className="mt-3 grid gap-2">
        <input
          inputMode="numeric"
          placeholder="+2 або −1"
          value={delta}
          onChange={(e) => setDelta(e.target.value)}
          className="h-10 rounded-field bg-page px-3 ring-1 ring-line ring-inset"
          aria-label="Зміна кількості бутлів"
        />
        <input
          placeholder="Причина (обовʼязково)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={200}
          className="h-10 rounded-field bg-page px-3 ring-1 ring-line ring-inset"
          aria-label="Причина"
        />
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const r = await adjustBottles(customerId, Number(delta.replace("−", "-")), note);
              setState(r.ok ? { ok: true, text: "Збережено" } : { ok: false, text: r.error });
              if (r.ok) {
                setDelta("");
                setNote("");
              }
            })
          }
          className="h-10 rounded-full bg-primary font-semibold text-on-primary disabled:opacity-40"
        >
          Записати
        </button>
        {state ? <span className={state.ok ? "text-success" : "text-danger"}>{state.text}</span> : null}
      </div>
    </details>
  );
}
