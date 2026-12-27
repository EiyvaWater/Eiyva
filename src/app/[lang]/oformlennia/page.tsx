import type { Metadata } from "next";
import { getDictionary } from "@/i18n/dictionary";
import { localizePath, routes } from "@/lib/routes";
import { alternatesFor } from "@/lib/seo";
import { Suspense, type ComponentProps } from "react";
import { getCurrentCustomer } from "@/lib/auth";
import { db } from "@/lib/db";
import { onlinePaymentEnabled } from "@/lib/payments";
import { getSameDayRuleFresh } from "@/lib/catalog/fresh";
import { Checkout, type CheckoutPrefill } from "@/components/cart/checkout-form";
import { Skeleton } from "@/components/ui/badge";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getDictionary();
  return {
    title: t.checkout.metaTitle,
    alternates: alternatesFor(locale, routes.checkout),
    robots: { index: false, follow: false },
  };
}

export default async function CheckoutPage() {
  const { locale, t } = await getDictionary();
  const to = (path: string) => localizePath(locale, path);

  return (
    <div className="container-page pt-8 pb-24 lg:pt-14 lg:pb-28">
      <h1 className="text-h1">{t.checkout.title}</h1>
      <div className="mt-8">
        <Suspense fallback={<Skeleton className="h-96 rounded-block" />}>
          <CheckoutWithPrefill
            locale={locale}
            labels={{
              ...t.checkout,
              sum: {
                deposit: t.cart.deposit,
                delivery: t.cart.delivery,
                free: t.cart.free,
                total: t.cart.total,
                discount: t.cart.discount,
                promoNames: t.cart.promoNames,
              },
            }}
            emptyLabels={{ empty: t.cart.empty, emptyText: t.cart.emptyText, toCatalog: t.cart.toCatalog }}
            onlineEnabled={onlinePaymentEnabled()}
            hrefs={{
              home: to(routes.home),
              catalog: to(routes.catalog),
              terms: to(routes.terms),
              order: to(routes.order),
              privacy: to(routes.privacy),
            }}
          />
        </Suspense>
      </div>
    </div>
  );
}

/** Для клієнта, що увійшов: ім'я, телефон і остання адреса підставляються у форму. Читає cookie — тому в Suspense. */
async function CheckoutWithPrefill(props: Omit<ComponentProps<typeof Checkout>, "prefill" | "sameDay">) {
  const [customer, sameDay] = await Promise.all([getCurrentCustomer(), getSameDayRuleFresh()]);
  let prefill: CheckoutPrefill | undefined;
  if (customer) {
    const address = await db.address.findFirst({
      where: { customerId: customer.id },
      orderBy: { lastUsedAt: "desc" },
    });
    prefill = {
      name: customer.name === "Клієнт" ? "" : customer.name,
      phone: customer.phone,
      ...(address
        ? {
            customerType: address.type === "OFFICE" ? "office" : "home",
            company: address.company,
            street: address.street,
            house: address.house,
            apartment: address.apartment,
            entrance: address.entrance,
            floor: address.floor,
          }
        : {}),
    };
  }
  return <Checkout {...props} prefill={prefill} sameDay={sameDay} />;
}
