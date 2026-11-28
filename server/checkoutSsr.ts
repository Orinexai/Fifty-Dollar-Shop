import fs from 'node:fs';
import path from 'node:path';
import {
  convertFromBasePrice,
  formatCurrencyAmount,
  normalizeCurrency,
  type SupportedCurrency,
} from '../src/lib/currency.js';
import { calculateAuthoritativeOrder } from './couponEngine.js';
import { resolveCatalogIdentifier, type ResolvedCatalogObject } from './metaCatalog.js';

export interface ParsedCheckoutQueryItem {
  rawId: string;
  variationId?: number;
  quantity: number;
}

export function parseCheckoutQueryParams(query: Record<string, unknown>): {
  requestedItems: ParsedCheckoutQueryItem[];
  couponCode: string;
  cartOrigin: 'meta' | 'direct';
  currency: SupportedCurrency;
} {
  const requestedItems: ParsedCheckoutQueryItem[] = [];

  const getParam = (key: string): string => {
    const val = query[key];
    if (Array.isArray(val)) return String(val[0] || '').trim();
    return typeof val === 'string' ? val.trim() : '';
  };

  // Format 1: ?products=ID:QTY,ID2:QTY or ?product=ID:QTY
  const multiParam = getParam('products') || getParam('product');
  if (multiParam) {
    for (const part of multiParam.split(',')) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const [idPart, qtyPart] = trimmed.split(':');
      if (idPart) {
        requestedItems.push({
          rawId: idPart.trim(),
          quantity: Math.max(1, Math.min(99, parseInt(qtyPart || '1', 10) || 1)),
        });
      }
    }
  }

  // Format 2: ?add-to-cart=ID&quantity=QTY (& variation_id / qty)
  const addToCartId = getParam('add-to-cart');
  if (addToCartId) {
    const qtyRaw = getParam('quantity') || getParam('qty') || '1';
    const varRaw = getParam('variation_id');
    requestedItems.push({
      rawId: addToCartId,
      variationId: varRaw ? Number(varRaw) || undefined : undefined,
      quantity: Math.max(1, Math.min(99, parseInt(qtyRaw, 10) || 1)),
    });
  }

  const couponCode = getParam('coupon');
  const originRaw = getParam('cart_origin').toLowerCase();
  const cartOrigin: 'meta' | 'direct' =
    originRaw === 'meta' || Boolean(addToCartId || multiParam) ? 'meta' : 'direct';
  const currency = normalizeCurrency(getParam('currency'), 'AUD');

  return { requestedItems, couponCode, cartOrigin, currency };
}

export async function resolveCheckoutQueryState(
  query: Record<string, unknown>,
  siteOrigin?: string
) {
  const parsed = parseCheckoutQueryParams(query);
  const resolvedList: Array<{
    resolved: ResolvedCatalogObject;
    quantity: number;
  }> = [];
  const unresolvedIds: string[] = [];

  for (const item of parsed.requestedItems) {
    const resolved = await resolveCatalogIdentifier(item.rawId, siteOrigin);
    if (resolved.resolved && resolved.productId) {
      resolvedList.push({
        resolved: {
          ...resolved,
          variationId: item.variationId || resolved.variationId,
        },
        quantity: item.quantity,
      });
    } else {
      unresolvedIds.push(item.rawId);
    }
  }

  const math = await calculateAuthoritativeOrder({
    items: resolvedList.map((entry) => ({
      productId: entry.resolved.productId!,
      variationId: entry.resolved.variationId,
      quantity: entry.quantity,
    })),
    currency: parsed.currency,
    couponCode: parsed.couponCode,
  });

  const hydratedItems = resolvedList.map((entry) => {
    const unitPrice = convertFromBasePrice(entry.resolved.priceUsd || 0, parsed.currency);
    const regularPrice = convertFromBasePrice(
      entry.resolved.regularPriceUsd || entry.resolved.priceUsd || 0,
      parsed.currency
    );
    return {
      key: `${entry.resolved.productId}:${entry.resolved.variationId || 0}`,
      productId: entry.resolved.productId!,
      variationId: entry.resolved.variationId,
      name: entry.resolved.name || 'Product',
      slug: entry.resolved.slug || String(entry.resolved.productId),
      sku: entry.resolved.sku || '',
      price: unitPrice,
      basePriceUsd: entry.resolved.priceUsd || 0,
      regularPrice,
      baseRegularPriceUsd: entry.resolved.regularPriceUsd || entry.resolved.priceUsd || 0,
      image: entry.resolved.image || '',
      attributes: entry.resolved.attributes || [],
      quantity: entry.quantity,
      maxStock: entry.resolved.maxStock ?? null,
    };
  });

  return {
    cartOrigin: parsed.cartOrigin,
    currency: parsed.currency,
    items: hydratedItems,
    unresolvedIds,
    coupon: math.coupon,
    subtotal: math.subtotal,
    discount: math.discount,
    shipping: 0 as const,
    total: math.total,
  };
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonScript(obj: unknown): string {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

function loadTemplateHtml(): string {
  const candidates = [
    path.resolve(process.cwd(), 'dist/index.html'),
    path.resolve(process.cwd(), 'index.html'),
  ];
  for (const file of candidates) {
    if (fs.existsSync(file)) {
      return fs.readFileSync(file, 'utf8');
    }
  }
  return `<!doctype html><html lang="en"><head><meta charset="UTF-8" /><title>Checkout</title></head><body><div id="root"></div></body></html>`;
}

export async function renderCheckoutSsrHtml(
  query: Record<string, unknown>,
  siteOrigin?: string
): Promise<string> {
  const state = await resolveCheckoutQueryState(query, siteOrigin);
  let html = loadTemplateHtml();

  const summaryRows = state.items
    .map(
      (i) =>
        `<li>${escapeHtml(i.name)} × ${i.quantity} — ${escapeHtml(
          formatCurrencyAmount(i.price * i.quantity, state.currency, true)
        )}</li>`
    )
    .join('');

  const ssrSummaryMarkup = `
<section id="ssr-checkout-summary" style="display:none" aria-hidden="true" data-currency="${escapeHtml(
    state.currency
  )}" data-cart-origin="${escapeHtml(state.cartOrigin)}">
  <h1>Fifty Dollar Shop Checkout</h1>
  ${
    state.unresolvedIds.length > 0
      ? `<p data-error="unresolved-ids">Unresolved IDs: ${escapeHtml(
          state.unresolvedIds.join(', ')
        )}</p>`
      : ''
  }
  <ul>${summaryRows}</ul>
  <p>Subtotal: ${escapeHtml(formatCurrencyAmount(state.subtotal, state.currency, true))}</p>
  ${
    state.coupon
      ? `<p>Coupon (${escapeHtml(state.coupon.code)}): -${escapeHtml(
          formatCurrencyAmount(state.discount, state.currency, true)
        )}</p>`
      : ''
  }
  <p>Shipping: Free ($0.00)</p>
  <p>Total: ${escapeHtml(formatCurrencyAmount(state.total, state.currency, true))}</p>
</section>
<script id="ssr-checkout-state" type="application/json">${safeJsonScript(state)}</script>`;

  if (html.includes('<div id="root"></div>')) {
    html = html.replace(
      '<div id="root"></div>',
      `<div id="root"></div>${ssrSummaryMarkup}`
    );
  } else {
    html = html.replace('</body>', `${ssrSummaryMarkup}</body>`);
  }

  return html;
}
