"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { loginCode, loginPassword, startTotpSetup } from "@/app/admin/login/actions";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/fields";
import { Icon } from "@/components/ui/icon";

const ERRORS: Record<string, string> = {
  invalid: "Невірний email або пароль",
  locked: "Забагато невдалих спроб. Вхід заблоковано на 15 хвилин",
  tooMany: "Забагато спроб з цієї мережі. Спробуйте пізніше",
  code: "Невірний код. Перевірте час на телефоні та спробуйте наступний код",
  expired: "Сесія входу застаріла. Почніть спочатку",
  server: "Помилка сервера. Спробуйте ще раз",
};

/** Вхід співробітника: пароль → (перший раз) QR-код для додатку → 6-значний код. */
export function AdminLoginForm() {
  const router = useRouter();
  const [step, setStep] = useState<"password" | "setup" | "code">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [setup, setSetup] = useState<{ qrSvg: string; secret: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const onPassword = (e: FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      setError(null);
      const result = await loginPassword(email, password);
      if (!result.ok) return setError(ERRORS[result.error]);
      setPassword("");
      if (result.next === "setup") {
        const s = await startTotpSetup();
        if (!s.ok) return setError(ERRORS.expired);
        setSetup({ qrSvg: s.qrSvg, secret: s.secret });
        setStep("setup");
      } else setStep("code");
    });
  };

  const onCode = (e: FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      setError(null);
      const result = await loginCode(code);
      if (!result.ok) {
        setCode("");
        if (result.error === "expired") setStep("password");
        return setError(ERRORS[result.error]);
      }
      router.replace(result.home);
      router.refresh();
    });
  };

  const codeForm = (
    <form onSubmit={onCode} noValidate className="grid gap-5">
      <TextField
        label="Код із додатку"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
        error={error ?? undefined}
        className="text-center text-2xl tracking-[0.5em] tabular"
        autoFocus
      />
      <Button type="submit" size="lg" fullWidth disabled={pending || code.length !== 6}>
        Увійти
      </Button>
    </form>
  );

  return (
    <div className="w-full max-w-sm rounded-block bg-surface p-6 shadow-soft sm:p-8">
      <p className="flex items-center gap-2 text-sm font-semibold tracking-wide text-fg-muted uppercase">
        <Icon name="shield" className="size-5 text-link" />
        Eiyva · Адмінка
      </p>

      {step === "password" ? (
        <form onSubmit={onPassword} noValidate className="mt-6 grid gap-5">
          <h1 className="text-h3">Вхід для співробітників</h1>
          <TextField
            label="Email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoFocus
          />
          <TextField
            label="Пароль"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={error ?? undefined}
          />
          <Button type="submit" size="lg" fullWidth disabled={pending || !email || !password}>
            Далі
          </Button>
        </form>
      ) : null}

      {step === "setup" && setup ? (
        <div className="mt-6 grid gap-5">
          <h1 className="text-h3">Підключіть додаток</h1>
          <p className="text-[0.9375rem] text-fg-muted">
            Перший вхід: відскануйте QR-код у Google Authenticator, 1Password чи Authy й введіть 6-значний
            код. Далі код знадобиться при кожному вході.
          </p>
          <div
            className="mx-auto w-[220px] overflow-hidden rounded-card bg-white p-2"
            // SVG згенеровано на нашому сервері бібліотекою qrcode — без даних користувача
            dangerouslySetInnerHTML={{ __html: setup.qrSvg }}
          />
          <details className="text-sm text-fg-muted">
            <summary className="cursor-pointer">Не сканується? Ввести ключ вручну</summary>
            <code className="mt-2 block rounded-field bg-page p-3 font-mono text-xs break-all">
              {setup.secret}
            </code>
          </details>
          {codeForm}
        </div>
      ) : null}

      {step === "code" ? (
        <div className="mt-6 grid gap-5">
          <h1 className="text-h3">Код підтвердження</h1>
          <p className="text-[0.9375rem] text-fg-muted">
            Відкрийте додаток-автентифікатор і введіть код для «Eiyva Admin».
          </p>
          {codeForm}
        </div>
      ) : null}
    </div>
  );
}
