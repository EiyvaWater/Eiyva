"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import { format } from "@/i18n/config";
import type { Messages } from "@/i18n/messages/uk";
import { useRouter } from "next/navigation";
import { placeOrder } from "@/app/[lang]/oformlennia/actions";
import { checkoutSchema, fieldErrors, formatPhoneDigits, type CheckoutErrorKey } from "@/lib/checkout/schema";
import {
  addDays,
  deliveryDates,
  kyivDate,
  slotLabel,
  slotsFor,
  type SameDayRule,
} from "@/lib/checkout/slots";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Button, buttonClass } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { PhoneField, TextField } from "@/components/ui/fields";
import { submitToLiqpay } from "@/components/payments/submit-liqpay";
import type { CheckoutForm as LiqpayForm } from "@/lib/payments/liqpay";
import type { PromoNote } from "@/lib/orders";
import { useCart } from "./cart-provider";

/** Підписи підсумку беремо з блоку «Кошик», щоб не дублювати переклади. */
type Labels = Messages["checkout"] & {
  sum: Pick<Messages["cart"], "deposit" | "delivery" | "free" | "total" | "discount" | "promoNames">;
};
type Hrefs = { home: string; catalog: string; terms: string; privacy: string; order: string };

const intlLocale: Record<Locale, string> = { uk: "uk-UA", ru: "ru-RU" };

/** "2026-10-15" → "чт, 15 жовт." (дата без часового поясу — рахуємо як UTC). */
function dateLabel(date: string, locale: Locale) {
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat(intlLocale[locale], {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** Дані клієнта, що увійшов, для підстановки у форму. */
export type CheckoutPrefill = Partial<{
  name: string;
  phone: string;
  customerType: "home" | "office";
  company: string;
  street: string;
  house: string;
  apartment: string;
  entrance: string;
  floor: string;
}>;

/** Сторінка оформлення: чекає, поки кошик прочитається з браузера, далі — форма або підсумок. */
export function Checkout({
  locale,
  labels,
  hrefs,
  emptyLabels,
  prefill,
  onlineEnabled,
  sameDay,
}: {
  locale: Locale;
  labels: Labels;
  hrefs: Hrefs;
  emptyLabels: { empty: string; emptyText: string; toCatalog: string };
  prefill?: CheckoutPrefill;
  /** Правило «доставка день у день» з налаштувань */
  sameDay: SameDayRule;
  /** Онлайн-оплата налаштована (ключі LiqPay задані на сервері) */
  onlineEnabled: boolean;
}) {
  const cart = useCart();
  const router = useRouter();
  // після успіху: поки відкривається сторінка замовлення — показуємо каркас, а не «кошик порожній»
  const [leaving, setLeaving] = useState<false | "order" | "payment">(false);

  if (leaving === "payment") {
    return (
      <div
        aria-busy="true"
        role="status"
        className="flex flex-col items-center rounded-block bg-surface px-6 py-14 text-center shadow-soft"
      >
        <span className="size-10 animate-spin rounded-full border-4 border-line border-t-link" />
        <p className="mt-5 text-lg font-semibold">{labels.redirecting}</p>
      </div>
    );
  }

  if (!cart.ready || leaving) {
    return (
      <div aria-busy="true" className="grid gap-4 lg:grid-cols-[1fr_380px] lg:gap-12">
        <Skeleton className="h-96 rounded-block" />
        <Skeleton className="h-64 rounded-block" />
      </div>
    );
  }

  if (cart.lines.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-block bg-surface px-6 py-14 text-center shadow-soft">
        <Icon name="cart" className="size-10 text-link" />
        <p className="mt-4 text-lg font-semibold">{emptyLabels.empty}</p>
        <p className="mt-1 text-fg-muted">{emptyLabels.emptyText}</p>
        <Link href={hrefs.catalog} className={buttonClass({ className: "mt-6" })}>
          {emptyLabels.toCatalog}
        </Link>
      </div>
    );
  }

  return (
    <CheckoutForm
      locale={locale}
      labels={labels}
      hrefs={hrefs}
      prefill={prefill}
      onlineEnabled={onlineEnabled}
      sameDay={sameDay}
      onSuccess={(token, payment) => {
        cart.clear();
        if (payment) {
          // онлайн: одразу на сторінку оплати LiqPay; повернення — на сторінку замовлення
          setLeaving("payment");
          try {
            return submitToLiqpay(payment);
          } catch {
            // якщо перейти не вдалося — сторінка замовлення з кнопкою «Оплатити»
          }
        }
        setLeaving("order");
        router.replace(`${hrefs.order}/${token}`);
      }}
    />
  );
}

type Values = {
  name: string;
  phone: string;
  customerType: "home" | "office";
  company: string;
  street: string;
  house: string;
  apartment: string;
  entrance: string;
  floor: string;
  date: string;
  slot: string;
  comment: string;
  consent: boolean;
  website: string;
  payment: "cash" | "online";
};

function CheckoutForm({
  locale,
  labels,
  hrefs,
  prefill,
  onlineEnabled,
  sameDay,
  onSuccess,
}: {
  locale: Locale;
  labels: Labels;
  hrefs: Hrefs;
  prefill?: CheckoutPrefill;
  onlineEnabled: boolean;
  sameDay: SameDayRule;
  onSuccess: (token: string, payment?: LiqpayForm) => void;
}) {
  const cart = useCart();
  // Дати рахуються лише в браузері (форма не рендериться на сервері) — без розбіжностей при гідратації.
  // «Зараз» фіксуємо при відкритті форми; якщо клієнт засидиться після дедлайну — сервер відхилить і попросить інший час.
  const [now] = useState(() => new Date());
  const [dates] = useState(() => deliveryDates(now, sameDay));
  const today = kyivDate(now);
  const tomorrow = addDays(today, 1);
  // один ключ на цю форму: повторне натискання чи повтор мережі не створять другого замовлення
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [values, setValues] = useState<Values>({
    name: "",
    phone: "",
    customerType: "home",
    company: "",
    street: "",
    house: "",
    apartment: "",
    entrance: "",
    floor: "",
    date: dates[0],
    slot: "",
    comment: "",
    consent: false,
    website: "",
    payment: "cash",
    ...prefill,
  });
  const [errors, setErrors] = useState<Record<string, CheckoutErrorKey>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [newTotal, setNewTotal] = useState<{ totalKop: number; note?: PromoNote } | null>(null);
  const [pending, startTransition] = useTransition();
  const money = (kop: number) => formatMoney(kop, locale);
  const err = (field: string) => (errors[field] ? labels.errors[errors[field]] : undefined);

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key])
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
  };

  const focusFirstError = () =>
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(
        "#checkout [aria-invalid='true'], #checkout [data-invalid] input",
      );
      el?.focus();
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
    });

  const submit = (expectedTotalKop: number) => {
    const payload = {
      ...values,
      lines: cart.lines,
      returnBottles: cart.returnBottles,
      expectedTotalKop,
      idempotencyKey,
    };
    const check = checkoutSchema.safeParse(payload);
    if (!check.success) {
      setErrors(fieldErrors(check.error));
      setFormError(labels.errorsTitle);
      focusFirstError();
      return;
    }
    setFormError(null);
    setNewTotal(null);
    startTransition(async () => {
      try {
        const result = await placeOrder(payload, locale);
        if (result.ok) return onSuccess(result.token, result.payment);
        if ("priceChanged" in result) return setNewTotal({ totalKop: result.totalKop, note: result.note });
        setErrors(result.errors);
        setFormError(result.formError ? labels.errors[result.formError] : labels.errorsTitle);
        focusFirstError();
      } catch {
        setFormError(labels.errors.server);
      }
    });
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit(cart.quote.totalKop);
  };

  const { quote } = cart;

  return (
    <form
      id="checkout"
      noValidate
      onSubmit={onSubmit}
      className="grid gap-6 lg:grid-cols-[1fr_380px] lg:items-start lg:gap-12"
    >
      <div className="grid min-w-0 gap-6">
        <Card title={labels.contactsTitle} icon="user">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label={labels.name}
              placeholder={labels.namePlaceholder}
              autoComplete="given-name"
              value={values.name}
              onChange={(e) => set("name", e.target.value)}
              error={err("name")}
              maxLength={60}
            />
            <PhoneField
              label={labels.phone}
              hint={labels.phoneHint}
              placeholder="67 123 45 67"
              value={formatPhoneDigits(values.phone)}
              onChange={(e) => {
                let digits = e.target.value.replace(/\D/g, "");
                if (digits.startsWith("380") && digits.length > 9) digits = digits.slice(3);
                if (digits.startsWith("0") && digits.length > 9) digits = digits.slice(1);
                set("phone", digits.slice(0, 9));
              }}
              error={err("phone")}
            />
          </div>
        </Card>

        <Card title={labels.addressTitle} icon="home">
          <Chips
            legend={labels.customerType}
            name="customerType"
            value={values.customerType}
            onChange={(v) => set("customerType", v as Values["customerType"])}
            options={[
              { value: "home", label: labels.home },
              { value: "office", label: labels.office },
            ]}
          />
          <div className="mt-4 grid gap-4 sm:grid-cols-6">
            {values.customerType === "office" ? (
              <div className="sm:col-span-6">
                <TextField
                  label={labels.company}
                  autoComplete="organization"
                  value={values.company}
                  onChange={(e) => set("company", e.target.value)}
                  error={err("company")}
                  maxLength={100}
                />
              </div>
            ) : null}
            <div className="sm:col-span-4">
              <TextField
                label={labels.street}
                autoComplete="address-line1"
                value={values.street}
                onChange={(e) => set("street", e.target.value)}
                error={err("street")}
                maxLength={120}
              />
            </div>
            <div className="sm:col-span-2">
              <TextField
                label={labels.house}
                value={values.house}
                onChange={(e) => set("house", e.target.value)}
                error={err("house")}
                maxLength={20}
              />
            </div>
            <div className="sm:col-span-2">
              <TextField
                label={labels.apartment}
                autoComplete="address-line2"
                value={values.apartment}
                onChange={(e) => set("apartment", e.target.value)}
                error={err("apartment")}
                maxLength={20}
              />
            </div>
            <div className="sm:col-span-2">
              <TextField
                label={labels.entrance}
                inputMode="numeric"
                value={values.entrance}
                onChange={(e) => set("entrance", e.target.value)}
                error={err("entrance")}
                maxLength={10}
              />
            </div>
            <div className="sm:col-span-2">
              <TextField
                label={labels.floor}
                inputMode="numeric"
                value={values.floor}
                onChange={(e) => set("floor", e.target.value)}
                error={err("floor")}
                maxLength={10}
              />
            </div>
          </div>
          <p className="mt-3 text-sm text-fg-muted">{labels.cityNote}</p>
        </Card>

        <Card title={labels.timeTitle} icon="clock">
          <Chips
            legend={labels.date}
            name="date"
            value={values.date}
            onChange={(v) =>
              setValues((prev) => ({
                ...prev,
                date: v,
                // інтервал, якого на нову дату немає (сьогодні вже минув), — скидаємо
                slot: (slotsFor(v, now, sameDay) as string[]).includes(prev.slot) ? prev.slot : "",
              }))
            }
            error={err("date")}
            options={dates.map((d) => ({
              value: d,
              label:
                d === today
                  ? `${labels.today}, ${dateLabel(d, locale)}`
                  : d === tomorrow
                    ? `${labels.tomorrow}, ${dateLabel(d, locale)}`
                    : dateLabel(d, locale),
            }))}
          />
          {sameDay.enabled ? (
            <p className="mt-2 text-sm text-fg-muted">
              {format(labels.sameDayHint, { time: sameDay.cutoff })}
            </p>
          ) : null}
          <div className="mt-5">
            <Chips
              legend={labels.slot}
              name="slot"
              value={values.slot}
              onChange={(v) => set("slot", v)}
              error={err("slot")}
              options={slotsFor(values.date, now, sameDay).map((s) => ({ value: s, label: slotLabel(s) }))}
            />
          </div>
        </Card>

        <Card title={labels.paymentTitle} icon="card">
          <div
            role="radiogroup"
            aria-label={labels.paymentTitle}
            className="grid gap-2"
            data-invalid={errors.payment ? "" : undefined}
          >
            <PaymentOption
              checked={values.payment === "cash"}
              onSelect={() => set("payment", "cash")}
              label={labels.cash}
            />
            {onlineEnabled ? (
              <PaymentOption
                checked={values.payment === "online"}
                onSelect={() => set("payment", "online")}
                label={labels.online}
                hint={labels.onlineHint}
              />
            ) : (
              <label className="flex min-h-14 cursor-not-allowed items-center gap-3 rounded-field px-4 opacity-55 ring-1 ring-line ring-inset">
                <input type="radio" name="payment" value="online" disabled className="size-5" />
                <span>{labels.online}</span>
                <span className="ml-auto rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-medium text-fg-muted">
                  {labels.soon}
                </span>
              </label>
            )}
            {err("payment") ? <p className="text-sm text-danger">{err("payment")}</p> : null}
          </div>
        </Card>

        <Card title={labels.comment} icon="document">
          <textarea
            aria-label={labels.comment}
            placeholder={labels.commentPlaceholder}
            value={values.comment}
            onChange={(e) => set("comment", e.target.value)}
            maxLength={500}
            rows={3}
            className="w-full rounded-field bg-page px-4 py-3 text-base ring-1 ring-line ring-inset placeholder:text-fg-subtle focus:ring-2 focus:ring-link focus:outline-none"
          />
        </Card>

        {/* Пастка для ботів — людина її не бачить */}
        <div aria-hidden="true" className="hidden">
          <label>
            Website
            <input
              tabIndex={-1}
              autoComplete="off"
              value={values.website}
              onChange={(e) => set("website", e.target.value)}
            />
          </label>
        </div>
      </div>

      <aside className="rounded-block bg-surface p-5 shadow-soft lg:sticky lg:top-24 lg:p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{labels.summaryTitle}</h2>
          <button
            type="button"
            onClick={cart.openSheet}
            className="text-sm font-medium text-link hover:underline"
          >
            {labels.edit}
          </button>
        </div>
        <ul className="mt-3 grid gap-1.5 text-[0.9375rem]">
          {quote.lines.map((line) => (
            <li key={line.sku} className="flex justify-between gap-3">
              <span className="text-fg-muted">
                {cart.products.get(line.sku)?.name} × {line.qty}
              </span>
              <span className="tabular">{money(line.totalKop)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 grid gap-1.5 border-t border-line pt-4 text-[0.9375rem]">
          {quote.promo ? (
            <Row
              label={format(labels.sum.discount, { name: labels.sum.promoNames[quote.promo.code] })}
              value={`−${money(quote.discountKop)}`}
            />
          ) : null}
          {quote.depositKop > 0 ? <Row label={labels.sum.deposit} value={money(quote.depositKop)} /> : null}
          <Row
            label={labels.sum.delivery}
            value={quote.deliveryKop === 0 ? labels.sum.free : money(quote.deliveryKop)}
          />
          <div className="mt-2 flex items-baseline justify-between gap-4">
            <dt className="font-semibold">{labels.sum.total}</dt>
            <dd className="text-h3 tabular">{money(quote.totalKop)}</dd>
          </div>
        </dl>

        <label
          className={cn(
            "mt-5 flex cursor-pointer items-start gap-3 text-sm",
            errors.consent && "text-danger",
          )}
          data-invalid={errors.consent ? "" : undefined}
        >
          <input
            type="checkbox"
            checked={values.consent}
            onChange={(e) => set("consent", e.target.checked)}
            aria-invalid={errors.consent ? true : undefined}
            className="mt-0.5 size-5 shrink-0 accent-[var(--color-link)]"
          />
          <span>
            {labels.consentPrefix}{" "}
            <Link href={hrefs.terms} className="text-link underline" target="_blank">
              {labels.termsLink}
            </Link>{" "}
            {labels.consentAnd}{" "}
            <Link href={hrefs.privacy} className="text-link underline" target="_blank">
              {labels.privacyLink}
            </Link>
          </span>
        </label>

        {formError ? (
          <p role="alert" className="mt-4 rounded-field bg-danger/10 px-4 py-3 text-sm text-danger">
            {formError}
          </p>
        ) : null}

        {newTotal !== null ? (
          <div role="alert" className="mt-4 rounded-field bg-warning/10 px-4 py-3 text-sm">
            <p>
              {format(newTotal.note === "starterUsed" ? labels.starterUsed : labels.priceChanged, {
                amount: money(newTotal.totalKop),
              })}
            </p>
            <Button
              type="button"
              variant="secondary"
              className="mt-3"
              fullWidth
              disabled={pending}
              onClick={() => submit(newTotal.totalKop)}
            >
              {labels.confirmNew}
            </Button>
          </div>
        ) : (
          <Button type="submit" size="lg" fullWidth className="mt-5" disabled={pending} aria-busy={pending}>
            {pending ? labels.submitting : values.payment === "online" ? labels.submitOnline : labels.submit}
          </Button>
        )}
      </aside>
    </form>
  );
}

function PaymentOption({
  checked,
  onSelect,
  label,
  hint,
}: {
  checked: boolean;
  onSelect: () => void;
  label: string;
  hint?: string;
}) {
  return (
    <label
      className={cn(
        "flex min-h-14 cursor-pointer items-center gap-3 rounded-field px-4 py-3 ring-inset",
        checked ? "bg-page ring-2 ring-link" : "ring-1 ring-line hover:bg-surface-2",
      )}
    >
      <input
        type="radio"
        name="payment"
        checked={checked}
        onChange={onSelect}
        className="size-5 shrink-0 accent-[var(--color-link)]"
      />
      <span>
        <span className="font-medium">{label}</span>
        {hint && checked ? <span className="mt-0.5 block text-sm text-fg-muted">{hint}</span> : null}
      </span>
    </label>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-fg-muted">{label}</dt>
      <dd className="tabular">{value}</dd>
    </div>
  );
}

function Card({
  title,
  icon,
  children,
}: {
  title: string;
  icon: "user" | "home" | "clock" | "card" | "document";
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-block bg-surface p-5 shadow-soft lg:p-6">
      <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
        <Icon name={icon} className="size-5 text-link" />
        {title}
      </h2>
      {children}
    </section>
  );
}

/** Керований вибір «чипсами» (radio-кнопки). */
function Chips({
  legend,
  name,
  value,
  onChange,
  options,
  error,
}: {
  legend: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  error?: string;
}) {
  return (
    <fieldset
      className="min-w-0"
      data-invalid={error ? "" : undefined}
      aria-describedby={error ? `${name}-error` : undefined}
    >
      <legend className="mb-2 text-sm font-medium text-fg-muted">{legend}</legend>
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] lg:-mx-0 lg:flex-wrap lg:px-0">
        {options.map((option) => (
          <label key={option.value} className="relative shrink-0">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="peer sr-only"
            />
            <span
              className={cn(
                "inline-flex h-11 cursor-pointer items-center rounded-full bg-page px-4 text-[0.9375rem] whitespace-nowrap ring-1 ring-line ring-inset",
                "transition-colors duration-150 peer-checked:bg-primary peer-checked:text-on-primary peer-checked:ring-primary",
                "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-turquoise-400",
                error && "ring-danger",
              )}
            >
              {option.label}
            </span>
          </label>
        ))}
      </div>
      {error ? (
        <p id={`${name}-error`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
