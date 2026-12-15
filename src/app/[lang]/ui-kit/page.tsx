import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge, Skeleton } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChipGroup, PhoneField, TextField } from "@/components/ui/fields";
import { Icon, type IconName } from "@/components/ui/icon";
import { ProductArt } from "@/components/catalog/product-art";
import type { ProductArtKind } from "@/lib/catalog";
import { UiKitStepper } from "./ui-kit-stepper";

export const metadata: Metadata = {
  title: "UI-kit",
  robots: { index: false, follow: false },
};

const swatches = [
  ["ice-0", "#ffffff"],
  ["ice-50", "#f4f9fb"],
  ["ice-100", "#e7f2f7"],
  ["ice-200", "#cfe5ef"],
  ["frost-300", "#a9d6e8"],
  ["turquoise-400", "#3cc8c2"],
  ["turquoise-600", "#0e8a86"],
  ["ocean-500", "#1673b0"],
  ["ocean-600", "#0f5e94"],
  ["ocean-700", "#0b4a78"],
  ["deep-800", "#082b47"],
  ["deep-900", "#051b2e"],
  ["deep-950", "#030f1b"],
  ["ink-900", "#0e1620"],
  ["ink-600", "#465565"],
  ["ink-400", "#8593a1"],
] as const;

const arts: ProductArtKind[] = [
  "bottle19",
  "bottle6",
  "pack15",
  "pack05",
  "pumpManual",
  "pumpManualTap",
  "pumpElectric",
  "pumpElectricDual",
  "pumpDesk",
  "coolerDesk",
  "coolerDeskCold",
  "coolerFloor",
  "coolerFloorCompressor",
  "coolerFloorTall",
  "handle",
];

const icons: IconName[] = [
  "menu",
  "close",
  "cart",
  "phone",
  "plus",
  "minus",
  "arrowDown",
  "truck",
  "home",
  "office",
  "clock",
  "repeat",
  "card",
  "tag",
  "shield",
  "drop",
  "document",
  "telegram",
  "user",
  "check",
];

/** Вітрина дизайн-системи. Доступна лише під час розробки (pnpm dev), на продакшені — 404. */
export default function UiKitPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <div className="container-page grid gap-16 py-12">
      <h1 className="text-h1">UI-kit Eiyva</h1>

      <section>
        <h2 className="text-h3">Кольори</h2>
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {swatches.map(([name, hex]) => (
            <li key={name} className="overflow-hidden rounded-card bg-ice-0 shadow-soft">
              <div className="h-16" style={{ background: hex }} />
              <p className="px-3 pt-2 text-sm font-semibold">{name}</p>
              <p className="px-3 pb-3 text-sm text-ink-600 tabular">{hex}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid gap-4">
        <h2 className="text-h3">Типографіка</h2>
        <p className="text-display">Display</p>
        <p className="text-h1">Заголовок H1</p>
        <p className="text-h2">Заголовок H2</p>
        <p className="text-h3">Заголовок H3</p>
        <p className="text-lead max-w-[60ch]">Lead — вступний абзац: коротко про головне.</p>
        <p className="max-w-[65ch]">
          Body — основний текст 16 px з міжряддям 1.55. Ґ, ї, є, і — українські літери на місці.
        </p>
        <p className="text-sm text-ink-600">Small — підписи й підказки.</p>
      </section>

      <section className="grid gap-4">
        <h2 className="text-h3">Кнопки</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button size="lg">Large</Button>
          <Button disabled>Disabled</Button>
        </div>
        <div className="flex flex-wrap gap-3 rounded-block bg-deep-900 p-6">
          <Button variant="inverse" size="lg">
            Inverse на глибині
          </Button>
        </div>
      </section>

      <section className="grid max-w-md gap-5">
        <h2 className="text-h3">Поля форми</h2>
        <TextField label="Ім'я" autoComplete="name" placeholder="Олена" />
        <PhoneField
          label="Телефон"
          placeholder="67 123 45 67"
          hint="Подзвонимо, щоб підтвердити замовлення"
        />
        <TextField label="Вулиця" error="Вкажіть вулицю, щоб кур'єр знайшов адресу" />
        <ChipGroup
          name="slot"
          legend="Інтервал доставки"
          defaultValue="10"
          options={[
            { value: "8", label: "8:00–10:00" },
            { value: "10", label: "10:00–12:00" },
            { value: "12", label: "12:00–14:00" },
            { value: "14", label: "14:00–16:00", disabled: true },
            { value: "16", label: "16:00–18:00" },
          ]}
        />
        <UiKitStepper />
      </section>

      <section className="grid gap-4">
        <h2 className="text-h3">Статуси</h2>
        <div className="flex flex-wrap gap-2">
          <Badge>Новий</Badge>
          <Badge tone="info" icon="truck">
            У дорозі
          </Badge>
          <Badge tone="success" icon="check">
            Доставлено
          </Badge>
          <Badge tone="warning" icon="clock">
            Очікує оплати
          </Badge>
          <Badge tone="danger" icon="close">
            Скасовано
          </Badge>
        </div>
      </section>

      <section className="grid gap-4">
        <h2 className="text-h3">Завантаження</h2>
        <div className="grid max-w-md gap-3">
          <Skeleton className="h-40" />
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-6 w-1/3" />
        </div>
      </section>

      <section className="grid gap-4">
        <h2 className="text-h3">Іконки</h2>
        <ul className="flex flex-wrap gap-4 text-ocean-700">
          {icons.map((name) => (
            <li key={name} className="grid w-20 justify-items-center gap-1 text-center">
              <Icon name={name} />
              <span className="text-sm text-ink-600">{name}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="mt-12">
        <h2 className="text-h3">Ілюстрації товарів</h2>
        <ul className="mt-4 grid grid-cols-3 gap-4 sm:grid-cols-5">
          {arts.map((kind) => (
            <li
              key={kind}
              className="rounded-card bg-gradient-to-b from-page to-surface-2 p-3 text-center text-xs"
            >
              <ProductArt kind={kind} label={kind} className="mx-auto h-40 w-auto" />
              <span className="mt-2 block text-fg-muted">{kind}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
