import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  CURRENCY_CONFIG,
  convertFromBasePrice,
  formatCurrencyAmount,
  normalizeCurrency,
  type SupportedCurrency,
} from '../lib/currency';

interface CurrencyState {
  currency: SupportedCurrency;
  setCurrency: (next: unknown) => void;
}

export const useCurrencyStore = create<CurrencyState>()(
  persist(
    (set) => ({
      currency: 'AUD',
      setCurrency: (next) => set({ currency: normalizeCurrency(next, 'AUD') }),
    }),
    {
      name: 'fds-currency-storage',
      partialize: (state) => ({ currency: state.currency }),
    }
  )
);

export function usePriceFormatter() {
  const currency = useCurrencyStore((s) => s.currency);
  const config = CURRENCY_CONFIG[currency] || CURRENCY_CONFIG.AUD;

  return {
    currency,
    config,
    formatBase: (baseUsdAmount: number | string | undefined | null) =>
      formatCurrencyAmount(baseUsdAmount, currency, false),
    formatConverted: (convertedAmount: number | string | undefined | null) =>
      formatCurrencyAmount(convertedAmount, currency, true),
    convertBase: (baseUsdAmount: number | string | undefined | null) =>
      convertFromBasePrice(baseUsdAmount, currency),
  };
}
