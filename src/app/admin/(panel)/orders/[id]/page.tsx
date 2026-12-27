import { PROMO_STAFF_NAMES } from "@/lib/notify/telegram";
import type { PromoCode } from "@/lib/pricing";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireStaff } from "@/lib/admin/auth";
import { bottleBalance } from "@/lib/admin/orders";
import { can, STATUS_FLOW } from "@/lib/admin/permissions";
import { isOverdue } from "@/lib/checkout/slots";
import { db } from "@/lib/db";
import { OrderControls } from "@/components/admin/order-controls";
import { PaymentPanel } from "@/components/admin/payment-panel";
import {
  Card,
  PageHeader,
  STATUS_LABEL,
  StatusBadge,
  addressLine,
  deliveryDay,
  kyivTime,
  money,
  phone,
  slot,
} from "@/components/admin/ui";
import { Skeleton } from "@/components/ui/badge";

export const metadata = { title: "Замовлення" };

export default function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-block" />}>
      <OrderDetails params={params} />
    </Suspense>
  );
}

async function OrderDetails({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff("orders.view");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const order = await db.order.findUnique({
    where: { id },
    include: {
      items: { orderBy: { id: "asc" } },
      events: { orderBy: { createdAt: "asc" } },
      customer: { select: { id: true, name: true, phone: true, _count: { select: { orders: true } } } },
      courier: { select: { id: true, name: true } },
      payments: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!order) notFound();

  const [balance, couriers, actors] = await Promise.all([
    bottleBalance(order.customerId),
    db.staff.findMany({
      where: { role: "COURIER", isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    db.staff.findMany({
      where: { id: { in: order.events.map((e) => e.actor).filter((a) => /^[0-9a-f-]{36}$/.test(a)) } },
      select: { id: true, name: true },
    }),
  ]);
  const actorName = (a: string) =>
    a === "customer"
      ? "клієнт"
      : a === "liqpay"
        ? "LiqPay"
        : (actors.find((s) => s.id === a)?.name ?? "система");
  const online = order.paymentMethod === "ONLINE";
  const paymentText = {
    UNPAID: online ? "не оплачено" : "оплата при отриманні",
    PAID: "оплачено",
    REFUNDED: "кошти повернено",
  }[order.paymentStatus];
  const overdue = isOverdue(order, new Date());
  const bottles19 = order.items.filter((i) => i.depositKop > 0).reduce((n, i) => n + i.qty, 0);

  return (
    <>
      <Link href="/admin/orders" className="mb-2 inline-block text-sm text-link hover:underline">
        ← Усі замовлення
      </Link>
      <PageHeader title={`Замовлення ${order.number}`}>
        <StatusBadge status={order.status} overdue={overdue} />
      </PageHeader>
      {overdue ? (
        <p role="status" className="mb-4 rounded-block bg-danger/10 px-4 py-3 text-[0.9375rem] text-danger">
          <strong className="font-semibold">Прострочено:</strong> інтервал {slot(order.slot)},{" "}
          {deliveryDay(order.deliveryDate)} уже минув, а замовлення не доставлене. Позначте результат
          (доставлено / не вдалося доставити), перенесіть дату або скасуйте.
        </p>
      ) : null}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
        {/* на телефоні дії йдуть одразу після даних клієнта; на широкому екрані — колонка праворуч */}
        <Card className="order-1 xl:col-start-1">
          <dl className="grid gap-3 text-[0.9375rem] sm:grid-cols-2">
            <Field label="Клієнт">
              <Link
                href={`/admin/customers/${order.customer.id}`}
                className="font-medium text-link hover:underline"
              >
                {order.contactName}
              </Link>
              <span className="block text-sm text-fg-muted">замовлень: {order.customer._count.orders}</span>
            </Field>
            <Field label="Телефон">
              <a href={`tel:+380${order.contactPhone}`} className="font-medium text-link tabular">
                {phone(order.contactPhone)}
              </a>
            </Field>
            <Field label="Доставка">
              {deliveryDay(order.deliveryDate)}, {slot(order.slot)}
            </Field>
            <Field label="Адреса">
              {order.customerType === "OFFICE" ? "Офіс: " : ""}
              {addressLine(order)}
            </Field>
            <Field label="Оплата">
              {online ? "Онлайн (LiqPay)" : "При отриманні"} ·{" "}
              <span
                className={
                  order.paymentStatus === "PAID"
                    ? "font-medium text-success"
                    : online && order.paymentStatus === "UNPAID"
                      ? "font-medium text-warning"
                      : undefined
                }
              >
                {paymentText}
              </span>
            </Field>
            <Field label="Бутлі 19 л">
              у замовленні {bottles19}, на обмін {order.returnBottles} · у клієнта на руках {balance}
            </Field>
            {order.comment ? (
              <div className="sm:col-span-2">
                <Field label="Коментар клієнта">{order.comment}</Field>
              </div>
            ) : null}
          </dl>
        </Card>

        <Card className="order-3 xl:col-start-1">
          <h2 className="font-semibold">Склад</h2>
          <ul className="mt-3 grid gap-1.5 text-[0.9375rem]">
            {order.items.map((i) => (
              <li key={i.id} className="flex justify-between gap-3">
                <span>
                  {i.name} × {i.qty}
                </span>
                <span className="tabular">{money(i.totalKop)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 grid gap-1 border-t border-line pt-3 text-[0.9375rem]">
            {order.discountKop > 0 ? (
              <Row
                label={`Акція «${PROMO_STAFF_NAMES[order.promo as PromoCode] ?? order.promo}»`}
                value={`−${money(order.discountKop)}`}
              />
            ) : null}
            {order.depositKop > 0 ? <Row label="Застава" value={money(order.depositKop)} /> : null}
            <Row label="Доставка" value={order.deliveryKop ? money(order.deliveryKop) : "безкоштовно"} />
            <Row
              label={order.paymentStatus === "PAID" ? "Сплачено онлайн" : "До сплати"}
              value={money(order.totalKop)}
              strong
            />
          </dl>
        </Card>

        {online && can(staff.role, "payments.view") ? (
          <Card className="order-3 xl:col-start-1">
            <h2 className="mb-3 font-semibold">Онлайн-оплата</h2>
            <PaymentPanel
              orderId={order.id}
              canRefund={can(staff.role, "payments.refund")}
              orderCancelled={order.status === "CANCELLED"}
              payments={order.payments.map((p) => ({
                providerOrderId: p.providerOrderId,
                state: p.state,
                providerStatus: p.providerStatus,
                amount: money(p.amountKop),
                paytype: p.paytype,
                cardMask: p.cardMask,
                created: kyivTime(p.createdAt),
                paid: p.paidAt ? kyivTime(p.paidAt) : "",
                refunded: p.refundedAt ? kyivTime(p.refundedAt) : "",
              }))}
            />
          </Card>
        ) : null}

        <Card className="order-3 xl:col-start-1">
          <h2 className="font-semibold">Історія</h2>
          <ol className="mt-3 grid gap-2 text-[0.9375rem]">
            {order.events.map((e) => (
              <li key={e.id} className="flex flex-wrap gap-x-3">
                <span className="text-sm text-fg-muted tabular">{kyivTime(e.createdAt)}</span>
                <span>
                  {e.fromStatus === e.toStatus ? (
                    <b>{e.note || "Зміна без зміни статусу"}</b>
                  ) : (
                    <>
                      {e.fromStatus ? `${STATUS_LABEL[e.fromStatus]} → ` : ""}
                      <b>{STATUS_LABEL[e.toStatus]}</b>
                    </>
                  )}{" "}
                  · {actorName(e.actor)}
                  {e.note && e.fromStatus !== e.toStatus ? (
                    <span className="text-fg-muted"> — {e.note}</span>
                  ) : null}
                </span>
              </li>
            ))}
          </ol>
        </Card>

        <div className="order-2 min-w-0 xl:col-start-2 xl:row-span-3 xl:row-start-1">
          <OrderControls
            orderId={order.id}
            status={order.status}
            next={can(staff.role, "orders.update") ? [...(STATUS_FLOW[order.status] ?? [])] : []}
            canAssign={can(staff.role, "deliveries.assign")}
            couriers={couriers}
            courierId={order.courier?.id ?? null}
            staffNote={order.staffNote}
            defaultGiven={bottles19}
            defaultReturned={order.returnBottles}
            date={order.deliveryDate.toISOString().slice(0, 10)}
            slot={order.slot}
            paidOnline={order.paymentStatus === "PAID"}
            canDelete={can(staff.role, "orders.delete")}
            orderNumber={order.number}
            canReschedule={
              can(staff.role, "orders.update") && ["NEW", "CONFIRMED", "FAILED"].includes(order.status)
            }
          />
        </div>
      </div>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-fg-muted">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-fg-muted">{label}</dt>
      <dd className={strong ? "font-semibold tabular" : "tabular"}>{value}</dd>
    </div>
  );
}
