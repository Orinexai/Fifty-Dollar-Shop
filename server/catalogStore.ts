import fs from 'node:fs';
import path from 'node:path';
import {
  convertAmountBetweenCurrencies,
  isAllowedCurrency,
  type SupportedCurrency,
} from '../src/lib/currency.js';
import type {
  AdminProductItem,
  AdminProductUpdateInput,
  MetaImportItemInput,
  WCCategory,
  WCImage,
  WCProduct,
  WCVariation,
} from '../src/types/woocommerce.js';
import { wcCache } from './cache.js';
import {
  getPublicSiteOrigin,
  normalizeImageUrl,
  resolveProductAndVariationImages,
} from './commerceConfig.js';
import {
  DEMO_ATTRIBUTES,
  DEMO_CATEGORIES,
  DEMO_PRODUCTS,
  DEMO_REVIEWS,
  DEMO_VARIATIONS,
} from './demoCatalog.js';
import { getMetaCredentials, loadMetaMap, removeMetaMapEntries, saveMetaMapEntries } from './metaMapStore.js';
import {
  createWooProduct,
  deleteWooProduct,
  getAllAdminWooProducts,
  getPrimaryCategories,
  isWooCommerceConfigured,
  updateWooProduct,
  type ProductQueryParams,
} from './woocommerce.js';
import {
  clearWooSyncSnapshot,
  getWooSyncSnapshot,
  syncAllFromWooCommerce,
} from './wooSync.js';

export interface CatalogProductOverride {
  name?: string;
  sku?: string;
  price?: string;
  regular_price?: string;
  sale_price?: string;
  on_sale?: boolean;
  stock_status?: 'instock' | 'outofstock' | 'onbackorder';
  stock_quantity?: number | null;
  manage_stock?: boolean;
  short_description?: string;
  description?: string;
  images?: WCImage[];
  categories?: Array<{ id: number; name: string; slug: string }>;
  featured?: boolean;
  hidden?: boolean;
  status?: string;
  updatedAt: string;
}

export interface MetaImportedProductRecord extends WCProduct {
  metaItemId?: string;
  metaCatalogId?: string;
  metaRetailerId?: string;
  importedAt: string;
  hidden?: boolean;
}

interface CatalogPersistedState {
  overrides: Record<string, CatalogProductOverride>;
  deletedIds: number[];
  metaImportedProducts: MetaImportedProductRecord[];
  nextMetaProductId: number;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const CATALOG_STATE_FILE = path.join(DATA_DIR, 'catalog-state.json');

const memoryState: CatalogPersistedState = {
  overrides: {},
  deletedIds: [],
  metaImportedProducts: [],
  nextMetaProductId: 90001,
};
let stateHydrated = false;

function cloneState(s: CatalogPersistedState): CatalogPersistedState {
  return {
    overrides: { ...s.overrides },
    deletedIds: [...s.deletedIds],
    metaImportedProducts: s.metaImportedProducts.map((p) => ({ ...p })),
    nextMetaProductId: s.nextMetaProductId,
  };
}

function loadCatalogState(): CatalogPersistedState {
  if (!stateHydrated) {
    stateHydrated = true;
    try {
      if (fs.existsSync(CATALOG_STATE_FILE)) {
        const raw = JSON.parse(
          fs.readFileSync(CATALOG_STATE_FILE, 'utf8')
        ) as Partial<CatalogPersistedState>;
        memoryState.overrides =
          raw.overrides && typeof raw.overrides === 'object' ? raw.overrides : {};
        memoryState.deletedIds = Array.isArray(raw.deletedIds)
          ? raw.deletedIds.map(Number).filter((n) => Number.isFinite(n))
          : [];
        memoryState.metaImportedProducts = Array.isArray(raw.metaImportedProducts)
          ? raw.metaImportedProducts
          : [];
        memoryState.nextMetaProductId =
          typeof raw.nextMetaProductId === 'number' && raw.nextMetaProductId >= 90001
            ? raw.nextMetaProductId
            : 90001 + memoryState.metaImportedProducts.length;
      }
    } catch {
      // Fall back to in-memory state in read-only runtimes
    }
  }
  return cloneState(memoryState);
}

function saveCatalogState(next: CatalogPersistedState): void {
  memoryState.overrides = { ...next.overrides };
  memoryState.deletedIds = Array.from(new Set(next.deletedIds));
  memoryState.metaImportedProducts = next.metaImportedProducts.map((p) => ({ ...p }));
  memoryState.nextMetaProductId = next.nextMetaProductId;
  stateHydrated = true;

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(CATALOG_STATE_FILE, JSON.stringify(memoryState, null, 2));
  } catch {
    // Serverless runtime may have read-only fs; in-memory state stays updated
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapPlainTextAsHtml(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  // If admin submits plain text, escape safely and wrap in paragraph tags
  const stripped = trimmed.replace(/<\/?[^>]+(>|$)/g, '').trim();
  return `<p>${escapeHtml(stripped || trimmed)}</p>`;
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70) || `meta-item-${Date.now()}`;
}

function resolveCategoryRef(categorySlugOrName?: string): { id: number; name: string; slug: string } {
  const clean = (categorySlugOrName || '').trim().toLowerCase();
  const matched = DEMO_CATEGORIES.find(
    (c) =>
      c.slug.toLowerCase() === clean ||
      c.name.toLowerCase() === clean ||
      (clean.includes('electr') && c.slug === 'electronics') ||
      (clean.includes('fashion') || clean.includes('apparel') || clean.includes('bag')
        ? c.slug === 'fashion'
        : false) ||
      (clean.includes('home') || clean.includes('living') || clean.includes('decor')
        ? c.slug === 'home-living'
        : false)
  );
  if (matched) {
    return { id: matched.id, name: matched.name, slug: matched.slug };
  }
  return { id: 10, name: 'Electronics', slug: 'electronics' };
}

function applyOverride(
  product: WCProduct,
  override?: CatalogProductOverride
): WCProduct & { hidden: boolean } {
  const baseHidden = product.status !== 'publish';
  if (!override) {
    return {
      ...product,
      hidden: Boolean((product as { hidden?: boolean }).hidden ?? baseHidden),
    };
  }

  const hidden =
    override.hidden !== undefined
      ? override.hidden
      : override.status !== undefined
        ? override.status !== 'publish'
        : Boolean((product as { hidden?: boolean }).hidden ?? baseHidden);

  const regular = override.regular_price ?? product.regular_price ?? product.price;
  const activePrice = override.price ?? product.price;
  const sale = override.sale_price ?? product.sale_price;
  const onSale =
    override.on_sale !== undefined
      ? override.on_sale
      : Boolean(sale && Number(sale) > 0 && Number(sale) < Number(regular || activePrice));

  return {
    ...product,
    name: override.name ?? product.name,
    sku: override.sku ?? product.sku,
    price: activePrice,
    regular_price: regular,
    sale_price: sale,
    on_sale: onSale,
    stock_status: override.stock_status ?? product.stock_status,
    stock_quantity:
      override.stock_quantity !== undefined ? override.stock_quantity : product.stock_quantity,
    manage_stock: override.manage_stock ?? product.manage_stock,
    short_description: override.short_description ?? product.short_description,
    description: override.description ?? product.description,
    images: override.images ?? product.images,
    categories: override.categories ?? product.categories,
    featured: override.featured ?? product.featured,
    status: hidden ? 'draft' : 'publish',
    hidden,
  };
}

export async function getBaseCatalogProducts(): Promise<{
  source: 'woocommerce' | 'native';
  products: WCProduct[];
  wcFallbackReason?: string;
}> {
  if (!isWooCommerceConfigured()) {
    return { source: 'native', products: DEMO_PRODUCTS };
  }

  try {
    const wcProducts = await wcCache.getOrFetch(
      'wc:admin:all-products',
      () => getAllAdminWooProducts(3),
      30_000,
      120_000
    );
    return { source: 'woocommerce', products: wcProducts };
  } catch (err) {
    return {
      source: 'native',
      products: DEMO_PRODUCTS,
      wcFallbackReason: (err as Error)?.message || 'WooCommerce API unreachable',
    };
  }
}

export async function getEffectiveStorefrontCatalog(origin?: string): Promise<{
  source: 'woocommerce' | 'native';
  products: WCProduct[];
  variationsMap: Record<number, WCVariation[]>;
}> {
  const siteOrigin = origin || getPublicSiteOrigin();
  const state = loadCatalogState();
  const deletedSet = new Set(state.deletedIds);
  const base = await getBaseCatalogProducts();

  const effectiveProducts: WCProduct[] = [];
  const variationsMap: Record<number, WCVariation[]> = {};

  for (const rawProd of base.products) {
    if (deletedSet.has(rawProd.id)) continue;
    const merged = applyOverride(rawProd, state.overrides[String(rawProd.id)]);
    if (merged.hidden || merged.status !== 'publish') continue;

    const syncedSnap = getWooSyncSnapshot();
    const rawVars =
      syncedSnap?.variationsByProductId[merged.id] || DEMO_VARIATIONS[merged.id] || [];
    const normalized = resolveProductAndVariationImages(merged, rawVars, siteOrigin);
    effectiveProducts.push(normalized.product);
    if (normalized.variations.length > 0) {
      variationsMap[merged.id] = normalized.variations;
    }
  }

  for (const rawMetaProd of state.metaImportedProducts) {
    if (deletedSet.has(rawMetaProd.id)) continue;
    const merged = applyOverride(rawMetaProd, state.overrides[String(rawMetaProd.id)]);
    if (merged.hidden || merged.status !== 'publish') continue;

    const normalized = resolveProductAndVariationImages(merged, [], siteOrigin);
    effectiveProducts.push(normalized.product);
  }

  return {
    source: base.source,
    products: effectiveProducts,
    variationsMap,
  };
}

export async function getEffectiveCategories(
  products: WCProduct[]
): Promise<WCCategory[]> {
  let baseCats: WCCategory[] = DEMO_CATEGORIES;
  if (isWooCommerceConfigured()) {
    const syncedCats = (getWooSyncSnapshot()?.categories || []).filter(
      (c) => c.slug !== 'uncategorized' && c.name.toLowerCase() !== 'uncategorized'
    );
    if (syncedCats.length > 0) {
      baseCats = syncedCats;
    } else {
      try {
        const wcCats = await getPrimaryCategories();
        if (wcCats.length > 0) {
          baseCats = wcCats;
        }
      } catch {
        // fallback to DEMO_CATEGORIES
      }
    }
  }

  const countMap = new Map<string, number>();
  for (const p of products) {
    for (const c of p.categories || []) {
      const key = (c.slug || '').toLowerCase();
      if (key) {
        countMap.set(key, (countMap.get(key) || 0) + 1);
      }
    }
  }

  return baseCats.map((cat) => ({
    ...cat,
    count: countMap.get(cat.slug.toLowerCase()) ?? cat.count,
  }));
}

export function queryCatalogProducts(
  allProducts: WCProduct[],
  params: ProductQueryParams
): {
  products: WCProduct[];
  total: number;
  totalPages: number;
  page: number;
  perPage: number;
} {
  let list = [...allProducts];

  if (params.category) {
    const catParam = params.category.toLowerCase();
    list = list.filter((p) =>
      p.categories.some(
        (c) => String(c.id) === catParam || c.slug.toLowerCase() === catParam
      )
    );
  }

  if (params.search) {
    const q = params.search.toLowerCase();
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.categories.some((c) => c.name.toLowerCase().includes(q)) ||
        p.attributes.some((a) => a.options.some((o) => o.toLowerCase().includes(q)))
    );
  }

  if (params.minPrice) {
    const min = Number(params.minPrice);
    if (Number.isFinite(min)) list = list.filter((p) => Number(p.price) >= min);
  }

  if (params.maxPrice) {
    const max = Number(params.maxPrice);
    if (Number.isFinite(max)) list = list.filter((p) => Number(p.price) <= max);
  }

  if (params.stockStatus) {
    list = list.filter((p) => p.stock_status === params.stockStatus);
  }

  if (params.onSale) {
    list = list.filter((p) => p.on_sale);
  }

  if (params.featured) {
    list = list.filter((p) => p.featured);
  }

  if (params.attribute && params.attributeTerm) {
    const attrObj = DEMO_ATTRIBUTES.find((a) => a.slug === params.attribute);
    const termObj = attrObj?.terms.find((t) => String(t.id) === params.attributeTerm);
    if (termObj) {
      list = list.filter((p) =>
        p.attributes.some((a) => a.options.includes(termObj.name))
      );
    }
  }

  switch (params.sort) {
    case 'popularity':
      list.sort((a, b) => b.total_sales - a.total_sales);
      break;
    case 'price_asc':
      list.sort((a, b) => Number(a.price) - Number(b.price));
      break;
    case 'price_desc':
      list.sort((a, b) => Number(b.price) - Number(a.price));
      break;
    case 'rating':
      list.sort((a, b) => Number(b.average_rating) - Number(a.average_rating));
      break;
    case 'latest':
    default:
      list.sort((a, b) => b.date_created.localeCompare(a.date_created));
      break;
  }

  const page = Math.max(1, params.page || 1);
  const perPage = Math.max(1, Math.min(48, params.perPage || 12));
  const total = list.length;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const start = (page - 1) * perPage;

  return {
    products: list.slice(start, start + perPage),
    total,
    totalPages,
    page,
    perPage,
  };
}

export async function getEffectiveProductDetail(
  slugOrId: string,
  origin?: string
): Promise<{
  product: WCProduct;
  variations: WCVariation[];
  reviews: typeof DEMO_REVIEWS[number];
  relatedProducts: WCProduct[];
} | null> {
  const catalog = await getEffectiveStorefrontCatalog(origin);
  const lower = slugOrId.trim().toLowerCase();

  const product = catalog.products.find(
    (p) =>
      String(p.id) === slugOrId.trim() ||
      p.slug.toLowerCase() === lower ||
      (p.sku && p.sku.toLowerCase() === lower)
  );

  if (!product) return null;

  const variations = catalog.variationsMap[product.id] || [];
  const reviews = DEMO_REVIEWS[product.id] || [];
  let relatedProducts = catalog.products.filter(
    (p) => p.id !== product.id && product.related_ids?.includes(p.id)
  );
  if (relatedProducts.length === 0) {
    const primaryCat = product.categories[0]?.slug;
    relatedProducts = catalog.products
      .filter(
        (p) =>
          p.id !== product.id &&
          (!primaryCat || p.categories.some((c) => c.slug === primaryCat))
      )
      .slice(0, 4);
  }

  return { product, variations, reviews, relatedProducts };
}

export async function findAnyProductForCheckoutOrSync(
  slugOrId: string,
  origin?: string
): Promise<{
  product: WCProduct;
  variations: WCVariation[];
  source: 'native' | 'woocommerce' | 'meta';
  hidden: boolean;
} | null> {
  const siteOrigin = origin || getPublicSiteOrigin();
  const state = loadCatalogState();
  const deletedSet = new Set(state.deletedIds);
  const base = await getBaseCatalogProducts();
  const clean = slugOrId.trim();
  const lower = clean.toLowerCase();

  // Check Meta-imported products first
  for (const mp of state.metaImportedProducts) {
    if (deletedSet.has(mp.id)) continue;
    const merged = applyOverride(mp, state.overrides[String(mp.id)]);
    if (
      String(merged.id) === clean ||
      merged.slug.toLowerCase() === lower ||
      (merged.sku && merged.sku.toLowerCase() === lower) ||
      (mp.metaItemId && mp.metaItemId === clean) ||
      (mp.metaRetailerId && mp.metaRetailerId.toLowerCase() === lower)
    ) {
      const norm = resolveProductAndVariationImages(merged, [], siteOrigin);
      return {
        product: norm.product,
        variations: [],
        source: 'meta',
        hidden: merged.hidden,
      };
    }
  }

  // Check base WC / native catalog
  for (const bp of base.products) {
    if (deletedSet.has(bp.id)) continue;
    const merged = applyOverride(bp, state.overrides[String(bp.id)]);
    const syncedSnap = getWooSyncSnapshot();
    const vars = syncedSnap?.variationsByProductId[merged.id] || DEMO_VARIATIONS[merged.id] || [];
    const varMatch = vars.find(
      (v) => String(v.id) === clean || (v.sku && v.sku.toLowerCase() === lower)
    );
    if (
      varMatch ||
      String(merged.id) === clean ||
      merged.slug.toLowerCase() === lower ||
      (merged.sku && merged.sku.toLowerCase() === lower)
    ) {
      const norm = resolveProductAndVariationImages(merged, vars, siteOrigin);
      return {
        product: norm.product,
        variations: norm.variations,
        source: base.source,
        hidden: merged.hidden,
      };
    }
  }

  return null;
}

export async function getAdminProductsCatalog(origin?: string): Promise<{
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
}> {
  const siteOrigin = origin || getPublicSiteOrigin();
  const state = loadCatalogState();
  const deletedSet = new Set(state.deletedIds);
  const base = await getBaseCatalogProducts();
  const metaMap = loadMetaMap();
  const metaEntries = Object.values(metaMap);
  const { accessToken, catalogId } = getMetaCredentials();

  const findSyncEntries = (p: WCProduct, metaItemId?: string) =>
    metaEntries.filter(
      (e) =>
        e.productId === p.id ||
        (p.sku && e.sku === p.sku) ||
        (metaItemId && e.metaCatalogItemId === metaItemId)
    );

  const items: AdminProductItem[] = [];

  const toAdminItem = (
    raw: WCProduct & { metaItemId?: string; metaCatalogId?: string; importedAt?: string },
    source: 'woocommerce' | 'native' | 'meta'
  ): AdminProductItem => {
    const merged = applyOverride(raw, state.overrides[String(raw.id)]);
    const syncedSnap = getWooSyncSnapshot();
    const vars = syncedSnap?.variationsByProductId[merged.id] || DEMO_VARIATIONS[merged.id] || [];
    const norm = resolveProductAndVariationImages(merged, vars, siteOrigin);
    const matches = findSyncEntries(norm.product, raw.metaItemId);
    const primaryMatch = matches[0];

    return {
      ...norm.product,
      source,
      hidden: merged.hidden,
      metaSynced: matches.length > 0,
      metaItemGroupId: primaryMatch?.itemGroupId,
      metaRetailerIds: Array.from(new Set(matches.map((m) => m.retailerId))),
      metaCatalogItemId: raw.metaItemId || primaryMatch?.metaCatalogItemId,
      metaImageLink: primaryMatch?.image_link || norm.image_link,
      metaCheckoutUrl: primaryMatch
        ? `${siteOrigin}/checkout/?add-to-cart=${encodeURIComponent(
            primaryMatch.retailerId
          )}&quantity=1&cart_origin=meta`
        : undefined,
      metaSyncedAt: primaryMatch?.syncedAt || raw.importedAt,
    };
  };

  for (const p of base.products) {
    if (deletedSet.has(p.id)) continue;
    items.push(toAdminItem(p, base.source));
  }

  for (const mp of state.metaImportedProducts) {
    if (deletedSet.has(mp.id)) continue;
    items.push(toAdminItem(mp, 'meta'));
  }

  return {
    source: base.source,
    wcFallbackReason: base.wcFallbackReason,
    metaLiveConfigured: Boolean(accessToken && catalogId),
    products: items,
    summary: {
      total: items.length,
      baseCount: items.filter((i) => i.source !== 'meta').length,
      metaImportedCount: items.filter((i) => i.source === 'meta').length,
      hiddenCount: items.filter((i) => i.hidden).length,
      metaSyncedCount: items.filter((i) => i.metaSynced).length,
    },
  };
}

export async function editAdminProduct(
  productId: number,
  input: AdminProductUpdateInput,
  origin?: string
): Promise<AdminProductItem> {
  const siteOrigin = origin || getPublicSiteOrigin();
  const state = loadCatalogState();
  if (state.deletedIds.includes(productId)) {
    throw new Error(`Product #${productId} was deleted.`);
  }

  const found = await findAnyProductForCheckoutOrSync(String(productId), siteOrigin);
  if (!found) {
    throw new Error(`Product #${productId} not found.`);
  }

  const prevOverride = state.overrides[String(productId)] || {
    updatedAt: new Date().toISOString(),
  };

  const nextOverride: CatalogProductOverride = {
    ...prevOverride,
    updatedAt: new Date().toISOString(),
  };

  if (typeof input.name === 'string' && input.name.trim()) {
    nextOverride.name = input.name.trim().slice(0, 140);
  }
  if (typeof input.sku === 'string' && input.sku.trim()) {
    nextOverride.sku = input.sku.trim().slice(0, 64);
  }
  if (input.price !== undefined) {
    const pNum = Number(input.price);
    if (!Number.isFinite(pNum) || pNum < 0) {
      throw new Error('Price must be a valid non-negative number.');
    }
    nextOverride.price = pNum.toFixed(2);
  }
  if (input.regular_price !== undefined) {
    const rNum = Number(input.regular_price);
    if (!Number.isFinite(rNum) || rNum < 0) {
      throw new Error('Regular price must be a valid non-negative number.');
    }
    nextOverride.regular_price = rNum.toFixed(2);
  }
  if (input.sale_price !== undefined) {
    const sStr = String(input.sale_price).trim();
    if (!sStr) {
      nextOverride.sale_price = '';
      nextOverride.on_sale = false;
    } else {
      const sNum = Number(sStr);
      if (!Number.isFinite(sNum) || sNum < 0) {
        throw new Error('Sale price must be a valid non-negative number.');
      }
      nextOverride.sale_price = sNum.toFixed(2);
      const reg = Number(nextOverride.regular_price ?? found.product.regular_price ?? sNum);
      nextOverride.on_sale = sNum > 0 && sNum < reg;
    }
  }
  if (input.stock_status) {
    nextOverride.stock_status = input.stock_status;
  }
  if (input.stock_quantity !== undefined) {
    if (input.stock_quantity === null || input.stock_quantity === ('' as unknown)) {
      nextOverride.stock_quantity = null;
      nextOverride.manage_stock = false;
    } else {
      const qty = Math.max(0, Math.floor(Number(input.stock_quantity)));
      nextOverride.stock_quantity = Number.isFinite(qty) ? qty : 0;
      nextOverride.manage_stock = true;
    }
  }
  if (typeof input.short_description === 'string') {
    nextOverride.short_description = wrapPlainTextAsHtml(input.short_description);
  }
  if (typeof input.description === 'string') {
    nextOverride.description = wrapPlainTextAsHtml(input.description);
  }
  if (typeof input.featured === 'boolean') {
    nextOverride.featured = input.featured;
  }
  if (typeof input.hidden === 'boolean') {
    nextOverride.hidden = input.hidden;
    nextOverride.status = input.hidden ? 'draft' : 'publish';
  }
  if (typeof input.imageUrl === 'string' && input.imageUrl.trim()) {
    const safeImg = normalizeImageUrl(input.imageUrl.trim(), siteOrigin);
    if (!safeImg) {
      throw new Error('Image URL must be a valid http(s) URL or local asset path.');
    }
    const existingExtras = (found.product.images || []).slice(1);
    nextOverride.images = [
      {
        id: found.product.images?.[0]?.id || Date.now(),
        src: safeImg,
        name: nextOverride.name || found.product.name,
        alt: nextOverride.name || found.product.name,
      },
      ...existingExtras,
    ];
  }
  if (typeof input.categorySlug === 'string' && input.categorySlug.trim()) {
    nextOverride.categories = [resolveCategoryRef(input.categorySlug)];
  }

  state.overrides[String(productId)] = nextOverride;

  // Keep metaImportedProducts entry updated in place if origin is meta
  const metaIdx = state.metaImportedProducts.findIndex((m) => m.id === productId);
  if (metaIdx >= 0) {
    const updatedMeta = applyOverride(state.metaImportedProducts[metaIdx], nextOverride);
    state.metaImportedProducts[metaIdx] = {
      ...state.metaImportedProducts[metaIdx],
      ...updatedMeta,
    };
  }

  saveCatalogState(state);

  // Sync edit upstream to WooCommerce when connected and product belongs to WC
  if (isWooCommerceConfigured() && found.source === 'woocommerce') {
    const wcPayload: Record<string, unknown> = {};
    if (nextOverride.name !== undefined) wcPayload.name = nextOverride.name;
    if (nextOverride.sku !== undefined) wcPayload.sku = nextOverride.sku;
    if (nextOverride.regular_price !== undefined) wcPayload.regular_price = nextOverride.regular_price;
    if (nextOverride.sale_price !== undefined) wcPayload.sale_price = nextOverride.sale_price;
    if (nextOverride.stock_status !== undefined) wcPayload.stock_status = nextOverride.stock_status;
    if (nextOverride.stock_quantity !== undefined) {
      wcPayload.stock_quantity = nextOverride.stock_quantity;
      wcPayload.manage_stock = nextOverride.manage_stock;
    }
    if (nextOverride.short_description !== undefined) {
      wcPayload.short_description = nextOverride.short_description;
    }
    if (nextOverride.description !== undefined) wcPayload.description = nextOverride.description;
    if (nextOverride.featured !== undefined) wcPayload.featured = nextOverride.featured;
    if (nextOverride.status !== undefined) wcPayload.status = nextOverride.status;

    if (Object.keys(wcPayload).length > 0) {
      await updateWooProduct(productId, wcPayload).catch(() => {
        // Local override still preserves admin edit in case remote WC rejects partial field
      });
    }
  }

  wcCache.invalidatePrefix('wc:');

  const refreshed = await getAdminProductsCatalog(siteOrigin);
  const item = refreshed.products.find((p) => p.id === productId);
  if (!item) {
    throw new Error('Updated product could not be reloaded.');
  }
  return item;
}

export async function deleteAdminProduct(productId: number): Promise<{
  deletedId: number;
  removedMetaRetailerIds: string[];
}> {
  const state = loadCatalogState();
  const found = await findAnyProductForCheckoutOrSync(String(productId));

  // Delete upstream from WooCommerce if connected & WC-origin product
  if (isWooCommerceConfigured() && found?.source === 'woocommerce') {
    await deleteWooProduct(productId).catch(() => {
      // Proceed to remove locally as well
    });
  }

  // Remove any synced records from Meta catalog map (& Meta API if live)
  const metaMap = loadMetaMap();
  const matchingRetailerIds = Object.values(metaMap)
    .filter((entry) => entry.productId === productId)
    .map((entry) => entry.retailerId);

  if (matchingRetailerIds.length > 0) {
    removeMetaMapEntries(matchingRetailerIds);
    const { accessToken, catalogId } = getMetaCredentials();
    if (accessToken && catalogId) {
      await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(catalogId)}/items_batch`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            item_type: 'PRODUCT_ITEM',
            requests: matchingRetailerIds.map((rid) => ({
              method: 'DELETE',
              retailer_id: rid,
            })),
          }),
        }
      ).catch(() => {
        // Ignore remote deletion errors after local removal
      });
    }
  }

  state.metaImportedProducts = state.metaImportedProducts.filter((m) => m.id !== productId);
  delete state.overrides[String(productId)];
  if (!state.deletedIds.includes(productId)) {
    state.deletedIds.push(productId);
  }
  saveCatalogState(state);
  wcCache.invalidatePrefix('wc:');

  return {
    deletedId: productId,
    removedMetaRetailerIds: Array.from(new Set(matchingRetailerIds)),
  };
}

interface RawMetaGraphProduct {
  id?: string;
  retailer_id?: string;
  name?: string;
  description?: string;
  availability?: string;
  condition?: string;
  price?: string | number;
  currency?: string;
  url?: string;
  image_url?: string;
  additional_image_urls?: string[];
  brand?: string;
  category?: string;
  product_group?: { id?: string; retailer_id?: string };
}

function parseMetaPriceToUsd(rawPrice: string | number | undefined, rawCurrency?: string): number {
  let num = 0;
  let cur: SupportedCurrency = 'USD';

  if (typeof rawPrice === 'number') {
    num = rawPrice;
  } else if (typeof rawPrice === 'string') {
    const match = rawPrice.trim().match(/([\d.,]+)\s*([A-Za-z]{3})?/);
    if (match) {
      num = parseFloat(match[1].replace(/,/g, ''));
      if (match[2] && isAllowedCurrency(match[2])) {
        cur = match[2].toUpperCase() as SupportedCurrency;
      }
    }
  }

  if (rawCurrency && isAllowedCurrency(rawCurrency)) {
    cur = rawCurrency.toUpperCase() as SupportedCurrency;
  }

  if (!Number.isFinite(num) || num <= 0) {
    return 49.0;
  }

  if (cur === 'USD') {
    return Math.round(num * 100) / 100;
  }
  return convertAmountBetweenCurrencies(num, cur, 'USD');
}

const PREVIEW_META_FEED: MetaImportItemInput[] = [
  {
    metaItemId: '9821045110021',
    retailer_id: 'META-ACOUSTIC-BAR',
    name: 'Atelier Spatial Soundbar',
    description:
      'Architectural anodized aluminum soundbar synced from Meta Commerce Catalog with Dolby spatial tuning and matte walnut acoustic grille.',
    price: '219.00',
    currency: 'USD',
    category: 'electronics',
    image_url: '/src/assets/images/cat_electronics_1795814192567.jpg',
    availability: 'in stock',
  },
  {
    metaItemId: '9821045110022',
    retailer_id: 'META-ATELIER-DUFFEL',
    name: 'Tuscany Full-Grain Weekender',
    description:
      'Supple calfskin travel duffel pulled from Meta Catalog featuring brushed brass hardware, structured base studs, and cabin-approved proportions.',
    price: '185.00',
    currency: 'USD',
    category: 'fashion',
    image_url: '/src/assets/images/cat_fashion_1795814193598.jpg',
    availability: 'in stock',
  },
];

export async function importProductsFromMeta(options: {
  items?: MetaImportItemInput[];
  catalogId?: string;
  pushToWoo?: boolean;
  origin?: string;
}): Promise<{
  importedCount: number;
  updatedCount: number;
  mode: 'live_graph_api' | 'manual_import' | 'preview_feed';
  products: AdminProductItem[];
}> {
  const siteOrigin = options.origin || getPublicSiteOrigin();
  const { accessToken, catalogId: envCatalogId } = getMetaCredentials();
  const targetCatalogId = (options.catalogId || envCatalogId || '').trim();

  let rawItems: MetaImportItemInput[] = [];
  let mode: 'live_graph_api' | 'manual_import' | 'preview_feed' = 'manual_import';

  if (Array.isArray(options.items) && options.items.length > 0) {
    rawItems = options.items;
    mode = 'manual_import';
  } else if (accessToken && targetCatalogId) {
    const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(
      targetCatalogId
    )}/products?fields=id,retailer_id,name,description,availability,condition,price,currency,url,image_url,additional_image_urls,brand,category,product_group{id,retailer_id}&limit=50`;
    const res = await fetch(endpoint, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const payload = (await res.json().catch(() => ({}))) as {
      data?: RawMetaGraphProduct[];
      error?: { message?: string };
    };
    if (!res.ok) {
      throw new Error(
        payload?.error?.message || `Meta Graph API import failed with HTTP ${res.status}`
      );
    }
    rawItems = (payload.data || []).map((g) => ({
      metaItemId: g.id,
      retailer_id: g.retailer_id || g.id,
      name: g.name || 'Meta Catalog Product',
      description: g.description || g.name || '',
      price: g.price !== undefined ? String(g.price) : '49.00',
      currency: g.currency,
      category: g.category || 'electronics',
      image_url: g.image_url || '/src/assets/images/prod_headphones_1795814193517.jpg',
      additional_image_urls: g.additional_image_urls || [],
      availability: g.availability || 'in stock',
    }));
    mode = 'live_graph_api';
  } else {
    rawItems = PREVIEW_META_FEED;
    mode = 'preview_feed';
  }

  if (rawItems.length === 0) {
    return {
      importedCount: 0,
      updatedCount: 0,
      mode,
      products: [],
    };
  }

  const state = loadCatalogState();
  let importedCount = 0;
  let updatedCount = 0;
  const touchedIds: number[] = [];
  const metaMapEntries: Parameters<typeof saveMetaMapEntries>[0] = [];

  for (const item of rawItems) {
    const name = (item.name || '').trim().slice(0, 140);
    if (!name) continue;

    const metaItemId = (item.metaItemId || '').trim() || undefined;
    const retailerId =
      (item.retailer_id || '').trim() ||
      metaItemId ||
      `META-${slugify(name).toUpperCase().slice(0, 18)}`;

    const existingIdx = state.metaImportedProducts.findIndex(
      (p) =>
        (metaItemId && p.metaItemId === metaItemId) ||
        (p.metaRetailerId && p.metaRetailerId.toLowerCase() === retailerId.toLowerCase()) ||
        (p.sku && p.sku.toLowerCase() === retailerId.toLowerCase())
    );

    const productId =
      existingIdx >= 0
        ? state.metaImportedProducts[existingIdx].id
        : state.nextMetaProductId++;

    const usdPrice = parseMetaPriceToUsd(item.price, item.currency);
    const priceStr = usdPrice.toFixed(2);

    const primaryImg =
      normalizeImageUrl(item.image_url, siteOrigin) ||
      normalizeImageUrl('/src/assets/images/prod_headphones_1795814193517.jpg', siteOrigin);

    const extraImgs = (item.additional_image_urls || [])
      .map((u) => normalizeImageUrl(u, siteOrigin))
      .filter(Boolean);

    const images: WCImage[] = [primaryImg, ...extraImgs]
      .filter((src, idx, arr) => Boolean(src) && arr.indexOf(src) === idx)
      .map((src, idx) => ({
        id: productId * 10 + idx + 1,
        src,
        name,
        alt: name,
      }));

    const catRef = resolveCategoryRef(item.category);
    const inStock =
      !item.availability ||
      !/out of stock|discontinued/i.test(item.availability);
    const descHtml = wrapPlainTextAsHtml(item.description || name);
    const slug = slugify(name);

    const record: MetaImportedProductRecord = {
      id: productId,
      name,
      slug,
      permalink: `/product/${slug}`,
      type: 'simple',
      status: 'publish',
      featured: true,
      description: descHtml,
      short_description: descHtml,
      sku: retailerId,
      price: priceStr,
      regular_price: priceStr,
      sale_price: '',
      on_sale: false,
      purchasable: true,
      total_sales: existingIdx >= 0 ? state.metaImportedProducts[existingIdx].total_sales : 12,
      stock_status: inStock ? 'instock' : 'outofstock',
      stock_quantity: inStock ? 25 : 0,
      manage_stock: true,
      categories: [catRef],
      tags: [{ id: 91, name: 'Meta Catalog', slug: 'meta-catalog' }],
      images,
      attributes: [],
      default_attributes: [],
      variations: [],
      related_ids: [],
      average_rating: '4.9',
      rating_count: 14,
      date_created: new Date().toISOString(),
      metaItemId,
      metaCatalogId: targetCatalogId || undefined,
      metaRetailerId: retailerId,
      importedAt: new Date().toISOString(),
      hidden: false,
    };

    // Un-delete if previously deleted and re-imported
    state.deletedIds = state.deletedIds.filter((id) => id !== productId);
    delete state.overrides[String(productId)];

    if (existingIdx >= 0) {
      state.metaImportedProducts[existingIdx] = record;
      updatedCount += 1;
    } else {
      state.metaImportedProducts.unshift(record);
      importedCount += 1;
    }

    // Optionally also create in WooCommerce when connected and requested
    if (options.pushToWoo && isWooCommerceConfigured()) {
      await createWooProduct({
        name: record.name,
        type: 'simple',
        regular_price: record.regular_price,
        sku: record.sku,
        description: record.description,
        short_description: record.short_description,
        status: 'publish',
        manage_stock: true,
        stock_quantity: 25,
      }).catch(() => {
        // Keep local storefront import even if WC SKU already exists
      });
    }

    metaMapEntries.push({
      metaCatalogItemId: metaItemId,
      retailerId,
      itemGroupId: retailerId,
      productId,
      sku: retailerId,
      slug,
      name,
      image_link: images[0]?.src || '',
      additional_image_link: images.slice(1).map((i) => i.src),
      source: 'meta',
      syncedAt: new Date().toISOString(),
    });

    touchedIds.push(productId);
  }

  saveCatalogState(state);
  if (metaMapEntries.length > 0) {
    saveMetaMapEntries(metaMapEntries);
  }
  wcCache.invalidatePrefix('wc:');

  const refreshed = await getAdminProductsCatalog(siteOrigin);
  return {
    importedCount,
    updatedCount,
    mode,
    products: refreshed.products.filter((p) => touchedIds.includes(p.id)),
  };
}

export async function resetAdminCatalogToDefaults(origin?: string) {
  saveCatalogState({
    overrides: {},
    deletedIds: [],
    metaImportedProducts: [],
    nextMetaProductId: 90001,
  });
  clearWooSyncSnapshot();
  wcCache.invalidatePrefix('wc:');
  return getAdminProductsCatalog(origin);
}

export async function syncCatalogFromWooCommerce(origin?: string) {
  const syncResult = await syncAllFromWooCommerce(origin);
  const catalog = await getAdminProductsCatalog(origin);
  return {
    configured: syncResult.configured,
    connected: syncResult.connected && catalog.source === 'woocommerce',
    syncedAt: syncResult.syncedAt,
    storeUrl: syncResult.storeUrl,
    syncedCount: syncResult.syncedCount,
    summary: syncResult.summary,
    categoriesCount: syncResult.categories.length,
    inventoryCount: syncResult.inventory.length,
    error: syncResult.error,
    catalog,
  };
}



