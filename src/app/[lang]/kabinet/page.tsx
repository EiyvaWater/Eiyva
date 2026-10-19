import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { format, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { getCurrentCustomer } from "@/lib/auth";
import { formatPhoneDigits } from "@/lib/checkout/schema";
import { slotLabel } from "@/lib/checkout/slots";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/format";
import { localizePath, routes } from "@/lib/routes";
import { alternatesFor } from "@/lib/seo";
import { LoginForm } from "@/components/account/login-form";
import { loginChannel } from "@/lib/notify/sms";
import { RepeatButton } from "@/components/account/repeat-button";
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

async function AccountContent() {
  const { locale, t } = await getDictionary();
  const customer = await getCurrentCustomer();
  // тексти форми — під канал, яким приходить код (SMS чи Telegram)
  if (!customer)
    return (
      <LoginForm
        labels={loginChannel() === "telegram" ? { ...t.account, ...t.account.telegram } : t.account}
      />
    );

  const orders = await db.order.findMany({
    where: { customerId: customer.id },
    orderBy: { createdAt: "desc" },
    take: 30,
    include: { items: { orderBy: { id: "asc" } } },
  });
  const to = (path: string) => localizePath(locale, path);
  const date = (d: Date, withYear = false) =>
    new Intl.DateTimeFormat(intlLocale[locale], {
      day: "numeric",
      month: "long",
      ...(withYear ? { year: "numeric" } : {}),
      timeZone: "UTC",
    }).format(d);
  const hasName = customer.name !== "Клієнт";

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr] lg:items-start lg:gap-10">
      <aside className="rounded-block bg-surface p-6 shadow-soft">
        <span className="flex size-14 items-center justify-center rounded-full bg-surface-2 text-link">
          <Icon name="user" className="size-7" />
        </span>
        <p className="mt-4 text-h3">
          {hasName ? format(t.account.hello, { name: customer.name }) : t.account.helloAnon}
        </p>
        <p className="mt-1 text-fg-muted tabular">+380 {formatPhoneDigits(customer.phone)}</p>
        <form action={logout} className="mt-6">
          <Button type="submit" variant="secondary" fullWidth>
            {t.account.logout}
          </Button>
        </form>
      </aside>

      <section aria-labelledby="orders-title">
        <h2 id="orders-title" className="text-h3">
          {t.account.ordersTitle}
        </h2>
        {orders.length === 0 ? (
          <div className="mt-4 rounded-block bg-surface p-8 text-center shadow-soft">
            <p className="text-fg-muted">{t.account.noOrders}</p>
            <Link href={to(routes.catalog)} className={buttonClass({ className: "mt-5" })}>
              {t.cart.toCatalog}
            </Link>
          </div>
        ) : (
          <ul className="mt-4 grid gap-4">
            {orders.map((order) => (
              <li key={order.id} className="rounded-block bg-surface p-5 shadow-soft lg:p-6">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                  <div>
                    <p className="font-semibold tabular">{order.number}</p>
                    <p className="text-sm text-fg-muted">
                      {format(t.account.orderFrom, { date: date(order.createdAt, true) })}
                    </p>
                  </div>
                  <span className="inline-flex h-7 items-center rounded-full bg-surface-2 px-3 text-sm font-medium">
                    {t.checkout.statuses[order.status]}
                  </span>
                </div>
                <p className="mt-3 text-[0.9375rem] text-fg-muted">
                  {order.items.map((i) => `${i.name} × ${i.qty}`).join(", ")}
                </p>
                <p className="mt-1 text-[0.9375rem] text-fg-muted">
                  {t.checkout.successWhen}: {date(order.deliveryDate)}, {slotLabel(order.slot)} ·{" "}
                  {order.street}, {order.house}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-lg font-semibold tabular">{formatMoney(order.totalKop, locale)}</span>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`${to(routes.order)}/${order.publicToken}`}
                      className={buttonClass({ variant: "ghost" })}
                    >
                      {t.account.details}
                    </Link>
                    <RepeatButton
                      orderId={order.id}
                      checkoutHref={to(routes.checkout)}
                      labels={{ repeat: t.account.repeat, repeating: t.account.repeating }}
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
