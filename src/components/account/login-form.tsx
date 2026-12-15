"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import { format } from "@/i18n/config";
import type { Messages } from "@/i18n/messages/uk";
import { confirmLoginCode, requestLoginCode } from "@/app/[lang]/kabinet/actions";
import { formatPhoneDigits } from "@/lib/checkout/schema";
import { Button } from "@/components/ui/button";
import { PhoneField, TextField } from "@/components/ui/fields";

type Labels = Messages["account"];

/** Вхід у два кроки: телефон → код (6 цифр). */
export function LoginForm({
  labels,
  hint,
}: {
  labels: Labels;
  /** Де шукати код (напр. чат у Telegram) */ hint?: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [testMode, setTestMode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const sendCode = () =>
    startTransition(async () => {
      setError(null);
      const result = await requestLoginCode(phone);
      if (!result.ok) return setError(labels.errors[result.error]);
      setTestMode(result.testMode);
      setStep("code");
      setCode("");
      setCooldown(60);
    });

  const onPhone = (event: FormEvent) => {
    event.preventDefault();
    sendCode();
  };

  const onCode = (event: FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      setError(null);
      const result = await confirmLoginCode(phone, code);
      if (!result.ok) return setError(labels.errors[result.error]);
      router.refresh();
    });
  };

  return (
    <div className="mx-auto max-w-md rounded-block bg-surface p-6 shadow-soft lg:p-8">
      <h2 className="text-h3">{labels.loginTitle}</h2>

      {step === "phone" ? (
        <form onSubmit={onPhone} noValidate className="mt-5 grid gap-5">
          <p className="text-fg-muted">{labels.loginText}</p>
          <PhoneField
            label={labels.phone}
            placeholder="67 123 45 67"
            value={formatPhoneDigits(phone)}
            onChange={(e) => {
              let digits = e.target.value.replace(/\D/g, "");
              if (digits.startsWith("380") && digits.length > 9) digits = digits.slice(3);
              if (digits.startsWith("0") && digits.length > 9) digits = digits.slice(1);
              setPhone(digits.slice(0, 9));
            }}
            error={error ?? undefined}
            autoFocus
          />
          <Button type="submit" size="lg" fullWidth disabled={pending || phone.length !== 9}>
            {labels.getCode}
          </Button>
        </form>
      ) : (
        <form onSubmit={onCode} noValidate className="mt-5 grid gap-5">
          <p className="text-fg-muted">
            {format(labels.codeSentTo, { phone: formatPhoneDigits(phone) })}{" "}
            <button
              type="button"
              className="font-medium text-link hover:underline"
              onClick={() => setStep("phone")}
            >
              {labels.changePhone}
            </button>
          </p>
          {hint && !testMode ? <p className="rounded-field bg-surface-2 px-4 py-3 text-sm">{hint}</p> : null}
          {testMode ? (
            <p className="rounded-field bg-warning/10 px-4 py-3 text-sm" role="note">
              {labels.testModeHint}
            </p>
          ) : null}
          <TextField
            label={labels.codeLabel}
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
            {labels.signIn}
          </Button>
          <Button
            type="button"
            variant="ghost"
            fullWidth
            disabled={pending || cooldown > 0}
            onClick={sendCode}
          >
            {cooldown > 0 ? format(labels.resendIn, { s: cooldown }) : labels.resend}
          </Button>
        </form>
      )}
    </div>
  );
}
