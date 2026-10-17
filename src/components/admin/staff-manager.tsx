"use client";

import { useState, useTransition, type FormEvent } from "react";
import {
  createStaff,
  deleteStaff,
  resetStaffAccess,
  setStaffActive,
} from "@/app/admin/(panel)/staff/actions";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/fields";

type Row = {
  id: string;
  name: string;
  email: string;
  role: string;
  phone: string;
  isActive: boolean;
  totpEnabled: boolean;
  locked: boolean;
  lastLogin: string;
};

const ROLE: Record<string, string> = { ADMIN: "Адміністратор", MANAGER: "Менеджер", COURIER: "Курʼєр" };

export function StaffManager({ staff, meId }: { staff: Row[]; meId: string }) {
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState({ email: "", name: "", role: "MANAGER", phone: "" });
  const [notice, setNotice] = useState<{ ok: boolean; text: string; password?: string } | null>(null);
  /** Відкрите підтвердження: "reset:<id>" або "delete:<id>" */
  const [confirming, setConfirming] = useState<string | null>(null);

  const act = (
    fn: () => Promise<{ ok: boolean; error?: string; tempPassword?: string; unassigned?: number }>,
    success: string,
  ) =>
    startTransition(async () => {
      setConfirming(null);
      const r = await fn();
      setNotice(
        r.ok
          ? {
              ok: true,
              text: r.unassigned
                ? `${success}. Знято з доставок: ${r.unassigned} — призначте іншого курʼєра`
                : success,
              password: r.tempPassword,
            }
          : { ok: false, text: r.error ?? "Помилка" },
      );
    });

  const onCreate = (e: FormEvent) => {
    e.preventDefault();
    act(async () => {
      const r = await createStaff(form);
      if (r.ok) setForm({ email: "", name: "", role: "MANAGER", phone: "" });
      return r;
    }, `Співробітника додано: ${form.email}`);
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
      <div className="grid min-w-0 gap-3">
        {notice ? (
          <div
            role="status"
            className={`rounded-block p-4 ${notice.ok ? "bg-success/10" : "bg-danger/10 text-danger"}`}
          >
            <p className="font-medium">{notice.text}</p>
            {notice.password ? (
              <p className="mt-2 text-[0.9375rem]">
                Тимчасовий пароль (показується лише зараз — передайте особисто):{" "}
                <code className="rounded bg-surface px-2 py-1 font-mono text-base select-all">
                  {notice.password}
                </code>
                <br />
                При першому вході співробітник підключить додаток-автентифікатор.
              </p>
            ) : null}
          </div>
        ) : null}

        <ul className="grid gap-3">
          {staff.map((s) => (
            <li
              key={s.id}
              className={`rounded-block bg-surface p-4 shadow-soft ${s.isActive ? "" : "opacity-60"}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">
                    {s.name}{" "}
                    {s.id === meId ? <span className="text-sm font-normal text-fg-muted">(ви)</span> : null}
                  </p>
                  <p className="text-sm text-fg-muted">
                    {s.email}
                    {s.phone ? ` · ${s.phone}` : ""}
                  </p>
                </div>
                <span className="rounded-full bg-surface-2 px-3 py-1 text-sm font-medium">
                  {ROLE[s.role]}
                </span>
              </div>
              <p className="mt-2 text-sm text-fg-muted">
                Вхід: {s.lastLogin} · додаток: {s.totpEnabled ? "підключено" : "не підключено"}
                {s.locked ? " · тимчасово заблоковано" : ""}
                {s.isActive ? "" : " · вимкнено"}
              </p>
              {s.id !== meId ? (
                confirming === `reset:${s.id}` ? (
                  <Confirm
                    text={`Скинути пароль і додаток для ${s.name}? Поточні входи буде завершено, зʼявиться новий тимчасовий пароль.`}
                    yes="Так, скинути"
                    disabled={pending}
                    onYes={() => act(() => resetStaffAccess(s.id), `${s.name}: новий тимчасовий пароль`)}
                    onNo={() => setConfirming(null)}
                  />
                ) : confirming === `delete:${s.id}` ? (
                  <Confirm
                    danger
                    text={`Видалити ${s.name}? Увійти більше не зможе, зі списку зникне. Дії в журналі лишаться з його імʼям${
                      s.role === "COURIER" ? ", незавершені доставки буде знято з курʼєра" : ""
                    }.`}
                    yes="Так, видалити"
                    disabled={pending}
                    onYes={() => act(() => deleteStaff(s.id), `${s.name}: видалено`)}
                    onNo={() => setConfirming(null)}
                  />
                ) : (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      disabled={pending}
                      onClick={() =>
                        act(
                          () => setStaffActive(s.id, !s.isActive),
                          s.isActive ? `${s.name}: доступ вимкнено` : `${s.name}: доступ увімкнено`,
                        )
                      }
                    >
                      {s.isActive ? "Вимкнути доступ" : "Увімкнути доступ"}
                    </Button>
                    <Button variant="ghost" disabled={pending} onClick={() => setConfirming(`reset:${s.id}`)}>
                      Скинути пароль і додаток
                    </Button>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => setConfirming(`delete:${s.id}`)}
                      className="ml-auto h-10 rounded-full px-3 text-sm font-medium text-danger hover:bg-danger/10 disabled:opacity-40"
                    >
                      Видалити
                    </button>
                  </div>
                )
              ) : null}
            </li>
          ))}
        </ul>
      </div>

      <form
        onSubmit={onCreate}
        className="grid min-w-0 gap-4 self-start rounded-block bg-surface p-5 shadow-soft"
      >
        <h2 className="font-semibold">Новий співробітник</h2>
        <TextField
          label="Імʼя"
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
        />
        <TextField
          label="Email (логін)"
          type="email"
          value={form.email}
          onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
        />
        <TextField
          label="Телефон (необовʼязково)"
          inputMode="tel"
          value={form.phone}
          onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
        />
        <label className="grid gap-1.5">
          <span className="text-sm font-medium text-fg-muted">Роль</span>
          <select
            value={form.role}
            onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
            className="h-[52px] w-full min-w-0 truncate rounded-field bg-surface px-4 ring-1 ring-line ring-inset"
          >
            <option value="MANAGER">Менеджер — замовлення, клієнти, ціни</option>
            <option value="COURIER">Курʼєр — лише свої доставки</option>
            <option value="ADMIN">Адміністратор — усе, включно зі співробітниками</option>
          </select>
        </label>
        <Button type="submit" disabled={pending || !form.email || !form.name}>
          Додати
        </Button>
      </form>
    </div>
  );
}

/** Підтвердження всередині картки (системні вікна confirm() деякі браузери блокують). */
function Confirm({
  text,
  yes,
  onYes,
  onNo,
  danger,
  disabled,
}: {
  text: string;
  yes: string;
  onYes: () => void;
  onNo: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <div
      className={`mt-3 grid gap-3 rounded-card p-3 ring-1 ring-inset ${
        danger ? "bg-danger/5 ring-danger/30" : "bg-page ring-line"
      }`}
    >
      <p className="text-sm">{text}</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={onYes}
          className={`h-10 rounded-full px-4 text-sm font-semibold disabled:opacity-40 ${
            danger ? "bg-danger text-white" : "bg-primary text-on-primary"
          }`}
        >
          {yes}
        </button>
        <button
          type="button"
          onClick={onNo}
          className="h-10 rounded-full px-4 text-sm font-medium text-fg-muted hover:bg-surface-2"
        >
          Скасувати
        </button>
      </div>
    </div>
  );
}
