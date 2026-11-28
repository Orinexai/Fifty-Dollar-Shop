export const ALLOWED_CURRENCIES = ['AUD', 'USD', 'GBP', 'EUR', 'ZAR', 'SLE'] as const;
export type SupportedCurrency = (typeof ALLOWED_CURRENCIES)[number];

export interface CurrencyConfig {
  code: SupportedCurrency;
  name: string;
  symbol: string;
  rateFromUsd: number;
  decimals: 2;
  locale: string;
}

export const CURRENCY_CONFIG: Record<SupportedCurrency, CurrencyConfig> = {
  AUD: {
    code: 'AUD',
    name: 'Australian Dollar',
    symbol: 'A$',
    rateFromUsd: 1.54,
    decimals: 2,
    locale: 'en-AU',
  },
  USD: {
    code: 'USD',
    name: 'US Dollar',
    symbol: '$',
    rateFromUsd: 1.0,
    decimals: 2,
    locale: 'en-US',
  },
  GBP: {
    code: 'GBP',
    name: 'British Pound',
    symbol: '£',
    rateFromUsd: 0.79,
    decimals: 2,
    locale: 'en-GB',
  },
  EUR: {
    code: 'EUR',
    name: 'Euro',
    symbol: '€',
    rateFromUsd: 0.92,
    decimals: 2,
    locale: 'de-DE',
  },
  ZAR: {
    code: 'ZAR',
    name: 'South African Rand',
    symbol: 'R',
    rateFromUsd: 18.2,
    decimals: 2,
    locale: 'en-ZA',
  },
  SLE: {
    code: 'SLE',
    name: 'Sierra Leone Leone',
    symbol: 'Le',
    rateFromUsd: 22.6,
    decimals: 2,
    locale: 'en-SL',
  },
};

export function isAllowedCurrency(input: unknown): input is SupportedCurrency {
  return (
    typeof input === 'string' &&
    (ALLOWED_CURRENCIES as readonly string[]).includes(input.toUpperCase())
  );
}

export function normalizeCurrency(
  input: unknown,
  fallback: SupportedCurrency = 'AUD'
): SupportedCurrency {
  if (typeof input === 'string') {
    const upper = input.trim().toUpperCase();
    if ((ALLOWED_CURRENCIES as readonly string[]).includes(upper)) {
      return upper as SupportedCurrency;
    }
  }
  return fallback;
}

export function convertFromBasePrice(
  baseUsdAmount: number | string | undefined | null,
  currency: SupportedCurrency
): number {
  const num = typeof baseUsdAmount === 'string' ? parseFloat(baseUsdAmount) : Number(baseUsdAmount || 0);
  if (!Number.isFinite(num) || num <= 0) return 0;
  const rate = CURRENCY_CONFIG[currency]?.rateFromUsd ?? 1;
  return Math.round(num * rate * 100) / 100;
}

export function convertAmountBetweenCurrencies(
  amount: number,
  from: SupportedCurrency,
  to: SupportedCurrency
): number {
  if (from === to) return Math.round(amount * 100) / 100;
  const fromRate = CURRENCY_CONFIG[from]?.rateFromUsd ?? 1;
  const toRate = CURRENCY_CONFIG[to]?.rateFromUsd ?? 1;
  const usd = amount / fromRate;
  return Math.round(usd * toRate * 100) / 100;
}

export function formatCurrencyAmount(
  amount: number | string | undefined | null,
  currency: SupportedCurrency = 'AUD',
  alreadyConverted = false
): string {
  const cfg = CURRENCY_CONFIG[currency] || CURRENCY_CONFIG.AUD;
  const rawNum = typeof amount === 'string' ? parseFloat(amount) : Number(amount || 0);
  const safeNum = Number.isFinite(rawNum) ? rawNum : 0;
  const finalVal = alreadyConverted ? safeNum : convertFromBasePrice(safeNum, cfg.code);

  return `${cfg.symbol}${finalVal.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export interface DeliveryCountryOption {
  code: string;
  name: string;
  dialCode: string;
  defaultCurrency: SupportedCurrency;
}

export const DELIVERY_COUNTRIES: DeliveryCountryOption[] = [
  { code: 'AU', name: 'Australia', dialCode: '+61', defaultCurrency: 'AUD' },
  { code: 'US', name: 'United States', dialCode: '+1', defaultCurrency: 'USD' },
  { code: 'GB', name: 'United Kingdom', dialCode: '+44', defaultCurrency: 'GBP' },
  { code: 'DE', name: 'Germany', dialCode: '+49', defaultCurrency: 'EUR' },
  { code: 'FR', name: 'France', dialCode: '+33', defaultCurrency: 'EUR' },
  { code: 'IT', name: 'Italy', dialCode: '+39', defaultCurrency: 'EUR' },
  { code: 'ES', name: 'Spain', dialCode: '+34', defaultCurrency: 'EUR' },
  { code: 'NL', name: 'Netherlands', dialCode: '+31', defaultCurrency: 'EUR' },
  { code: 'IE', name: 'Ireland', dialCode: '+353', defaultCurrency: 'EUR' },
  { code: 'ZA', name: 'South Africa', dialCode: '+27', defaultCurrency: 'ZAR' },
  { code: 'SL', name: 'Sierra Leone', dialCode: '+232', defaultCurrency: 'SLE' },
  { code: 'CA', name: 'Canada', dialCode: '+1', defaultCurrency: 'USD' },
  { code: 'NZ', name: 'New Zealand', dialCode: '+64', defaultCurrency: 'AUD' },
];
