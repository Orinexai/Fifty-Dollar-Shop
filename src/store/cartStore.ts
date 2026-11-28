import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { convertFromBasePrice, type SupportedCurrency } from '../lib/currency';
import type { AppliedCoupon, CartItem } from '../types/woocommerce';

export type CartOrigin = 'direct' | 'meta';

export function getItemUnitPrice(item: CartItem, currency: SupportedCurrency): number {
  const baseUsd = item.basePriceUsd ?? item.price;
  return convertFromBasePrice(baseUsd, currency);
}

export function computeCartTotals(
  items: CartItem[],
  coupon: AppliedCoupon | null,
  currency: SupportedCurrency
): {
  subtotal: number;
  discount: number;
  shipping: 0;
  total: number;
  normalizedCoupon: AppliedCoupon | null;
} {
  const subtotal =
    Math.round(
      items.reduce((sum, item) => sum + getItemUnitPrice(item, currency) * item.quantity, 0) * 100
    ) / 100;

  if (!coupon || items.length === 0 || subtotal <= 0) {
    return {
      subtotal,
      discount: 0,
      shipping: 0,
      total: subtotal,
      normalizedCoupon: null,
    };
  }

  let discount = 0;
  if (coupon.discountType === 'percent') {
    discount = Math.round(((subtotal * coupon.amount) / 100) * 100) / 100;
  } else if (coupon.discountType === 'fixed_product') {
    const basePerItem = coupon.baseAmountUsd ?? coupon.amount;
    const convertedPerItem = convertFromBasePrice(basePerItem, currency);
    const totalQty = items.reduce((sum, item) => sum + item.quantity, 0);
    discount = Math.round(convertedPerItem * totalQty * 100) / 100;
  } else {
    const baseFixed = coupon.baseAmountUsd ?? coupon.amount;
    discount = convertFromBasePrice(baseFixed, currency);
  }

  discount = Math.min(subtotal, Math.max(0, discount));
  const total = Math.max(0, Math.round((subtotal - discount) * 100) / 100);

  return {
    subtotal,
    discount,
    shipping: 0,
    total,
    normalizedCoupon: {
      ...coupon,
      discountTotal: discount,
    },
  };
}

function recalculateStoredCoupon(items: CartItem[], coupon: AppliedCoupon | null): AppliedCoupon | null {
  if (!coupon || items.length === 0) return null;
  const subtotalUsd = items.reduce(
    (sum, item) => sum + (item.basePriceUsd ?? item.price) * item.quantity,
    0
  );
  if (subtotalUsd <= 0) return null;

  let discountUsd = coupon.discountTotal;
  if (coupon.discountType === 'percent') {
    discountUsd = Math.round(((subtotalUsd * coupon.amount) / 100) * 100) / 100;
  } else if (coupon.discountType === 'fixed_product') {
    const basePerItem = coupon.baseAmountUsd ?? coupon.amount;
    const totalQty = items.reduce((sum, item) => sum + item.quantity, 0);
    discountUsd = Math.round(basePerItem * totalQty * 100) / 100;
  } else {
    const baseFixed = coupon.baseAmountUsd ?? coupon.amount;
    discountUsd = Math.min(subtotalUsd, baseFixed);
  }

  return {
    ...coupon,
    discountTotal: Math.min(subtotalUsd, Math.max(0, discountUsd)),
  };
}

interface CartState {
  items: CartItem[];
  coupon: AppliedCoupon | null;
  cartOrigin: CartOrigin;
  lastHandoffKey: string | null;
  isDrawerOpen: boolean;
  addItem: (item: Omit<CartItem, 'key'>, openDrawer?: boolean) => void;
  removeItem: (key: string) => void;
  updateQuantity: (key: string, quantity: number) => void;
  applyCoupon: (coupon: AppliedCoupon, origin?: 'manual' | 'meta') => void;
  removeCoupon: () => void;
  setDrawerOpen: (open: boolean) => void;
  clearCart: () => void;
  hydrateFromCheckoutHandoff: (payload: {
    items: CartItem[];
    coupon: AppliedCoupon | null;
    cartOrigin: CartOrigin;
    handoffKey: string;
  }) => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      coupon: null,
      cartOrigin: 'direct',
      lastHandoffKey: null,
      isDrawerOpen: false,

      addItem: (newItem, openDrawer = true) => {
        const key = `${newItem.productId}:${newItem.variationId || 0}`;
        const items = [...get().items];
        const existingIndex = items.findIndex((i) => i.key === key);
        const normalizedNew: CartItem = {
          ...newItem,
          key,
          basePriceUsd: newItem.basePriceUsd ?? newItem.price,
          baseRegularPriceUsd: newItem.baseRegularPriceUsd ?? newItem.regularPrice,
        };

        if (existingIndex >= 0) {
          const existing = items[existingIndex];
          const nextQty = existing.quantity + newItem.quantity;
          const cappedQty =
            newItem.maxStock !== null ? Math.min(nextQty, newItem.maxStock) : nextQty;
          items[existingIndex] = {
            ...existing,
            ...normalizedNew,
            quantity: Math.max(1, cappedQty),
          };
        } else {
          items.push(normalizedNew);
        }

        const nextCoupon = recalculateStoredCoupon(items, get().coupon);

        set({
          items,
          coupon: nextCoupon,
          isDrawerOpen: openDrawer ? true : get().isDrawerOpen,
        });
      },

      removeItem: (key) => {
        const nextItems = get().items.filter((i) => i.key !== key);
        if (nextItems.length === 0) {
          // Auto-clear Meta-origin (and empty-cart) coupons when the last item is removed
          set({
            items: [],
            coupon: null,
            cartOrigin: 'direct',
          });
          return;
        }
        set({
          items: nextItems,
          coupon: recalculateStoredCoupon(nextItems, get().coupon),
        });
      },

      updateQuantity: (key, quantity) => {
        if (quantity <= 0) {
          get().removeItem(key);
          return;
        }
        const nextItems = get().items.map((item) => {
          if (item.key !== key) return item;
          const capped =
            item.maxStock !== null ? Math.min(quantity, item.maxStock) : quantity;
          return { ...item, quantity: Math.max(1, capped) };
        });

        set({
          items: nextItems,
          coupon: recalculateStoredCoupon(nextItems, get().coupon),
        });
      },

      applyCoupon: (coupon, origin = 'manual') => {
        const baseAmountUsd = coupon.baseAmountUsd ?? coupon.amount;
        const normalized: AppliedCoupon = {
          ...coupon,
          origin: coupon.origin || origin,
          baseAmountUsd,
        };
        set({
          coupon: recalculateStoredCoupon(get().items, normalized),
        });
      },

      removeCoupon: () => set({ coupon: null }),

      setDrawerOpen: (open) => set({ isDrawerOpen: open }),

      clearCart: () =>
        set({
          items: [],
          coupon: null,
          cartOrigin: 'direct',
          lastHandoffKey: null,
        }),

      hydrateFromCheckoutHandoff: ({ items, coupon, cartOrigin, handoffKey }) => {
        if (get().lastHandoffKey === handoffKey) {
          return;
        }

        const normalizedItems: CartItem[] = items.map((item) => ({
          ...item,
          key: item.key || `${item.productId}:${item.variationId || 0}`,
          basePriceUsd: item.basePriceUsd ?? item.price,
          baseRegularPriceUsd: item.baseRegularPriceUsd ?? item.regularPrice,
        }));

        const nextCoupon: AppliedCoupon | null = coupon
          ? {
              ...coupon,
              origin: cartOrigin === 'meta' ? 'meta' : coupon.origin || 'manual',
              baseAmountUsd: coupon.baseAmountUsd ?? coupon.amount,
            }
          : null;

        set({
          items: normalizedItems,
          coupon: recalculateStoredCoupon(normalizedItems, nextCoupon),
          cartOrigin,
          lastHandoffKey: handoffKey,
        });
      },
    }),
    {
      name: 'veron-cart-storage',
      partialize: (state) => ({
        items: state.items,
        coupon: state.coupon,
        cartOrigin: state.cartOrigin,
      }),
    }
  )
);
