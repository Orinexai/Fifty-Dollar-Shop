import { convertFromBasePrice, normalizeCurrency, type SupportedCurrency } from '../src/lib/currency.js';
import type { AppliedCoupon } from '../src/types/woocommerce.js';
import { findAnyProductForCheckoutOrSync } from './catalogStore.js';
import { getWooEnvConfig } from './commerceConfig.js';
import { validateDemoCoupon } from './demoCatalog.js';
import { getProductBySlugOrId, validateCoupon as validateWooCoupon } from './woocommerce.js';

export interface AuthoritativeCartLineInput {
  productId: number | string;
  variationId?: number | string;
  quantity: number;
}

export interface AuthoritativeResolvedLine {
  productId: number;
  variationId: number;
  name: string;
  slug: string;
  sku: string;
  image: string;
  baseUnitPriceUsd: number;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  source: 'native' | 'woocommerce';
}

export interface AuthoritativeOrderMath {
  currency: SupportedCurrency;
  items: AuthoritativeResolvedLine[];
  subtotal: number;
  discount: number;
  shipping: 0;
  total: number;
  coupon: AppliedCoupon | null;
}

export async function calculateAuthoritativeOrder(params: {
  items: AuthoritativeCartLineInput[];
  currency?: unknown;
  couponCode?: string;
}): Promise<AuthoritativeOrderMath> {
  const currency = normalizeCurrency(params.currency, 'AUD');
  const resolvedItems: AuthoritativeResolvedLine[] = [];

  for (const input of params.items || []) {
    const qty = Math.max(1, Math.min(99, Math.floor(Number(input.quantity) || 1)));
    const vid = Number(input.variationId || 0);

    // 1. Check unified catalogStore (includes WC overrides, native items, and Meta imports)
    const found = await findAnyProductForCheckoutOrSync(String(input.productId));
    if (found) {
      const matchedVar = vid ? found.variations.find((v) => v.id === vid) : undefined;
      const baseUsd = Number(matchedVar?.price || found.product.price || found.product.regular_price || 0);
      const unitPrice = convertFromBasePrice(baseUsd, currency);
      resolvedItems.push({
        productId: found.product.id,
        variationId: matchedVar?.id || 0,
        name: found.product.name,
        slug: found.product.slug,
        sku: matchedVar?.sku || found.product.sku,
        image: matchedVar?.image?.src || found.product.images?.[0]?.src || '',
        baseUnitPriceUsd: baseUsd,
        unitPrice,
        quantity: qty,
        lineTotal: Math.round(unitPrice * qty * 100) / 100,
        source: found.source === 'woocommerce' ? 'woocommerce' : 'native',
      });
      continue;
    }

    // 2. Fall back to live WooCommerce single-item lookup if configured
    if (getWooEnvConfig()) {
      const detail = await getProductBySlugOrId(String(input.productId));
      if (detail?.product) {
        const matchedVar = vid ? detail.variations.find((v) => v.id === vid) : undefined;
        const basePrice = Number(
          matchedVar?.price || detail.product.price || detail.product.regular_price || 0
        );
        const unitPrice = convertFromBasePrice(basePrice, currency);
        resolvedItems.push({
          productId: detail.product.id,
          variationId: matchedVar?.id || 0,
          name: detail.product.name,
          slug: detail.product.slug,
          sku: matchedVar?.sku || detail.product.sku || '',
          image: matchedVar?.image?.src || detail.product.images?.[0]?.src || '',
          baseUnitPriceUsd: basePrice,
          unitPrice,
          quantity: qty,
          lineTotal: Math.round(unitPrice * qty * 100) / 100,
          source: 'woocommerce',
        });
      }
    }
  }

  const subtotal =
    Math.round(resolvedItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0) * 100) /
    100;

  let appliedCoupon: AppliedCoupon | null = null;
  const cleanCode = (params.couponCode || '').trim();
  if (cleanCode && resolvedItems.length > 0) {
    const couponLineItems = resolvedItems.map((i) => ({
      productId: i.productId,
      price: i.unitPrice,
      quantity: i.quantity,
    }));

    // Check native coupon rules first, then WooCommerce live coupons
    const nativeCoupon = validateDemoCoupon(cleanCode, couponLineItems);
    if (nativeCoupon) {
      // Scale fixed_cart amounts from USD to target currency cleanly
      if (nativeCoupon.discountType === 'fixed_cart') {
        const scaledFixed = convertFromBasePrice(nativeCoupon.amount, currency);
        const disc = Math.min(subtotal, scaledFixed);
        appliedCoupon = {
          ...nativeCoupon,
          amount: scaledFixed,
          discountTotal: Math.round(disc * 100) / 100,
        };
      } else {
        appliedCoupon = nativeCoupon;
      }
    } else if (getWooEnvConfig()) {
      try {
        appliedCoupon = await validateWooCoupon(cleanCode, couponLineItems);
      } catch {
        appliedCoupon = null;
      }
    }
  }

  const discount = appliedCoupon
    ? Math.min(subtotal, Math.round(appliedCoupon.discountTotal * 100) / 100)
    : 0;
  const total = Math.max(0, Math.round((subtotal - discount) * 100) / 100);

  return {
    currency,
    items: resolvedItems,
    subtotal,
    discount,
    shipping: 0,
    total,
    coupon: appliedCoupon,
  };
}
