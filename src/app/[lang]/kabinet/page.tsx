import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { format, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { getCurrentCustomer } from "@/lib/auth";
import { formatPhoneDigits } from "@/lib/checkout/schema";
import { OPEN_ORDER_STATUSES, slotLabel } from "@/lib/checkout/slots";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/format";
import { localizePath, routes } from "@/lib/routes";
import { alternatesFor } from "@/lib/seo";
import { LoginForm } from "@/components/account/login-form";
import { loginChannel } from "@/lib/notify/sms";
import { RepeatButton } from "@/components/account/repeat-button";
import { AddressList } from "@/components/account/address-list";
import { ProfileName } from "@/components/account/profile-name";
import { bottleBalance } from "@/lib/admin/orders";
import { cn } from "@/lib/cn";
import { Button, buttonClass } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { logout } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getDictionary();
  return {
    title: t.account.metaTitle,
    alternates: alternatesFor(locale, routes.account),
    robots: { index: false, follow: false },
  };
}

export default async function AccountPage() {
  const { t } = await getDictionary();
  return (
    <div className="container-page pt-8 pb-24 lg:pt-14 lg:pb-28">
      <h1 className="text-h1">{t.account.title}</h1>
      <div className="mt-8">
        {/* вміст залежить від cookie входу — рендериться під час запиту */}
        <Suspense fallback={<Skeleton className="h-80 rounded-block" />}>
          <AccountContent />
        </Suspense>
      </div>
    </div>
  );
}

const intlLocale: Record<Locale, string> = { uk: "uk-UA", ru: "ru-RU" };

/** Колір позначки статусу для клієнта: в роботі — синій, доставлено — зелений, проблема — червоний. */
const STATUS_TONE: Record<string, string> = {
  NEW: "bg-warning/15 text-warning",
  CONFIRMED: "bg-link/10 text-link",
  DELIVERING: "bg-link/10 text-link",
  DELIVERED: "bg-success/15 text-success",
  FAILED: "bg-danger/10 text-danger",
  CANCELLED: "bg-fg/10 text-fg-muted",
};

async function AccountContent() {
  const { locale, t } = await getDictionary();
  const a = t.account;
  const customer = await getCurrentCustomer();
  // тексти форми — під канал, яким приходить код (SMS чи Telegram)
  if (!customer) {
    const telegram = loginChannel() === "telegram";
    return (
      <LoginForm
        labels={telegram ? { ...a, ...a.telegram } : a}
        hint={telegram ? a.telegram.where : undefined}
      />
    );
  }

  const [orders, addresses, bottles] = await Promise.all([
    db.order.findMany({
      where: { customerId: customer.id },
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { items: { orderBy: { id: "asc" } } },
    }),
    db.address.findMany({ where: { customerId: customer.id }, orderBy: { lastUsedAt: "desc" }, take: 10 }),
    bottleBalance(customer.id),
  ]);
  const to = (path: string) => localizePath(locale, path);
  const date = (d: Date, withYear = false) =>
    new Intl.DateTimeFormat(intlLocale[locale], {
      day: "numeric",
      month: "long",
      ...(withYear ? { year: "numeric" } : {}),
      timeZone: "UTC",
    }).format(d);
  const hasName = customer.name !== "Клієнт";
  const isActive = (status: string) => (OPEN_ORDER_STATUSES as readonly string[]).includes(status);
  const active = orders.filter((o) => isActive(o.status));
  const history = orders.filter((o) => !isActive(o.status));

  const orderCard = (order: (typeof orders)[number]) => (
    <li
      key={order.id}
      className={cn(
        "rounded-block bg-surface p-5 shadow-soft lg:p-6",
        isActive(order.status) && "ring-1 ring-link/30",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div>
          <p className="font-semibold tabular">{order.number}</p>
          <p className="text-sm text-fg-muted">
            {format(a.orderFrom, { date: date(order.createdAt, true) })}
          </p>
        </div>
        <span
          className={cn(
            "inline-flex h-7 items-center rounded-full px-3 text-sm font-medium",
            STATUS_TONE[order.status] ?? "bg-surface-2",
          )}
        >
          {t.checkout.statuses[order.status]}
        </span>
      </div>
      <p className="mt-3 text-[0.9375rem] text-fg-muted">
        {order.items.map((i) => `${i.name} × ${i.qty}`).join(", ")}
      </p>
      <p className="mt-1 text-[0.9375rem] text-fg-muted">
        {t.checkout.successWhen}: {date(order.deliveryDate)}, {slotLabel(order.slot)} · {order.street},{" "}
        {order.house}
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <span className="text-lg font-semibold tabular">{formatMoney(order.totalKop, locale)}</span>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`${to(routes.order)}/${order.publicToken}`}
            className={buttonClass({ variant: "ghost" })}
          >
            {a.details}
          </Link>
          <RepeatButton
            orderId={order.id}
            checkoutHref={to(routes.checkout)}
            labels={{ repeat: a.repeat, repeating: a.repeating }}
          />
        </div>
      </div>
    </li>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[340px_1fr] lg:items-start lg:gap-10">
      <div className="grid gap-4">
        {/* Профіль */}
        <section className="rounded-block bg-surface p-6 shadow-soft">
          <span className="flex size-14 items-center justify-center rounded-full bg-surface-2 text-link">
            <Icon name="user" className="size-7" />
          </span>
          <p className="mt-4 text-h3">{hasName ? format(a.hello, { name: customer.name }) : a.helloAnon}</p>
          <p className="mt-1 text-fg-muted tabular">+380 {formatPhoneDigits(customer.phone)}</p>
          <ProfileName
            name={hasName ? customer.name : ""}
            labels={{
              name: a.name,
              edit: a.edit,
              save: a.save,
              cancel: a.cancel,
              saved: a.saved,
              nameHint: a.nameHint,
              profileErrors: a.profileErrors,
            }}
          />
          <form action={logout} className="mt-6">
            <Button type="submit" variant="secondary" fullWidth>
              {a.logout}
            </Button>
          </form>
        </section>

        {/* Тара */}
        <section aria-labelledby="bottles-title" className="rounded-block bg-surface p-6 shadow-soft">
          <div className="flex items-center justify-between gap-3">
            <h2 id="bottles-title" className="font-semibold">
              {a.bottlesTitle}
            </h2>
            <span className="text-h3 tabular">{format(a.bottlesCount, { n: Math.max(0, bottles) })}</span>
          </div>
          <p className="mt-2 text-sm text-fg-muted">{bottles > 0 ? a.bottlesText : a.bottlesNone}</p>
        </section>

        {/* Адреси */}
        {addresses.length ? (
          <section aria-labelledby="addresses-title" className="rounded-block bg-surface p-6 shadow-soft">
            <h2 id="addresses-title" className="font-semibold">
              {a.addressesTitle}
            </h2>
            <p className="mt-1 text-sm text-fg-muted">{a.addressesText}</p>
            <AddressList
              addresses={addresses.map((ad) => ({
                id: ad.id,
                office: ad.type === "OFFICE",
                title: [ad.type === "OFFICE" && ad.company ? ad.company : "", `${ad.street}, ${ad.house}`]
                  .filter(Boolean)
                  .join(" · "),
                details: [
                  ad.apartment ? format(a.apartment, { n: ad.apartment }) : "",
                  ad.type === "OFFICE" && !ad.company ? a.office : "",
                ]
                  .filter(Boolean)
                  .join(", "),
              }))}
              labels={{
                addressDelete: a.addressDelete,
                addressDeleteConfirm: a.addressDeleteConfirm,
                yes: a.yes,
                no: a.no,
                error: a.profileErrors.server,
              }}
            />
          </section>
        ) : null}
      </div>

      <div className="grid gap-8">
        {orders.length === 0 ? (
          <section aria-labelledby="orders-title">
            <h2 id="orders-title" className="text-h3">
              {a.ordersTitle}
            </h2>
            <div className="mt-4 rounded-block bg-surface p-8 text-center shadow-soft">
              <p className="text-fg-muted">{a.noOrders}</p>
              <Link href={to(routes.catalog)} className={buttonClass({ className: "mt-5" })}>
                {t.cart.toCatalog}
              </Link>
            </div>
          </section>
        ) : null}
        {active.length ? (
          <section aria-labelledby="active-title">
            <h2 id="active-title" className="text-h3">
              {a.active}
            </h2>
            <ul className="mt-4 grid gap-4">{active.map(orderCard)}</ul>
          </section>
        ) : null}
        {history.length ? (
          <section aria-labelledby="history-title">
            <h2 id="history-title" className="text-h3">
              {active.length ? a.history : a.ordersTitle}
            </h2>
            <ul className="mt-4 grid gap-4">{history.map(orderCard)}</ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}
