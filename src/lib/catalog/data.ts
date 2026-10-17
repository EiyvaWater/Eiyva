import type { Category, Product } from "./types";
import type { PricingSettings } from "../pricing";

/**
 * Каталог — ЗАГЛУШКИ (назви, ціни, характеристики). На Етапі 6 дані переїдуть у базу й адмінку.
 * Ціни — у копійках.
 */

export const pricingSettings: PricingSettings = {
  /** Доставка, якщо товарів менше ніж на freeDeliveryFromKop. ЗАГЛУШКА. */
  deliveryFeeKop: 6000,
  /** Безкоштовна доставка від цієї суми товарів (≈ 2 бутлі 19 л). ЗАГЛУШКА. */
  freeDeliveryFromKop: 30000,
  maxQty: 99,
};

export const categories: Category[] = [
  {
    slug: "voda-19",
    name: { uk: "Вода 19 л", ru: "Вода 19 л" },
    description: {
      uk: "Основний формат для дому й офісу. Порожні бутлі забираємо при наступній доставці.",
      ru: "Основной формат для дома и офиса. Пустые бутыли забираем при следующей доставке.",
    },
  },
  {
    slug: "mala-tara",
    name: { uk: "Вода в малій тарі", ru: "Вода в малой таре" },
    description: {
      uk: "Для поїздок, спорту й переговорних — без застави за тару.",
      ru: "Для поездок, спорта и переговорных — без залога за тару.",
    },
  },
  {
    slug: "pompy-i-kulery",
    name: { uk: "Помпи й кулери", ru: "Помпы и кулеры" },
    description: {
      uk: "Усе, щоб зручно наливати воду з бутля 19 л.",
      ru: "Всё, чтобы удобно наливать воду из бутыли 19 л.",
    },
  },
];

const BOTTLE: Product["unit"] = { uk: "бутель", ru: "бутыль" };
const PACK: Product["unit"] = { uk: "упаковка", ru: "упаковка" };
const PIECE: Product["unit"] = { uk: "шт.", ru: "шт." };

export const products: Product[] = [
  {
    sku: "EIYVA-19",
    slug: "eiyva-19-l",
    category: "voda-19",
    name: { uk: "Eiyva, 19 л", ru: "Eiyva, 19 л" },
    short: { uk: "Питна очищена вода у зворотному бутлі", ru: "Питьевая очищенная вода в возвратной бутыли" },
    description: {
      uk: "Питна вода з артезіанської свердловини, очищена й збалансована за мінеральним складом. Бутель полікарбонатний, зворотний: порожній забираємо при наступній доставці.",
      ru: "Питьевая вода из артезианской скважины, очищенная и сбалансированная по минеральному составу. Бутыль поликарбонатная, возвратная: пустую забираем при следующей доставке.",
    },
    priceKop: 15000,
    depositKop: 25000,
    unit: BOTTLE,
    art: "bottle19",
    specs: [
      { label: { uk: "Об'єм", ru: "Объём" }, value: { uk: "19 л", ru: "19 л" } },
      {
        label: { uk: "Тара", ru: "Тара" },
        value: { uk: "Полікарбонат, зворотна", ru: "Поликарбонат, возвратная" },
      },
      {
        label: { uk: "Джерело", ru: "Источник" },
        value: { uk: "Артезіанська свердловина", ru: "Артезианская скважина" },
      },
    ],
    placeholder: true,
  },
  {
    sku: "EIYVA-6",
    slug: "eiyva-6-l",
    category: "mala-tara",
    name: { uk: "Eiyva, 6 л", ru: "Eiyva, 6 л" },
    short: { uk: "Зручний бутель з ручкою, без застави", ru: "Удобная бутыль с ручкой, без залога" },
    description: {
      uk: "Та сама вода у пляшці 6 л з ручкою — для дачі, поїздок або невеликої кухні.",
      ru: "Та же вода в бутылке 6 л с ручкой — для дачи, поездок или небольшой кухни.",
    },
    priceKop: 6500,
    depositKop: 0,
    unit: PIECE,
    art: "bottle6",
    specs: [
      { label: { uk: "Об'єм", ru: "Объём" }, value: { uk: "6 л", ru: "6 л" } },
      { label: { uk: "Тара", ru: "Тара" }, value: { uk: "ПЕТ, одноразова", ru: "ПЭТ, одноразовая" } },
    ],
    placeholder: true,
  },
  {
    sku: "EIYVA-1.5x6",
    slug: "eiyva-1-5-l-6-sht",
    category: "mala-tara",
    name: { uk: "Eiyva, 1,5 л × 6 шт.", ru: "Eiyva, 1,5 л × 6 шт." },
    short: { uk: "Упаковка пляшок для дому", ru: "Упаковка бутылок для дома" },
    description: {
      uk: "Шість пляшок по 1,5 л — для дому, спорту й поїздок.",
      ru: "Шесть бутылок по 1,5 л — для дома, спорта и поездок.",
    },
    priceKop: 12000,
    depositKop: 0,
    unit: PACK,
    art: "pack15",
    specs: [
      { label: { uk: "Об'єм", ru: "Объём" }, value: { uk: "6 × 1,5 л", ru: "6 × 1,5 л" } },
      { label: { uk: "Тара", ru: "Тара" }, value: { uk: "ПЕТ", ru: "ПЭТ" } },
    ],
    placeholder: true,
  },
  {
    sku: "EIYVA-0.5x12",
    slug: "eiyva-0-5-l-12-sht",
    category: "mala-tara",
    name: { uk: "Eiyva, 0,5 л × 12 шт.", ru: "Eiyva, 0,5 л × 12 шт." },
    short: { uk: "Для переговорних і в дорогу", ru: "Для переговорных и в дорогу" },
    description: {
      uk: "Дванадцять пляшок по 0,5 л — для зустрічей, спортзалу й автомобіля.",
      ru: "Двенадцать бутылок по 0,5 л — для встреч, спортзала и автомобиля.",
    },
    priceKop: 15000,
    depositKop: 0,
    unit: PACK,
    art: "pack05",
    specs: [
      { label: { uk: "Об'єм", ru: "Объём" }, value: { uk: "12 × 0,5 л", ru: "12 × 0,5 л" } },
      { label: { uk: "Тара", ru: "Тара" }, value: { uk: "ПЕТ", ru: "ПЭТ" } },
    ],
    placeholder: true,
  },
  {
    sku: "PUMP-MANUAL",
    slug: "pompa-mekhanichna",
    category: "pompy-i-kulery",
    name: { uk: "Помпа механічна", ru: "Помпа механическая" },
    short: { uk: "Проста й надійна, без батарейок", ru: "Простая и надёжная, без батареек" },
    description: {
      uk: "Ручна помпа для бутля 19 л: натискаєте — вода наливається. Легко мити, не потребує живлення.",
      ru: "Ручная помпа для бутыли 19 л: нажимаете — вода наливается. Легко мыть, не требует питания.",
    },
    priceKop: 25000,
    depositKop: 0,
    unit: PIECE,
    art: "pumpManual",
    specs: [{ label: { uk: "Живлення", ru: "Питание" }, value: { uk: "Не потрібне", ru: "Не нужно" } }],
    placeholder: true,
  },
  {
    sku: "PUMP-ELECTRIC",
    slug: "pompa-elektrychna",
    category: "pompy-i-kulery",
    name: { uk: "Помпа електрична", ru: "Помпа электрическая" },
    short: { uk: "Одним натиском, заряджається від USB", ru: "Одним нажатием, заряжается от USB" },
    description: {
      uk: "Електрична помпа з акумулятором: наливає воду одним натиском, заряду вистачає на кілька бутлів.",
      ru: "Электрическая помпа с аккумулятором: наливает воду одним нажатием, заряда хватает на несколько бутылей.",
    },
    priceKop: 45000,
    depositKop: 0,
    unit: PIECE,
    art: "pumpElectric",
    specs: [
      {
        label: { uk: "Живлення", ru: "Питание" },
        value: { uk: "Акумулятор, USB-C", ru: "Аккумулятор, USB-C" },
      },
    ],
    placeholder: true,
  },
  {
    sku: "COOLER-DESK",
    slug: "kuler-nastilnyi",
    category: "pompy-i-kulery",
    name: { uk: "Кулер настільний", ru: "Кулер настольный" },
    short: { uk: "Гаряча й кімнатна вода, компактний", ru: "Горячая и комнатная вода, компактный" },
    description: {
      uk: "Компактний кулер на стіл: нагріває воду для чаю й кави, займає мало місця.",
      ru: "Компактный кулер на стол: нагревает воду для чая и кофе, занимает мало места.",
    },
    priceKop: 320000,
    depositKop: 0,
    unit: PIECE,
    art: "coolerDesk",
    specs: [
      { label: { uk: "Режими", ru: "Режимы" }, value: { uk: "Нагрів, кімнатна", ru: "Нагрев, комнатная" } },
      { label: { uk: "Встановлення", ru: "Установка" }, value: { uk: "На стіл", ru: "На стол" } },
    ],
    placeholder: true,
  },
  {
    sku: "COOLER-FLOOR",
    slug: "kuler-pidlohovyi",
    category: "pompy-i-kulery",
    name: { uk: "Кулер підлоговий з охолодженням", ru: "Кулер напольный с охлаждением" },
    short: { uk: "Холодна й гаряча вода для офісу", ru: "Холодная и горячая вода для офиса" },
    description: {
      uk: "Підлоговий кулер з нагрівом і компресорним охолодженням — для офісу чи великої родини.",
      ru: "Напольный кулер с нагревом и компрессорным охлаждением — для офиса или большой семьи.",
    },
    priceKop: 650000,
    depositKop: 0,
    unit: PIECE,
    art: "coolerFloor",
    specs: [
      {
        label: { uk: "Режими", ru: "Режимы" },
        value: { uk: "Нагрів, охолодження", ru: "Нагрев, охлаждение" },
      },
      { label: { uk: "Встановлення", ru: "Установка" }, value: { uk: "На підлогу", ru: "На пол" } },
    ],
    placeholder: true,
  },
];
