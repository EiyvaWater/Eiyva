"use client";

import { useState, useTransition, type FormEvent } from "react";
import { createStaff, resetStaffAccess, setStaffActive } from "@/app/admin/(panel)/staff/actions";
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

  const act = (fn: () => Promise<{ ok: boolean; error?: string; tempPassword?: string }>, success: string) =>
    startTransition(async () => {
      const r = await fn();
      setNotice(
        r.ok
          ? { ok: true, text: success, password: r.tempPassword }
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
                <div className="mt-3 flex flex-wrap gap-2">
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
                  <Button
                    variant="ghost"
                    disabled={pending}
                    onClick={() => {
                      if (confirm(`Скинути пароль і додаток для ${s.name}? Поточні входи буде завершено.`)) {
                        act(() => resetStaffAccess(s.id), `${s.name}: новий тимчасовий пароль`);
                      }
                    }}
                  >
                    Скинути пароль і додаток
                  </Button>
                </div>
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
