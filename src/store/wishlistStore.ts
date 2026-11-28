import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { WCProduct } from '../types/woocommerce';

export interface WishlistItem {
  id: number;
  name: string;
  slug: string;
  price: string;
  regular_price: string;
  sale_price: string;
  on_sale: boolean;
  stock_status: 'instock' | 'outofstock' | 'onbackorder';
  image: string;
  categoryName: string;
  type: WCProduct['type'];
}

interface WishlistState {
  items: WishlistItem[];
  toggleItem: (product: WCProduct) => boolean;
  removeItem: (productId: number) => void;
  hasItem: (productId: number) => boolean;
  clearWishlist: () => void;
}

export const useWishlistStore = create<WishlistState>()(
  persist(
    (set, get) => ({
      items: [],

      toggleItem: (product) => {
        const exists = get().items.some((i) => i.id === product.id);
        if (exists) {
          set((state) => ({
            items: state.items.filter((i) => i.id !== product.id),
          }));
          return false;
        }
        const newItem: WishlistItem = {
          id: product.id,
          name: product.name,
          slug: product.slug,
          price: product.price,
          regular_price: product.regular_price,
          sale_price: product.sale_price,
          on_sale: product.on_sale,
          stock_status: product.stock_status,
          image: product.images?.[0]?.src || '',
          categoryName: product.categories?.[0]?.name || 'Collection',
          type: product.type,
        };
        set((state) => ({
          items: [newItem, ...state.items],
        }));
        return true;
      },

      removeItem: (productId) =>
        set((state) => ({
          items: state.items.filter((i) => i.id !== productId),
        })),

      hasItem: (productId) => get().items.some((i) => i.id === productId),

      clearWishlist: () => set({ items: [] }),
    }),
    {
      name: 'veron-wishlist-storage',
    }
  )
);
