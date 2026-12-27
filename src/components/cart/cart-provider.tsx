"use client";

import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { CartProduct } from "@/lib/catalog";
import {
  normalizeLines,
  priceCart,
  PROMO,
  type CartLine,
  type PricingSettings,
  type PriceItem,
  type Quote,
} from "@/lib/pricing";

/**
 * Кошик у браузері: товари й кількість зберігаються в localStorage і синхронізуються між вкладками.
 * Сума тут — лише для показу (той самий pricing.ts). Перед оформленням сервер рахує її заново.
 * На Етапі 6 для залогінених клієнтів кошик дублюватиметься в базі.
 */

const STORAGE_KEY = "eiyva-cart-v1";

type Stored = { lines: CartLine[]; returnBottles: number };

type CartContextValue = {
  /** false — ще не прочитали localStorage (перший рендер), щоб не «блимати» порожнім кошиком. */
  ready: boolean;
  lines: CartLine[];
  products: Map<string, CartProduct>;
  quote: Quote;
  count: number;
  returnBottles: number;
  /** Ще один бутель 19 л — і він буде безкоштовним (акція 5+1). */
  oneToFreeBottle: boolean;
  /** Збережене значення «скільки порожніх на обмін» (до обмеження кількістю бутлів у кошику; 99 = «усі»). */
  storedReturnBottles: number;
  qtyOf: (sku: string) => number;
  add: (sku: string, qty?: number) => void;
  setQty: (sku: string, qty: number) => void;
  remove: (sku: string) => void;
  setReturnBottles: (n: number) => void;
  clear: () => void;
  /** Шторка кошика (у шапці). */
  sheetOpen: boolean;
  openSheet: () => void;
  closeSheet: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

function read(): Stored {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { lines: [], returnBottles: 0 };
    const data = JSON.parse(raw) as Partial<Stored>;
    return {
      lines: Array.isArray(data.lines) ? normalizeLines(data.lines) : [],
      returnBottles: Number.isFinite(data.returnBottles)
        ? Math.max(0, Math.trunc(Number(data.returnBottles)))
        : 0,
    };
  } catch {
    return { lines: [], returnBottles: 0 };
  }
}

function write(data: Stored) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // приватний режим — кошик живе лише до закриття вкладки
  }
}

export function CartProvider({
  products: productList,
  settings,
  children,
}: {
  products: CartProduct[];
  settings: PricingSettings;
  children: ReactNode;
}) {
  const [state, setState] = useState<Stored>({ lines: [], returnBottles: 0 });
  const [ready, setReady] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  const products = useMemo(() => new Map(productList.map((p) => [p.sku, p])), [productList]);
  const priceMap = useMemo(
    () =>
      new Map<string, PriceItem>(
        productList.map((p) => [p.sku, { sku: p.sku, priceKop: p.priceKop, depositKop: p.depositKop }]),
      ),
    [productList],
  );

  // прочитати збережений кошик після монтування + стежити за іншими вкладками
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setState(read());
      setReady(true);
    });
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setState(read());
    };
    window.addEventListener("storage", onStorage);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const update = useCallback(
    (fn: (s: Stored) => Stored) => {
      setState((prev) => {
        const next = fn(prev);
        const normalized = {
          lines: normalizeLines(next.lines, settings.maxQty),
          returnBottles: Math.max(0, next.returnBottles),
        };
        write(normalized);
        return normalized;
      });
    },
    [settings.maxQty],
  );

  // товари, яких більше немає в каталозі, тихо прибираємо
  const lines = useMemo(() => state.lines.filter((l) => products.has(l.sku)), [state.lines, products]);
  const quote = useMemo(
    () => priceCart(lines, priceMap, { returnBottles: state.returnBottles }, settings),
    [lines, priceMap, state.returnBottles, settings],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      ready,
      lines,
      products,
      quote,
      count: quote.itemCount,
      returnBottles: quote.returnBottles,
      oneToFreeBottle:
        settings.promos.pack &&
        (lines.find((l) => l.sku === PROMO.waterSku)?.qty ?? 0) % PROMO.packSize === PROMO.packSize - 1,
      storedReturnBottles: state.returnBottles,
      qtyOf: (sku) => lines.find((l) => l.sku === sku)?.qty ?? 0,
      add: (sku, qty = 1) => update((s) => ({ ...s, lines: [...s.lines, { sku, qty }] })),
      setQty: (sku, qty) =>
        update((s) => ({
          ...s,
          lines:
            qty < 1
              ? s.lines.filter((l) => l.sku !== sku)
              : s.lines.map((l) => (l.sku === sku ? { ...l, qty } : l)),
        })),
      remove: (sku) => update((s) => ({ ...s, lines: s.lines.filter((l) => l.sku !== sku) })),
      setReturnBottles: (n) => update((s) => ({ ...s, returnBottles: n })),
      clear: () => update(() => ({ lines: [], returnBottles: 0 })),
      sheetOpen,
      openSheet: () => setSheetOpen(true),
      closeSheet: () => setSheetOpen(false),
    }),
    [ready, lines, products, quote, state.returnBottles, settings.promos.pack, update, sheetOpen],
  );

  return <CartContext value={value}>{children}</CartContext>;
}

export function useCart(): CartContextValue {
  const ctx = use(CartContext);
  if (!ctx) throw new Error("useCart: немає CartProvider вище в дереві");
  return ctx;
}
