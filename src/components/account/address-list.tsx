"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteAddress } from "@/app/[lang]/kabinet/actions";
import { Icon } from "@/components/ui/icon";

type Labels = { addressDelete: string; addressDeleteConfirm: string; yes: string; no: string; error: string };

/** Збережені адреси клієнта з видаленням (підтвердження — на місці, без вікон браузера). */
export function AddressList({
  addresses,
  labels,
}: {
  addresses: Array<{ id: string; title: string; details: string; office: boolean }>;
  labels: Labels;
}) {
  const [confirm, setConfirm] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  return (
    <>
      <ul className="mt-4 divide-y divide-line">
        {addresses.map((a) => (
          <li key={a.id} className="flex items-start gap-3 py-3">
            <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-2 text-link">
              <Icon name={a.office ? "office" : "home"} className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-medium">{a.title}</p>
              {a.details ? <p className="text-sm text-fg-muted">{a.details}</p> : null}
            </div>
            {confirm === a.id ? (
              <span className="flex shrink-0 items-center gap-2 text-sm">
                <span className="text-fg-muted">{labels.addressDeleteConfirm}</span>
                <button
                  type="button"
                  disabled={pending}
                  className="font-semibold text-danger hover:underline"
                  onClick={() =>
                    startTransition(async () => {
                      const r = await deleteAddress(a.id);
                      setError(!r.ok);
                      setConfirm(null);
                      if (r.ok) router.refresh();
                    })
                  }
                >
                  {labels.yes}
                </button>
                <button
                  type="button"
                  className="font-medium text-link hover:underline"
                  onClick={() => setConfirm(null)}
                >
                  {labels.no}
                </button>
              </span>
            ) : (
              <button
                type="button"
                aria-label={`${labels.addressDelete}: ${a.title}`}
                title={labels.addressDelete}
                onClick={() => setConfirm(a.id)}
                className="flex size-11 shrink-0 items-center justify-center rounded-full text-fg-muted hover:bg-fg/5 hover:text-danger"
              >
                <Icon name="trash" className="size-5" />
              </button>
            )}
          </li>
        ))}
      </ul>
      {error ? <p className="mt-2 text-sm text-danger">{labels.error}</p> : null}
    </>
  );
}
