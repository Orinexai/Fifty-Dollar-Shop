import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { WCProduct } from '../types/woocommerce';

export interface RecentProductSummary {
  id: number;
  name: string;
  slug: string;
  price: string;
  regular_price: string;
  sale_price: string;
  on_sale: boolean;
  stock_status: WCProduct['stock_status'];
  image: string;
  categoryName: string;
}

interface RecentlyViewedState {
  items: RecentProductSummary[];
  recordView: (product: WCProduct) => void;
}

export const useRecentlyViewedStore = create<RecentlyViewedState>()(
  persist(
    (set, get) => ({
      items: [],
      recordView: (product) => {
        const entry: RecentProductSummary = {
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
        };
        const filtered = get().items.filter((i) => i.id !== product.id);
        set({ items: [entry, ...filtered].slice(0, 8) });
      },
    }),
    {
      name: 'veron-recently-viewed',
    }
  )
);
