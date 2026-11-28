import type {
  AdminOrderRecord,
  AdminOrdersResponse,
  AdminOrderUpdateInput,
  AdminProductItem,
  AdminProductsResponse,
  AdminProductUpdateInput,
  AdminSessionResponse,
  AdminSettingsResponse,
  AppliedCoupon,
  CheckoutResolveResponse,
  MetaBulkSyncResponse,
  MetaImportItemInput,
  MetaImportResponse,
  MetaRemoveResponse,
  MetaResolveResponse,
  MetaSyncResponse,
  ProductDetailResponse,
  ProductsListResponse,
  PublicStoreConfigResponse,
  SocialLinksConfig,
  StoreBootstrapResponse,
  StoreHealthResponse,
  StoreSettingsConfig,
  WCCategory,
  WCCustomer,
  WCGlobalAttribute,
  WCOrder,
  WCPaymentGateway,
  WCProduct,
  WCReview,
  WCShippingMethod,
} from '../types/woocommerce';

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...(init.headers as Record<string, string> | undefined),
  };

  if (init.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(path, {
    ...init,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!res.ok) {
    const err = (data && typeof data === 'object' ? data : {}) as {
      error?: string;
      message?: string;
      code?: string;
    };
    throw new ApiError(
      err.error || err.message || `Request failed with status ${res.status}`,
      res.status,
      err.code
    );
  }

  return data as T;
}

export const wcApi = {
  getHealth: () => request<StoreHealthResponse>('/api/wc/health'),

  getBootstrap: () => request<StoreBootstrapResponse>('/api/wc/bootstrap'),

  getCategories: () =>
    request<{ configured: boolean; categories: WCCategory[] }>('/api/wc/categories'),

  getCategoryBySlug: (slug: string) =>
    request<{ configured: boolean; category: WCCategory | null }>(
      `/api/wc/categories/${encodeURIComponent(slug)}`
    ),

  getProducts: (params: {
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
  }) => {
    const qs = new URLSearchParams();
    if (params.page) qs.set('page', String(params.page));
    if (params.perPage) qs.set('per_page', String(params.perPage));
    if (params.category) qs.set('category', params.category);
    if (params.search) qs.set('search', params.search);
    if (params.minPrice) qs.set('min_price', params.minPrice);
    if (params.maxPrice) qs.set('max_price', params.maxPrice);
    if (params.stockStatus) qs.set('stock_status', params.stockStatus);
    if (params.onSale) qs.set('on_sale', 'true');
    if (params.featured) qs.set('featured', 'true');
    if (params.sort) qs.set('sort', params.sort);
    if (params.attribute) qs.set('attribute', params.attribute);
    if (params.attributeTerm) qs.set('attribute_term', params.attributeTerm);
    return request<ProductsListResponse>(`/api/wc/products?${qs.toString()}`);
  },

  getProductDetail: (slugOrId: string) =>
    request<ProductDetailResponse>(`/api/wc/products/${encodeURIComponent(slugOrId)}`),

  submitReview: (
    productId: number,
    payload: { reviewer: string; reviewerEmail: string; review: string; rating: number }
  ) =>
    request<{ review: WCReview }>(`/api/wc/products/${productId}/reviews`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAttributes: () =>
    request<{ configured: boolean; attributes: WCGlobalAttribute[] }>('/api/wc/attributes'),

  searchCatalog: (q: string) =>
    request<{ configured: boolean; products: WCProduct[]; categories: WCCategory[] }>(
      `/api/wc/search?q=${encodeURIComponent(q)}`
    ),

  validateCoupon: (
    code: string,
    items: Array<{ productId: number; price: number; quantity: number }>
  ) =>
    request<{ coupon: AppliedCoupon }>('/api/wc/coupons/validate', {
      method: 'POST',
      body: JSON.stringify({ code, items }),
    }),

  getCheckoutOptions: () =>
    request<{
      configured: boolean;
      shippingMethods: WCShippingMethod[];
      paymentGateways: WCPaymentGateway[];
    }>('/api/wc/checkout/options'),

  createOrder: (payload: {
    billing: Record<string, string>;
    shipping: Record<string, string>;
    lineItems: Array<{ productId: number; variationId?: number; quantity: number }>;
    shippingLine?: { method_id: string; method_title: string; total: string };
    couponCode?: string;
    paymentMethod: string;
    paymentMethodTitle: string;
    customerNote?: string;
    currency?: string;
  }) =>
    request<{ order: WCOrder }>('/api/wc/checkout', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  revalidateCache: () =>
    request<{ revalidated: boolean }>('/api/wc/revalidate', { method: 'POST' }),

  subscribeNewsletter: (email: string) =>
    request<{ subscribed: boolean; email: string }>('/api/newsletter', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
};

export const authApi = {
  getMe: () => request<{ authenticated: boolean; user: WCCustomer | null }>('/api/auth/me'),

  login: (email: string, password: string) =>
    request<{ authenticated: boolean; user: WCCustomer }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (payload: { email: string; password: string; firstName: string; lastName: string }) =>
    request<{ authenticated: boolean; user: WCCustomer }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  forgotPassword: (email: string) =>
    request<{ message: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  resetPassword: (payload: { email: string; token: string; newPassword: string }) =>
    request<{ message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () =>
    request<{ authenticated: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),

  getProfile: () => request<{ user: WCCustomer }>('/api/account/profile'),

  updateProfile: (payload: {
    first_name: string;
    last_name: string;
    billing?: Record<string, string>;
    shipping?: Record<string, string>;
  }) =>
    request<{ user: WCCustomer }>('/api/account/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getOrders: () => request<{ orders: WCOrder[] }>('/api/account/orders'),

  getOrderById: (id: number) => request<{ order: WCOrder }>(`/api/account/orders/${id}`),
};

export const checkoutApi = {
  resolveUrl: (searchString: string) => {
    const clean = searchString.startsWith('?') ? searchString : `?${searchString}`;
    return request<CheckoutResolveResponse>(`/api/checkout-resolve${clean}`);
  },
};

export const adminApi = {
  loginSession: (secret: string) =>
    request<AdminSessionResponse>('/api/admin-session', {
      method: 'POST',
      body: JSON.stringify({ secret }),
    }),

  checkSession: (token: string) =>
    request<{ authenticated: boolean; expiresAt?: string }>('/api/admin-session', {
      headers: { Authorization: `Bearer ${token}` },
    }),

  syncMetaProduct: (
    token: string,
    payload: { productId?: number | string; currency?: string }
  ) =>
    request<MetaSyncResponse>('/api/meta/sync-product', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    }),

  removeMetaProduct: (
    token: string,
    payload: { retailerIds?: string[]; productId?: number | string }
  ) =>
    request<MetaRemoveResponse>('/api/meta/remove-product', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    }),

  resolveMetaIds: (token: string, ids: string[]) =>
    request<MetaResolveResponse>('/api/meta/resolve-ids', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ ids }),
    }),

  getProducts: (token: string) =>
    request<AdminProductsResponse>('/api/admin/products', {
      headers: { Authorization: `Bearer ${token}` },
    }),

  updateProduct: (token: string, id: number, patch: AdminProductUpdateInput) =>
    request<{ product: AdminProductItem }>(`/api/admin/products/${id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(patch),
    }),

  deleteProduct: (token: string, id: number) =>
    request<{ deleted: boolean; deletedId: number; removedMetaRetailerIds: string[] }>(
      `/api/admin/products/${id}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }
    ),

  syncAllMeta: (
    token: string,
    payload: { currency?: string; includeHidden?: boolean; productIds?: number[] }
  ) =>
    request<MetaBulkSyncResponse>('/api/meta/sync-all', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    }),

  importFromMeta: (
    token: string,
    payload: { items?: MetaImportItemInput[]; catalogId?: string; pushToWoo?: boolean }
  ) =>
    request<MetaImportResponse>('/api/meta/import-from-meta', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    }),

  resetCatalog: (token: string) =>
    request<AdminProductsResponse>('/api/admin/catalog/reset', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }),

  syncWooCommerce: (token: string) =>
    request<{
      configured: boolean;
      connected: boolean;
      syncedAt?: string | null;
      storeUrl?: string | null;
      syncedCount: number;
      categoriesCount?: number;
      inventoryCount?: number;
      error?: string;
      catalog: AdminProductsResponse;
    }>('/api/admin/wc-sync', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }),

  getOrders: (token: string) =>
    request<AdminOrdersResponse>('/api/admin/orders', {
      headers: { Authorization: `Bearer ${token}` },
    }),

  updateOrder: (token: string, id: number, patch: AdminOrderUpdateInput) =>
    request<{ order: AdminOrderRecord }>(`/api/admin/orders/${id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(patch),
    }),

  deleteOrder: (token: string, id: number) =>
    request<{ deleted: boolean; deletedId: number }>(`/api/admin/orders/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }),

  restoreDemoOrders: (token: string) =>
    request<AdminOrdersResponse>('/api/admin/orders/restore-demo', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }),

  getSocialLinks: (token: string) =>
    request<{ socialConfig: SocialLinksConfig }>('/api/admin/social-links', {
      headers: { Authorization: `Bearer ${token}` },
    }),

  updateSocialLinks: (token: string, patch: Partial<SocialLinksConfig>) =>
    request<{ socialConfig: SocialLinksConfig }>('/api/admin/social-links', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(patch),
    }),

  resetSocialLinks: (token: string) =>
    request<{ socialConfig: SocialLinksConfig }>('/api/admin/social-links/reset', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }),

  getSettings: (token: string) =>
    request<AdminSettingsResponse>('/api/admin/settings', {
      headers: { Authorization: `Bearer ${token}` },
    }),

  updateSettings: (token: string, patch: Partial<StoreSettingsConfig>) =>
    request<AdminSettingsResponse>('/api/admin/settings', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(patch),
    }),
};

export const storeApi = {
  getConfig: () => request<PublicStoreConfigResponse>('/api/store-config'),
};

