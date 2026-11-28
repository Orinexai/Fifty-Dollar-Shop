import crypto from 'node:crypto';
import { wcCache } from './cache.js';
import type {
  AppliedCoupon,
  WCCategory,
  WCCustomer,
  WCGlobalAttribute,
  WCOrder,
  WCPaymentGateway,
  WCProduct,
  WCReview,
  WCShippingMethod,
  WCVariation,
} from '../src/types/woocommerce.js';

export class WooCommerceConfigError extends Error {
  code = 'WOOCOMMERCE_NOT_CONFIGURED';
  status = 503;
  requiredEnvVars = ['WC_STORE_URL', 'WC_CONSUMER_KEY', 'WC_CONSUMER_SECRET'];

  constructor(message = 'WooCommerce API credentials are not configured on the server.') {
    super(message);
    this.name = 'WooCommerceConfigError';
  }
}

export class WooCommerceApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 502, code = 'WOOCOMMERCE_API_ERROR') {
    super(message);
    this.name = 'WooCommerceApiError';
    this.status = status;
    this.code = code;
  }
}

interface WCConfig {
  storeUrl: string;
  consumerKey: string;
  consumerSecret: string;
  primaryCategories: string[];
}

function isBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (lower === '169.254.169.254' || lower === 'metadata.google.internal') {
    return true;
  }
  return false;
}

function getConfig(): WCConfig {
  const rawUrl = (process.env.WOOCOMMERCE_URL || process.env.WC_STORE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const consumerKey = (
    process.env.WOOCOMMERCE_CONSUMER_KEY ||
    process.env.WC_CONSUMER_KEY ||
    ''
  ).trim();
  const consumerSecret = (
    process.env.WOOCOMMERCE_CONSUMER_SECRET ||
    process.env.WC_CONSUMER_SECRET ||
    ''
  ).trim();
  const primaryCategories = (process.env.WC_PRIMARY_CATEGORIES || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (!rawUrl || !consumerKey || !consumerSecret) {
    throw new WooCommerceConfigError();
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new WooCommerceConfigError('WC_STORE_URL must be a valid HTTP or HTTPS URL.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new WooCommerceConfigError('WC_STORE_URL protocol must be http: or https:.');
  }

  if (isBlockedHost(parsed.hostname)) {
    throw new WooCommerceConfigError('WC_STORE_URL points to a disallowed host.');
  }

  return {
    storeUrl: parsed.origin + parsed.pathname.replace(/\/+$/, ''),
    consumerKey,
    consumerSecret,
    primaryCategories,
  };
}

export function isWooCommerceConfigured(): boolean {
  try {
    getConfig();
    return true;
  } catch {
    return false;
  }
}

export function getWooStoreOrigin(): string | null {
  try {
    return getConfig().storeUrl;
  } catch {
    return null;
  }
}

function percentEncode(str: string): string {
  return encodeURIComponent(str).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

function buildOAuth1Params(
  method: string,
  baseUrl: string,
  queryParams: Record<string, string>,
  consumerKey: string,
  consumerSecret: string
): Record<string, string> {
  const oauthParams: Record<string, string> = {
    oauth_consumer_key: consumerKey,
    oauth_nonce: crypto.randomBytes(16).toString('hex'),
    oauth_signature_method: 'HMAC-SHA256',
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_version: '1.0',
  };

  const allParams: Record<string, string> = { ...queryParams, ...oauthParams };
  const sortedKeys = Object.keys(allParams).sort();
  const paramString = sortedKeys
    .map((k) => `${percentEncode(k)}=${percentEncode(allParams[k])}`)
    .join('&');

  const signatureBase = [
    method.toUpperCase(),
    percentEncode(baseUrl),
    percentEncode(paramString),
  ].join('&');

  const signingKey = `${percentEncode(consumerSecret)}&`;
  const signature = crypto
    .createHmac('sha256', signingKey)
    .update(signatureBase)
    .digest('base64');

  return {
    ...oauthParams,
    oauth_signature: signature,
  };
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  params?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
}

export async function wcFetch<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<{ data: T; headers: Headers }> {
  const cfg = getConfig();
  const method = options.method || 'GET';
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const baseUrl = `${cfg.storeUrl}/wp-json/wc/v3${cleanEndpoint}`;

  const queryParams: Record<string, string> = {};
  if (options.params) {
    for (const [key, val] of Object.entries(options.params)) {
      if (val !== undefined && val !== '') {
        queryParams[key] = String(val);
      }
    }
  }

  const url = new URL(baseUrl);
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': 'Veron-Storefront/1.0',
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (url.protocol === 'https:') {
    const basicToken = Buffer.from(`${cfg.consumerKey}:${cfg.consumerSecret}`).toString('base64');
    headers['Authorization'] = `Basic ${basicToken}`;
    for (const [k, v] of Object.entries(queryParams)) {
      url.searchParams.set(k, v);
    }
  } else {
    const oauthParams = buildOAuth1Params(
      method,
      baseUrl,
      queryParams,
      cfg.consumerKey,
      cfg.consumerSecret
    );
    const merged = { ...queryParams, ...oauthParams };
    for (const [k, v] of Object.entries(merged)) {
      url.searchParams.set(k, v);
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);

  try {
    const res = await fetch(url.toString(), {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    const text = await res.text();
    let parsed: unknown = null;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = { message: text };
      }
    }

    if (!res.ok) {
      const errObj = (parsed && typeof parsed === 'object' ? parsed : {}) as {
        message?: string;
        code?: string;
      };
      throw new WooCommerceApiError(
        errObj.message || `WooCommerce API returned HTTP ${res.status}`,
        res.status >= 400 && res.status < 600 ? res.status : 502,
        errObj.code || 'WOOCOMMERCE_API_ERROR'
      );
    }

    return { data: parsed as T, headers: res.headers };
  } catch (err) {
    if (err instanceof WooCommerceApiError || err instanceof WooCommerceConfigError) {
      throw err;
    }
    if ((err as Error)?.name === 'AbortError') {
      throw new WooCommerceApiError('WooCommerce API request timed out.', 504, 'WC_TIMEOUT');
    }
    throw new WooCommerceApiError(
      `Failed to connect to WooCommerce store: ${(err as Error)?.message || 'Network error'}`,
      502,
      'WC_CONNECTION_ERROR'
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function getStoreMeta(): Promise<{ currency: string; currencySymbol: string }> {
  return wcCache.getOrFetch(
    'wc:meta',
    async () => {
      try {
        const { data } = await wcFetch<Array<{ id: string; value: string }>>(
          '/settings/general'
        );
        const currency = data.find((s) => s.id === 'woocommerce_currency')?.value || 'USD';
        const symbols: Record<string, string> = {
          USD: '$',
          EUR: '€',
          GBP: '£',
          CAD: 'CA$',
          AUD: 'A$',
          JPY: '¥',
          INR: '₹',
          AED: 'AED ',
        };
        return {
          currency,
          currencySymbol: symbols[currency] || `${currency} `,
        };
      } catch {
        return { currency: 'USD', currencySymbol: '$' };
      }
    },
    300_000,
    600_000
  );
}

export async function getPrimaryCategories(): Promise<WCCategory[]> {
  const cfg = getConfig();
  const cacheKey = `wc:categories:primary:${cfg.primaryCategories.join(',')}`;

  return wcCache.getOrFetch(
    cacheKey,
    async () => {
      const { data } = await wcFetch<WCCategory[]>('/products/categories', {
        params: {
          per_page: 50,
          hide_empty: false,
          orderby: 'menu_order',
          order: 'asc',
        },
      });

      const nonUncategorized = data.filter(
        (c) => c.slug !== 'uncategorized' && c.name.toLowerCase() !== 'uncategorized'
      );

      if (cfg.primaryCategories.length > 0) {
        const bySlug = new Map(nonUncategorized.map((c) => [c.slug.toLowerCase(), c]));
        const selected = cfg.primaryCategories
          .map((s) => bySlug.get(s.toLowerCase()))
          .filter((c): c is WCCategory => Boolean(c));
        if (selected.length > 0) {
          return selected.slice(0, 3);
        }
      }

      const topLevel = nonUncategorized.filter((c) => c.parent === 0);
      const pool = topLevel.length >= 3 ? topLevel : nonUncategorized;
      return pool.slice(0, 3);
    },
    120_000,
    300_000
  );
}

export async function getCategoryBySlug(slug: string): Promise<WCCategory | null> {
  return wcCache.getOrFetch(
    `wc:category:slug:${slug}`,
    async () => {
      const { data } = await wcFetch<WCCategory[]>('/products/categories', {
        params: { slug },
      });
      return data[0] || null;
    },
    120_000,
    300_000
  );
}

export interface ProductQueryParams {
  page?: number;
  perPage?: number;
  category?: string;
  search?: string;
  minPrice?: string;
  maxPrice?: string;
  stockStatus?: string;
  onSale?: boolean;
  featured?: boolean;
  sort?: string;
  attribute?: string;
  attributeTerm?: string;
}

function mapSortParam(sort?: string): { orderby: string; order: string } {
  switch (sort) {
    case 'popularity':
      return { orderby: 'popularity', order: 'desc' };
    case 'price_asc':
      return { orderby: 'price', order: 'asc' };
    case 'price_desc':
      return { orderby: 'price', order: 'desc' };
    case 'rating':
      return { orderby: 'rating', order: 'desc' };
    case 'latest':
    default:
      return { orderby: 'date', order: 'desc' };
  }
}

export async function getProducts(query: ProductQueryParams = {}): Promise<{
  products: WCProduct[];
  total: number;
  totalPages: number;
  page: number;
  perPage: number;
}> {
  const page = Math.max(1, Number(query.page) || 1);
  const perPage = Math.min(48, Math.max(1, Number(query.perPage) || 12));
  const { orderby, order } = mapSortParam(query.sort);

  let categoryId = query.category;
  if (categoryId && !/^\d+$/.test(categoryId)) {
    const cat = await getCategoryBySlug(categoryId);
    if (!cat) {
      return { products: [], total: 0, totalPages: 0, page, perPage };
    }
    categoryId = String(cat.id);
  }

  const cacheKey = `wc:products:${JSON.stringify({
    page,
    perPage,
    categoryId,
    search: query.search,
    minPrice: query.minPrice,
    maxPrice: query.maxPrice,
    stockStatus: query.stockStatus,
    onSale: query.onSale,
    featured: query.featured,
    orderby,
    order,
    attribute: query.attribute,
    attributeTerm: query.attributeTerm,
  })}`;

  return wcCache.getOrFetch(
    cacheKey,
    async () => {
      const params: Record<string, string | number | boolean | undefined> = {
        status: 'publish',
        page,
        per_page: perPage,
        orderby,
        order,
        category: categoryId,
        search: query.search,
        min_price: query.minPrice,
        max_price: query.maxPrice,
        stock_status: query.stockStatus,
        on_sale: query.onSale ? 'true' : undefined,
        featured: query.featured ? 'true' : undefined,
        attribute: query.attribute,
        attribute_term: query.attributeTerm,
      };

      const { data, headers } = await wcFetch<WCProduct[]>('/products', { params });
      const total = Number(headers.get('x-wp-total') || data.length);
      const totalPages = Number(headers.get('x-wp-totalpages') || Math.ceil(total / perPage));

      return {
        products: data,
        total,
        totalPages,
        page,
        perPage,
      };
    },
    45_000,
    180_000
  );
}

export async function getProductBySlugOrId(slugOrId: string): Promise<{
  product: WCProduct;
  variations: WCVariation[];
  reviews: WCReview[];
  relatedProducts: WCProduct[];
} | null> {
  return wcCache.getOrFetch(
    `wc:product:detail:${slugOrId}`,
    async () => {
      let product: WCProduct | undefined;

      if (/^\d+$/.test(slugOrId)) {
        const { data } = await wcFetch<WCProduct>(`/products/${slugOrId}`);
        product = data;
      } else {
        const { data } = await wcFetch<WCProduct[]>('/products', {
          params: { slug: slugOrId, status: 'publish' },
        });
        product = data[0];
      }

      if (!product) {
        return null;
      }

      const [variationsRes, reviewsRes, relatedRes] = await Promise.all([
        product.type === 'variable'
          ? wcFetch<WCVariation[]>(`/products/${product.id}/variations`, {
              params: { per_page: 100 },
            }).catch(() => ({ data: [] as WCVariation[] }))
          : Promise.resolve({ data: [] as WCVariation[] }),
        wcFetch<WCReview[]>('/products/reviews', {
          params: { product: product.id, status: 'approved', per_page: 25 },
        }).catch(() => ({ data: [] as WCReview[] })),
        product.related_ids && product.related_ids.length > 0
          ? wcFetch<WCProduct[]>('/products', {
              params: {
                include: product.related_ids.slice(0, 4).join(','),
                status: 'publish',
              },
            }).catch(() => ({ data: [] as WCProduct[] }))
          : Promise.resolve({ data: [] as WCProduct[] }),
      ]);

      return {
        product,
        variations: variationsRes.data,
        reviews: reviewsRes.data,
        relatedProducts: relatedRes.data,
      };
    },
    45_000,
    180_000
  );
}

export async function createProductReview(input: {
  productId: number;
  reviewer: string;
  reviewerEmail: string;
  review: string;
  rating: number;
}): Promise<WCReview> {
  const { data } = await wcFetch<WCReview>('/products/reviews', {
    method: 'POST',
    body: {
      product_id: input.productId,
      reviewer: input.reviewer,
      reviewer_email: input.reviewerEmail,
      review: input.review,
      rating: input.rating,
    },
  });
  wcCache.invalidatePrefix(`wc:product:detail:`);
  return data;
}

export async function getAttributesWithTerms(): Promise<WCGlobalAttribute[]> {
  return wcCache.getOrFetch(
    'wc:attributes:all',
    async () => {
      const { data: attrs } = await wcFetch<
        Array<{
          id: number;
          name: string;
          slug: string;
          type: string;
          order_by: string;
          has_archives: boolean;
        }>
      >('/products/attributes');

      const withTerms = await Promise.all(
        attrs.slice(0, 6).map(async (attr) => {
          const { data: terms } = await wcFetch<
            Array<{ id: number; name: string; slug: string; count: number }>
          >(`/products/attributes/${attr.id}/terms`, {
            params: { per_page: 50, hide_empty: true },
          }).catch(() => ({ data: [] }));
          return {
            ...attr,
            terms,
          };
        })
      );

      return withTerms.filter((a) => a.terms.length > 0);
    },
    180_000,
    600_000
  );
}

export async function searchCatalog(query: string): Promise<{
  products: WCProduct[];
  categories: WCCategory[];
}> {
  const q = query.trim();
  if (!q) {
    return { products: [], categories: [] };
  }

  const [productsRes, categories] = await Promise.all([
    getProducts({ search: q, perPage: 8 }),
    getPrimaryCategories(),
  ]);

  const lowerQ = q.toLowerCase();
  const matchedCategories = categories.filter(
    (c) =>
      c.name.toLowerCase().includes(lowerQ) ||
      c.description.toLowerCase().includes(lowerQ)
  );

  // If primary text search returns few results, also include products from matching category
  let combinedProducts = productsRes.products;
  if (combinedProducts.length < 4 && matchedCategories.length > 0) {
    const catProducts = await getProducts({
      category: String(matchedCategories[0].id),
      perPage: 6,
    });
    const seen = new Set(combinedProducts.map((p) => p.id));
    for (const p of catProducts.products) {
      if (!seen.has(p.id)) {
        combinedProducts.push(p);
        seen.add(p.id);
      }
    }
  }

  return {
    products: combinedProducts.slice(0, 8),
    categories: matchedCategories,
  };
}

interface RawCoupon {
  id: number;
  code: string;
  amount: string;
  discount_type: 'percent' | 'fixed_cart' | 'fixed_product';
  description: string;
  date_expires: string | null;
  usage_count: number;
  usage_limit: number | null;
  minimum_amount: string;
  maximum_amount: string;
  product_ids: number[];
  excluded_product_ids: number[];
}

export async function validateCoupon(
  code: string,
  items: Array<{ productId: number; price: number; quantity: number }>
): Promise<AppliedCoupon> {
  const cleanCode = code.trim().toLowerCase();
  if (!cleanCode) {
    throw new WooCommerceApiError('Please enter a coupon code.', 400, 'INVALID_COUPON');
  }

  const { data } = await wcFetch<RawCoupon[]>('/coupons', {
    params: { code: cleanCode },
  });

  const coupon = data[0];
  if (!coupon) {
    throw new WooCommerceApiError('Coupon code not found.', 404, 'COUPON_NOT_FOUND');
  }

  if (coupon.date_expires && new Date(coupon.date_expires).getTime() < Date.now()) {
    throw new WooCommerceApiError('This coupon has expired.', 400, 'COUPON_EXPIRED');
  }

  if (coupon.usage_limit !== null && coupon.usage_count >= coupon.usage_limit) {
    throw new WooCommerceApiError('This coupon has reached its usage limit.', 400, 'COUPON_LIMIT');
  }

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const minAmt = Number(coupon.minimum_amount || 0);
  const maxAmt = Number(coupon.maximum_amount || 0);

  if (minAmt > 0 && subtotal < minAmt) {
    throw new WooCommerceApiError(
      `Minimum spend of ${minAmt.toFixed(2)} is required for this coupon.`,
      400,
      'COUPON_MIN_SPEND'
    );
  }

  if (maxAmt > 0 && subtotal > maxAmt) {
    throw new WooCommerceApiError(
      `Maximum spend of ${maxAmt.toFixed(2)} exceeded for this coupon.`,
      400,
      'COUPON_MAX_SPEND'
    );
  }

  const amount = Number(coupon.amount || 0);
  let discountTotal = 0;

  const eligibleItems = items.filter((item) => {
    if (coupon.excluded_product_ids.includes(item.productId)) return false;
    if (coupon.product_ids.length > 0 && !coupon.product_ids.includes(item.productId)) return false;
    return true;
  });

  if (eligibleItems.length === 0) {
    throw new WooCommerceApiError('This coupon does not apply to items in your cart.', 400, 'COUPON_INELIGIBLE');
  }

  const eligibleSubtotal = eligibleItems.reduce((sum, i) => sum + i.price * i.quantity, 0);

  if (coupon.discount_type === 'percent') {
    discountTotal = (eligibleSubtotal * amount) / 100;
  } else if (coupon.discount_type === 'fixed_product') {
    const qty = eligibleItems.reduce((sum, i) => sum + i.quantity, 0);
    discountTotal = Math.min(eligibleSubtotal, amount * qty);
  } else {
    discountTotal = Math.min(subtotal, amount);
  }

  return {
    code: coupon.code,
    discountType: coupon.discount_type,
    amount,
    discountTotal: Number(discountTotal.toFixed(2)),
    description: coupon.description || '',
  };
}

export async function getShippingMethods(): Promise<WCShippingMethod[]> {
  return wcCache.getOrFetch(
    'wc:shipping:methods',
    async () => {
      try {
        const { data: zones } = await wcFetch<Array<{ id: number; name: string }>>('/shipping/zones');
        const methods: WCShippingMethod[] = [];

        for (const zone of zones.slice(0, 5)) {
          const { data: zoneMethods } = await wcFetch<
            Array<{
              instance_id: number;
              title: string;
              method_id: string;
              method_title: string;
              method_description: string;
              enabled: boolean;
              settings?: Record<string, { value?: string }>;
            }>
          >(`/shipping/zones/${zone.id}/methods`).catch(() => ({ data: [] }));

          for (const m of zoneMethods) {
            if (!m.enabled) continue;
            const cost = Number(m.settings?.cost?.value || 0);
            const minAmount = m.settings?.min_amount?.value
              ? Number(m.settings.min_amount.value)
              : undefined;
            methods.push({
              id: `${m.method_id}:${m.instance_id}`,
              instanceId: m.instance_id,
              methodId: m.method_id,
              title: m.title || m.method_title,
              description: m.method_description || '',
              cost: Number.isFinite(cost) ? cost : 0,
              minAmount,
              requires: m.settings?.requires?.value,
              zoneName: zone.name,
            });
          }
        }
        return methods;
      } catch {
        return [];
      }
    },
    300_000,
    600_000
  );
}

export async function getPaymentGateways(): Promise<WCPaymentGateway[]> {
  return wcCache.getOrFetch(
    'wc:payment:gateways',
    async () => {
      const { data } = await wcFetch<WCPaymentGateway[]>('/payment_gateways');
      return data
        .filter((g) => g.enabled)
        .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
    },
    300_000,
    600_000
  );
}

export interface CreateOrderInput {
  customerId?: number;
  billing: {
    first_name: string;
    last_name: string;
    company?: string;
    address_1: string;
    address_2?: string;
    city: string;
    state: string;
    postcode: string;
    country: string;
    email: string;
    phone: string;
  };
  shipping: {
    first_name: string;
    last_name: string;
    company?: string;
    address_1: string;
    address_2?: string;
    city: string;
    state: string;
    postcode: string;
    country: string;
  };
  lineItems: Array<{
    product_id: number;
    variation_id?: number;
    quantity: number;
  }>;
  shippingLine?: {
    method_id: string;
    method_title: string;
    total: string;
  };
  couponCode?: string;
  paymentMethod: string;
  paymentMethodTitle: string;
  customerNote?: string;
}

export async function createOrder(input: CreateOrderInput): Promise<WCOrder> {
  const payload: Record<string, unknown> = {
    payment_method: input.paymentMethod,
    payment_method_title: input.paymentMethodTitle,
    set_paid: false,
    customer_id: input.customerId || 0,
    billing: input.billing,
    shipping: input.shipping,
    line_items: input.lineItems.map((item) => ({
      product_id: item.product_id,
      ...(item.variation_id ? { variation_id: item.variation_id } : {}),
      quantity: item.quantity,
    })),
    customer_note: input.customerNote || '',
  };

  if (input.shippingLine) {
    payload.shipping_lines = [input.shippingLine];
  }

  if (input.couponCode) {
    payload.coupon_lines = [{ code: input.couponCode }];
  }

  const { data } = await wcFetch<WCOrder>('/orders', {
    method: 'POST',
    body: payload,
  });

  // Invalidate product caches because stock may have changed
  wcCache.invalidatePrefix('wc:product');
  wcCache.invalidatePrefix('wc:products');

  return data;
}

export async function findCustomerByEmail(email: string): Promise<WCCustomer | null> {
  const { data } = await wcFetch<WCCustomer[]>('/customers', {
    params: { email: email.trim().toLowerCase(), role: 'all' },
  });
  return data[0] || null;
}

export async function getCustomerById(id: number): Promise<WCCustomer> {
  const { data } = await wcFetch<WCCustomer>(`/customers/${id}`);
  return data;
}

export async function createWooCommerceCustomer(input: {
  email: string;
  firstName: string;
  lastName: string;
  password: string;
}): Promise<WCCustomer> {
  const username =
    input.email.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '') +
    '_' +
    crypto.randomBytes(2).toString('hex');

  const { data } = await wcFetch<WCCustomer>('/customers', {
    method: 'POST',
    body: {
      email: input.email.trim().toLowerCase(),
      first_name: input.firstName.trim(),
      last_name: input.lastName.trim(),
      username,
      password: input.password,
    },
  });
  return data;
}

export async function updateWooCommerceCustomer(
  id: number,
  updates: Partial<{
    first_name: string;
    last_name: string;
    password: string;
    billing: Record<string, string>;
    shipping: Record<string, string>;
  }>
): Promise<WCCustomer> {
  const { data } = await wcFetch<WCCustomer>(`/customers/${id}`, {
    method: 'PUT',
    body: updates,
  });
  return data;
}

export async function getCustomerOrders(customerId: number): Promise<WCOrder[]> {
  const { data } = await wcFetch<WCOrder[]>('/orders', {
    params: { customer: customerId, per_page: 25, orderby: 'date', order: 'desc' },
  });
  return data;
}

export async function getOrderById(orderId: number): Promise<WCOrder> {
  const { data } = await wcFetch<WCOrder>(`/orders/${orderId}`);
  return data;
}

export async function tryWpJwtLogin(
  usernameOrEmail: string,
  password: string
): Promise<{ token: string; user_email: string } | null> {
  if (process.env.WP_JWT_AUTH_ENABLED !== 'true') {
    return null;
  }
  const cfg = getConfig();
  const res = await fetch(`${cfg.storeUrl}/wp-json/jwt-auth/v1/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: usernameOrEmail, password }),
  });
  if (!res.ok) {
    return null;
  }
  return (await res.json()) as { token: string; user_email: string };
}

export async function proxyWooCommerceRequest(params: {
  method: string;
  subPath: string;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  cartToken?: string;
}): Promise<{ status: number; data: unknown; headers: Record<string, string> }> {
  const cfg = getConfig();
  const cleanSubPath = params.subPath.replace(/^\/+/, '');
  if (!cleanSubPath || cleanSubPath.includes('..') || cleanSubPath.includes('\\')) {
    throw new WooCommerceApiError('Invalid WooCommerce proxy path.', 400, 'INVALID_PATH');
  }

  const isStoreApi = cleanSubPath.startsWith('store/') || cleanSubPath.startsWith('wc/store/');
  const normalizedEndpoint = isStoreApi
    ? `/wp-json/${cleanSubPath.startsWith('wc/') ? cleanSubPath : `wc/${cleanSubPath}`}`
    : `/wp-json/wc/v3/${cleanSubPath.replace(/^wc\/v3\//, '')}`;

  const url = new URL(`${cfg.storeUrl}${normalizedEndpoint}`);
  const queryRecord: Record<string, string> = {};
  for (const [k, v] of Object.entries(params.query || {})) {
    if (v !== undefined && v !== '') {
      queryRecord[k] = String(v);
      url.searchParams.set(k, String(v));
    }
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': 'FiftyDollarShop-Storefront/1.0',
  };

  if (isStoreApi) {
    if (params.cartToken) {
      headers['Cart-Token'] = params.cartToken;
    }
  } else if (url.protocol === 'https:') {
    const basic = Buffer.from(`${cfg.consumerKey}:${cfg.consumerSecret}`).toString('base64');
    headers.Authorization = `Basic ${basic}`;
  } else {
    const oauthParams = buildOAuth1Params(
      params.method.toUpperCase(),
      url.origin + url.pathname,
      queryRecord,
      cfg.consumerKey,
      cfg.consumerSecret
    );
    for (const [k, v] of Object.entries(oauthParams)) {
      url.searchParams.set(k, v);
    }
  }

  const upperMethod = params.method.toUpperCase();
  const hasBody = !['GET', 'HEAD'].includes(upperMethod) && params.body !== undefined;
  if (hasBody) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url.toString(), {
    method: upperMethod,
    headers,
    body: hasBody ? JSON.stringify(params.body) : undefined,
  });

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { raw: text };
    }
  }

  const outHeaders: Record<string, string> = {};
  const total = res.headers.get('x-wp-total');
  const totalPages = res.headers.get('x-wp-totalpages');
  const cartTokenOut = res.headers.get('cart-token');
  if (total) outHeaders['x-wp-total'] = total;
  if (totalPages) outHeaders['x-wp-totalpages'] = totalPages;
  if (cartTokenOut) outHeaders['cart-token'] = cartTokenOut;

  return { status: res.status, data: parsed, headers: outHeaders };
}

export async function getAllAdminWooProducts(limitPages = 3): Promise<WCProduct[]> {
  const all: WCProduct[] = [];
  for (let page = 1; page <= limitPages; page += 1) {
    const { data, headers } = await wcFetch<WCProduct[]>('/products', {
      params: {
        per_page: 100,
        page,
        status: 'any',
        orderby: 'date',
        order: 'desc',
      },
    });
    if (!Array.isArray(data) || data.length === 0) break;
    all.push(...data);
    const totalPages = Number(headers.get('x-wp-totalpages') || 1);
    if (page >= totalPages) break;
  }
  return all;
}

export async function updateWooProduct(
  id: number,
  updates: Record<string, unknown>
): Promise<WCProduct> {
  const { data } = await wcFetch<WCProduct>(`/products/${id}`, {
    method: 'PUT',
    body: updates,
  });
  wcCache.invalidatePrefix('wc:product');
  wcCache.invalidatePrefix('wc:products');
  wcCache.invalidatePrefix('wc:categories');
  return data;
}

export async function deleteWooProduct(id: number): Promise<WCProduct> {
  const { data } = await wcFetch<WCProduct>(`/products/${id}`, {
    method: 'DELETE',
    params: { force: true },
  });
  wcCache.invalidatePrefix('wc:product');
  wcCache.invalidatePrefix('wc:products');
  wcCache.invalidatePrefix('wc:categories');
  return data;
}

export async function createWooProduct(payload: Record<string, unknown>): Promise<WCProduct> {
  const { data } = await wcFetch<WCProduct>('/products', {
    method: 'POST',
    body: payload,
  });
  wcCache.invalidatePrefix('wc:product');
  wcCache.invalidatePrefix('wc:products');
  wcCache.invalidatePrefix('wc:categories');
  return data;
}

export async function getAdminWooOrders(perPage = 50): Promise<WCOrder[]> {
  const { data } = await wcFetch<WCOrder[]>('/orders', {
    params: {
      per_page: perPage,
      orderby: 'date',
      order: 'desc',
    },
  });
  return Array.isArray(data) ? data : [];
}

export async function updateWooOrder(
  id: number,
  updates: Record<string, unknown>
): Promise<WCOrder> {
  const { data } = await wcFetch<WCOrder>(`/orders/${id}`, {
    method: 'PUT',
    body: updates,
  });
  return data;
}

export async function deleteWooOrder(id: number): Promise<WCOrder> {
  const { data } = await wcFetch<WCOrder>(`/orders/${id}`, {
    method: 'DELETE',
    params: { force: true },
  });
  return data;
}



