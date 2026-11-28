export interface WCImage {
  id: number;
  src: string;
  name: string;
  alt: string;
}

export interface WCCategory {
  id: number;
  name: string;
  slug: string;
  parent: number;
  description: string;
  display: string;
  image: WCImage | null;
  menu_order: number;
  count: number;
}

export interface WCAttribute {
  id: number;
  name: string;
  slug?: string;
  position: number;
  visible: boolean;
  variation: boolean;
  options: string[];
}

export interface WCGlobalAttribute {
  id: number;
  name: string;
  slug: string;
  type: string;
  order_by: string;
  has_archives: boolean;
  terms: Array<{
    id: number;
    name: string;
    slug: string;
    count: number;
  }>;
}

export interface WCVariationAttribute {
  id: number;
  name: string;
  option: string;
}

export interface WCVariation {
  id: number;
  sku: string;
  price: string;
  regular_price: string;
  sale_price: string;
  on_sale: boolean;
  stock_status: 'instock' | 'outofstock' | 'onbackorder';
  stock_quantity: number | null;
  manage_stock: boolean;
  image: WCImage | null;
  attributes: WCVariationAttribute[];
  description: string;
}

export interface WCProduct {
  id: number;
  name: string;
  slug: string;
  permalink: string;
  type: 'simple' | 'variable' | 'grouped' | 'external';
  status: string;
  featured: boolean;
  description: string;
  short_description: string;
  sku: string;
  price: string;
  regular_price: string;
  sale_price: string;
  on_sale: boolean;
  purchasable: boolean;
  total_sales: number;
  stock_status: 'instock' | 'outofstock' | 'onbackorder';
  stock_quantity: number | null;
  manage_stock: boolean;
  categories: Array<{ id: number; name: string; slug: string }>;
  tags: Array<{ id: number; name: string; slug: string }>;
  images: WCImage[];
  attributes: WCAttribute[];
  default_attributes: WCVariationAttribute[];
  variations: number[];
  related_ids: number[];
  average_rating: string;
  rating_count: number;
  date_created: string;
  weight?: string;
  dimensions?: { length: string; width: string; height: string };
}

export interface WCReview {
  id: number;
  date_created: string;
  product_id: number;
  status: string;
  reviewer: string;
  reviewer_email?: string;
  review: string;
  rating: number;
  verified: boolean;
}

export interface WCShippingMethod {
  id: string;
  instanceId: number;
  methodId: string;
  title: string;
  description: string;
  cost: number;
  minAmount?: number;
  requires?: string;
  zoneName: string;
}

export interface WCPaymentGateway {
  id: string;
  title: string;
  description: string;
  order: number;
  enabled: boolean;
  method_title: string;
  method_description: string;
}

export interface AppliedCoupon {
  code: string;
  discountType: 'percent' | 'fixed_cart' | 'fixed_product';
  amount: number;
  discountTotal: number;
  description: string;
  origin?: 'manual' | 'meta';
  baseAmountUsd?: number;
}

export interface WCAddress {
  first_name: string;
  last_name: string;
  company?: string;
  address_1: string;
  address_2?: string;
  city: string;
  state: string;
  postcode: string;
  country: string;
  email?: string;
  phone?: string;
}

export interface WCCustomer {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  username: string;
  billing: WCAddress;
  shipping: WCAddress;
  avatar_url?: string;
  date_created?: string;
}

export interface WCOrderLineItem {
  id: number;
  name: string;
  product_id: number;
  variation_id: number;
  quantity: number;
  subtotal: string;
  total: string;
  sku: string;
  price: number;
  image?: { id: string; src: string };
  meta_data?: Array<{ id: number; key: string; value: string; display_key?: string; display_value?: string }>;
}

export interface WCOrder {
  id: number;
  number: string;
  order_key: string;
  status: string;
  currency: string;
  date_created: string;
  total: string;
  subtotal?: string;
  discount_total: string;
  shipping_total: string;
  total_tax: string;
  payment_method: string;
  payment_method_title: string;
  customer_id: number;
  customer_note: string;
  billing: WCAddress;
  shipping: WCAddress;
  line_items: WCOrderLineItem[];
  shipping_lines: Array<{ id: number; method_title: string; method_id: string; total: string }>;
  coupon_lines: Array<{ id: number; code: string; discount: string }>;
}

export interface StoreHealthResponse {
  configured: boolean;
  connected: boolean;
  storeUrl?: string;
  currency?: string;
  currencySymbol?: string;
  message?: string;
  requiredEnvVars?: string[];
}

export interface StoreBootstrapResponse {
  configured: boolean;
  connected: boolean;
  currency: string;
  currencySymbol: string;
  categories: WCCategory[];
  trending: WCProduct[];
  bestSelling: WCProduct[];
  newArrivals: WCProduct[];
  message?: string;
  requiredEnvVars?: string[];
}

export interface ProductsListResponse {
  configured: boolean;
  products: WCProduct[];
  total: number;
  totalPages: number;
  page: number;
  perPage: number;
}

export interface ProductDetailResponse {
  configured: boolean;
  product: WCProduct;
  variations: WCVariation[];
  reviews: WCReview[];
  relatedProducts: WCProduct[];
}

export interface CartItem {
  key: string; // `${productId}:${variationId || 0}`
  productId: number;
  variationId?: number;
  name: string;
  slug: string;
  sku: string;
  price: number;
  regularPrice: number;
  basePriceUsd?: number;
  baseRegularPriceUsd?: number;
  image: string;
  attributes: Array<{ name: string; option: string }>;
  quantity: number;
  maxStock: number | null;
}

export interface CheckoutResolveResponse {
  cartOrigin: 'meta' | 'direct';
  currency: string;
  items: CartItem[];
  unresolvedIds: string[];
  coupon: AppliedCoupon | null;
  subtotal: number;
  discount: number;
  shipping: 0;
  total: number;
}

export interface AdminSessionResponse {
  authenticated: boolean;
  token?: string;
  sessionToken?: string;
  expiresAt: string | number;
}

export interface MetaSyncResponse {
  syncedCount: number;
  itemGroupId: string;
  syncedVariants: Array<{
    retailer_id: string;
    productId: number;
    variationId?: number;
    image_link: string;
    additional_image_link: string[];
    checkout_url: string;
  }>;
  metaApiMode: 'live' | 'preview';
  metaResponse?: unknown;
}

export interface MetaRemoveResponse {
  removedRetailerIds: string[];
  metaApiMode: 'live' | 'preview';
  metaResponse?: unknown;
}

export interface MetaResolveResponse {
  resolved?: Array<{
    inputId: string;
    resolved: boolean;
    source?: 'native' | 'woocommerce' | 'meta_graph';
    productId?: number;
    variationId?: number;
    sku?: string;
    slug?: string;
    name?: string;
    priceUsd?: number;
    regularPriceUsd?: number;
    image?: string;
    error?: string;
  }>;
  items?: Array<{
    inputId: string;
    resolved: boolean;
    source?: 'native' | 'woocommerce' | 'meta_graph';
    productId?: number;
    variationId?: number;
    sku?: string;
    slug?: string;
    name?: string;
    priceUsd?: number;
    regularPriceUsd?: number;
    image?: string;
    error?: string;
  }>;
}

export interface AdminProductItem extends WCProduct {
  source: 'woocommerce' | 'native' | 'meta';
  hidden: boolean;
  metaSynced: boolean;
  metaItemGroupId?: string;
  metaRetailerIds: string[];
  metaCatalogItemId?: string;
  metaImageLink?: string;
  metaCheckoutUrl?: string;
  metaSyncedAt?: string;
}

export interface AdminProductsResponse {
  source: 'woocommerce' | 'native';
  wcFallbackReason?: string;
  metaLiveConfigured: boolean;
  products: AdminProductItem[];
  summary: {
    total: number;
    baseCount: number;
    metaImportedCount: number;
    hiddenCount: number;
    metaSyncedCount: number;
  };
}

export interface AdminProductUpdateInput {
  name?: string;
  sku?: string;
  price?: string | number;
  regular_price?: string | number;
  sale_price?: string | number;
  stock_status?: 'instock' | 'outofstock' | 'onbackorder';
  stock_quantity?: number | null;
  short_description?: string;
  description?: string;
  imageUrl?: string;
  categorySlug?: string;
  featured?: boolean;
  hidden?: boolean;
}

export interface MetaImportItemInput {
  metaItemId?: string;
  retailer_id?: string;
  name: string;
  description?: string;
  price?: string | number;
  currency?: string;
  category?: string;
  image_url?: string;
  additional_image_urls?: string[];
  availability?: string;
}

export interface MetaImportResponse {
  importedCount: number;
  updatedCount: number;
  mode: 'live_graph_api' | 'manual_import' | 'preview_feed';
  products: AdminProductItem[];
}

export interface MetaBulkSyncResponse {
  syncedProducts: number;
  totalItemsSynced: number;
  metaApiMode: 'live' | 'preview';
  failed: Array<{ productId: number; name: string; error: string }>;
  results: Array<{
    productId: number;
    name: string;
    itemGroupId: string;
    syncedCount: number;
  }>;
}

export type AdminOrderStatus = 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled';

export interface AdminOrderLineItem {
  name: string;
  sku: string;
  variant?: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface AdminOrderRecord {
  id: number;
  orderId: string;
  status: AdminOrderStatus;
  customerType: 'GUEST ORDER' | 'VIP MEMBER';
  customerName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  awbTrackingNumber: string;
  adminNotes: string;
  paymentReference: string;
  paymentVerified: boolean;
  paymentMethodTitle: string;
  currency: 'AUD' | 'USD' | 'GBP' | 'EUR' | 'ZAR' | 'SLE';
  subtotal: number;
  couponCode?: string;
  discount: number;
  shipping: 0;
  total: number;
  createdAt: string;
  items: AdminOrderLineItem[];
  source: 'checkout' | 'woocommerce' | 'sample';
}

export interface AdminOrdersResponse {
  orders: AdminOrderRecord[];
  counts: {
    all: number;
    processing: number;
    shipped: number;
    delivered: number;
    cancelled: number;
  };
}

export interface AdminOrderUpdateInput {
  status?: AdminOrderStatus;
  awbTrackingNumber?: string;
  adminNotes?: string;
}

export interface SocialLinksConfig {
  instagram: string;
  facebook: string;
  youtube: string;
  tiktok: string;
  twitter: string;
  whatsapp: string;
  pinterest: string;
  communityTag: string;
  communityHashtag: string;
  communityDescription: string;
  updatedAt: string;
}

export interface StoreSettingsConfig {
  baseCurrency: 'AUD' | 'USD' | 'GBP' | 'EUR' | 'ZAR' | 'SLE';
  autoGenerateAwb: boolean;
  updatedAt: string;
}

export interface PublicStoreConfigResponse {
  socialConfig: SocialLinksConfig;
  settings: StoreSettingsConfig;
}

export interface AdminSettingsResponse {
  settings: StoreSettingsConfig;
  authMode: {
    provider: string;
    serverVerified: boolean;
    envConfigured: boolean;
  };
}



