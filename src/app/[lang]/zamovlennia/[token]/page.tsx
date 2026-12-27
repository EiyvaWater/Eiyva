import type { PromoCode } from "@/lib/pricing";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { format, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import type { Messages } from "@/i18n/messages/uk";
import { formatPhoneDigits } from "@/lib/checkout/schema";
import { slotLabel } from "@/lib/checkout/slots";
import { formatMoney } from "@/lib/format";
import { getOrderByToken } from "@/lib/orders";
import { refreshOrderPayments } from "@/lib/payments";
import { PayButton, PaymentPoller } from "@/components/payments/pay-button";
import { localizePath, routes } from "@/lib/routes";
import { buttonClass } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";

type Params = PageProps<"/[lang]/zamovlennia/[token]">["params"];
type Search = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDictionary();
  return {
    title: t.checkout.successTitle,
    // приватна сторінка: не індексувати й не передавати адресу іншим сайтам
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  };
}

/** Сторінка замовлення за секретним токеном: «Дякуємо» одразу після оформлення й перевірка статусу пізніше. */
export default function OrderPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  return (
    <div className="container-page pt-8 pb-24 lg:pt-14 lg:pb-28">
      <Suspense fallback={<Skeleton className="mx-auto h-[28rem] max-w-xl rounded-block" />}>
        <OrderDetails params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const intlLocale: Record<Locale, string> = { uk: "uk-UA", ru: "ru-RU" };

function dateLabel(date: Date, locale: Locale) {
  return new Intl.DateTimeFormat(intlLocale[locale], {
    weekday: "short",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(date);
}

async function OrderDetails({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { token } = await params;
  let order = await getOrderByToken(token);
  if (!order) notFound();
  const returnedFromPayment = (await searchParams).oplata === "1";

  // онлайн-оплата ще не підтверджена — уточнюємо статус у LiqPay (не частіше ніж раз на 10 с)
  if (order.paymentMethod === "ONLINE" && order.paymentStatus === "UNPAID") {
    await refreshOrderPayments(order.id);
    order = (await getOrderByToken(token))!;
  }

  const { locale, t } = await getDictionary();
  const l: Messages["checkout"] = t.checkout;
  const money = (kop: number) => formatMoney(kop, locale);
  const address = [
    order.customerType === "OFFICE" && order.company ? order.company : "",
    `${order.street}, ${order.house}`,
    order.apartment ? `${t.checkout.apartment.toLowerCase()} ${order.apartment}` : "",
  ]
    .filter(Boolean)
    .join(", ");
  const cancelled = order.status === "CANCELLED";
  const p = l.payment;
  const online = order.paymentMethod === "ONLINE";
  const paid = order.paymentStatus === "PAID";
  const awaitingPayment =
    online && order.paymentStatus === "UNPAID" && !cancelled && order.status !== "DELIVERED";
  const lastAttempt = order.payments[0];
  const paymentValue = !online
    ? l.cashShort
    : `${l.onlineShort} · ${paid ? p.paid : order.paymentStatus === "REFUNDED" ? p.refunded : p.unpaid}`;

  return (
    <div className="mx-auto max-w-xl">
      <div className="rounded-block bg-surface p-6 text-center shadow-soft lg:p-10" role="status">
        <span
          className={
            "mx-auto flex size-16 items-center justify-center rounded-full " +
            (cancelled ? "bg-danger/10 text-danger" : "bg-success/10 text-success")
          }
        >
          <Icon
            name={cancelled ? "close" : awaitingPayment ? "card" : "check"}
            className="size-8"
            strokeWidth={2}
          />
        </span>
        <h1 className="mt-5 text-h2">
          {cancelled
            ? format(l.orderMetaTitle, { number: order.number })
            : awaitingPayment
              ? p.unpaidTitle
              : online && paid
                ? p.paidTitle
                : l.successTitle}
        </h1>
        {!cancelled && !online ? (
          <p className="mt-2 text-fg-muted">
            {format(l.successText, { phone: formatPhoneDigits(order.contactPhone) })}
          </p>
        ) : !cancelled && paid ? (
          <p className="mt-2 text-fg-muted">
            {format(p.paidText, { phone: formatPhoneDigits(order.contactPhone) })}
          </p>
        ) : null}

        <dl className="mt-6 grid gap-2.5 rounded-card bg-page p-5 text-left text-[0.9375rem]">
          <Row label={l.successNumber} value={order.number} strong />
          <Row label={l.statusLabel} value={l.statuses[order.status]} />
          <Row
            label={l.successWhen}
            value={`${dateLabel(order.deliveryDate, locale)}, ${slotLabel(order.slot)}`}
          />
          <Row label={l.addressLabel} value={address} />
          <Row label={l.paymentLabel} value={paymentValue} />
        </dl>

        {awaitingPayment ? (
          <div className="mt-6 grid gap-3 text-left">
            {lastAttempt?.state === "FAILED" ? (
              <p role="alert" className="rounded-field bg-danger/10 px-4 py-3 text-sm text-danger">
                {p.failed}
              </p>
            ) : returnedFromPayment && lastAttempt?.state === "PENDING" ? (
              <p className="rounded-field bg-warning/10 px-4 py-3 text-sm">{p.pending}</p>
            ) : null}
            <PayButton
              token={token}
              locale={locale}
              label={
                lastAttempt?.state === "FAILED" ? p.retry : format(p.pay, { amount: money(order.totalKop) })
              }
              errors={{ unavailable: p.unavailable, error: p.error }}
            />
            <p className="text-center text-sm text-fg-muted">{p.note}</p>
            {returnedFromPayment && lastAttempt?.state === "PENDING" ? <PaymentPoller /> : null}
          </div>
        ) : null}
      </div>

      <section aria-labelledby="items-title" className="mt-4 rounded-block bg-surface p-6 shadow-soft lg:p-8">
        <h2 id="items-title" className="text-lg font-semibold">
          {l.itemsTitle}
        </h2>
        <ul className="mt-3 grid gap-1.5 text-[0.9375rem]">
          {order.items.map((item) => (
            <li key={item.id} className="flex justify-between gap-3">
              <span className="text-fg-muted">
                {item.name} × {item.qty}
              </span>
              <span className="tabular">{money(item.totalKop)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 grid gap-1.5 border-t border-line pt-4 text-[0.9375rem]">
          {order.returnBottles > 0 ? (
            <Row label={l.exchangeLabel} value={String(order.returnBottles)} />
          ) : null}
          {order.discountKop > 0 && order.promo ? (
            <Row
              label={format(t.cart.discount, {
                name: t.cart.promoNames[order.promo as PromoCode] ?? order.promo,
              })}
              value={`−${money(order.discountKop)}`}
            />
          ) : null}
          {order.depositKop > 0 ? <Row label={t.cart.deposit} value={money(order.depositKop)} /> : null}
          <Row
            label={t.cart.delivery}
            value={order.deliveryKop === 0 ? t.cart.free : money(order.deliveryKop)}
          />
          <div className="mt-2 flex items-baseline justify-between gap-4">
            <dt className="font-semibold">{!online ? l.successTotal : paid ? p.totalPaid : p.totalOnline}</dt>
            <dd className="text-h3 tabular">{money(order.totalKop)}</dd>
          </div>
        </dl>
      </section>

      <p className="mt-4 text-center text-sm text-fg-muted">{l.saveNote}</p>
      <div className="mt-6 text-center">
        <Link href={localizePath(locale, routes.home)} className={buttonClass()}>
          {l.toHome}
        </Link>
      </div>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-fg-muted">{label}</dt>
      <dd className={"text-right tabular " + (strong ? "font-semibold" : "")}>{value}</dd>
    </div>
  );
}
