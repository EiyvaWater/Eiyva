import { Suspense } from "react";
import { requireStaff } from "@/lib/admin/auth";
import { db } from "@/lib/db";
import { Card, PageHeader, kyivTime } from "@/components/admin/ui";
import { Skeleton } from "@/components/ui/badge";

export const metadata = { title: "Журнал дій" };

const ACTIONS: Record<string, string> = {
  "auth.login": "Вхід",
  "auth.totp_enabled": "Підключив додаток-автентифікатор",
  "order.status": "Статус замовлення",
  "order.delivered": "Доставлено (тара)",
  "order.courier": "Призначення курʼєра",
  "product.update": "Зміна товару/ціни",
  "settings.update": "Зміна налаштувань",
  "bottles.adjust": "Ручна правка бутлів",
  "staff.create": "Новий співробітник",
  "staff.create_cli": "Співробітник (з терміналу)",
  "staff.activate": "Увімкнено доступ",
  "staff.deactivate": "Вимкнено доступ",
  "staff.reset_access": "Скидання пароля й додатку",
  "staff.delete": "Видалення співробітника",
  "content.page.update": "Сторінка сайту",
  "content.article.create": "Нова стаття",
  "content.article.update": "Зміна статті",
  "content.article.publish": "Публікація статті",
  "content.article.unpublish": "Стаття знята з публікації",
  "content.article.delete": "Видалення статті",
  "content.promotion.create": "Нова акція",
  "content.promotion.update": "Зміна акції",
  "content.promotion.delete": "Видалення акції",
  "content.seo.update": "SEO сторінки",
  "content.announcement.update": "Оголошення на сайті",
  "content.document.upload": "Новий документ",
  "content.document.update": "Зміна документа",
  "content.document.delete": "Видалення документа",
  "payment.refund": "Повернення оплати клієнту",
  "order.delete": "Видалення замовлення",
};

export default function AuditPage() {
  return (
    <>
      <PageHeader title="Журнал дій" />
      <Suspense fallback={<Skeleton className="h-96 rounded-block" />}>
        <Audit />
      </Suspense>
    </>
  );
}

/** Останні 300 дій співробітників. Записи не можна змінити чи видалити (захищено в базі). */
async function Audit() {
  await requireStaff("audit.view");
  const rows = await db.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 300,
    include: { staff: { select: { name: true } } },
  });
  return (
    <Card className="overflow-x-auto p-0 lg:p-0">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="border-b border-line text-fg-muted">
          <tr>
            <th className="px-4 py-3 font-medium lg:pl-6">Коли</th>
            <th className="px-4 py-3 font-medium">Хто</th>
            <th className="px-4 py-3 font-medium">Дія</th>
            <th className="px-4 py-3 font-medium">Деталі</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="px-4 py-2.5 whitespace-nowrap text-fg-muted lg:pl-6">{kyivTime(r.createdAt)}</td>
              <td className="px-4 py-2.5">{r.staff?.name ?? "система"}</td>
              <td className="px-4 py-2.5">{ACTIONS[r.action] ?? r.action}</td>
              <td className="max-w-[420px] px-4 py-2.5 font-mono text-xs break-all text-fg-muted">
                {JSON.stringify(r.data) === "{}" ? r.entityId : JSON.stringify(r.data)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
