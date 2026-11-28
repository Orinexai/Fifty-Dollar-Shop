import fs from 'node:fs';
import path from 'node:path';
import type { WCCategory, WCProduct, WCVariation } from '../src/types/woocommerce.js';
import { wcCache } from './cache.js';
import {
  getPublicSiteOrigin,
  normalizeImageUrl,
  resolveProductAndVariationImages,
} from './commerceConfig.js';
import { getWooStoreOrigin, isWooCommerceConfigured, wcFetch } from './woocommerce.js';

export interface WooInventoryRecord {
  productId: number;
  variationId?: number;
  sku: string;
  name: string;
  variantLabel?: string;
  type: string;
  status: string;
  stock_status: 'instock' | 'outofstock' | 'onbackorder';
  stock_quantity: number | null;
  manage_stock: boolean;
  lowStock: boolean;
}

export interface WooSyncSummary {
  totalProducts: number;
  publishedProducts: number;
  variableProducts: number;
  totalVariations: number;
  totalCategories: number;
  inStockCount: number;
  outOfStockCount: number;
  backorderCount: number;
  managedStockUnits: number;
}

export interface WooSyncSnapshot {
  syncedAt: string;
  storeUrl: string;
  products: WCProduct[];
  categories: WCCategory[];
  variationsByProductId: Record<number, WCVariation[]>;
  inventory: WooInventoryRecord[];
  summary: WooSyncSummary;
}

export interface WooSyncExecutionResult {
  configured: boolean;
  connected: boolean;
  syncedAt: string | null;
  storeUrl: string | null;
  syncedCount: number;
  categories: WCCategory[];
  inventory: WooInventoryRecord[];
  summary: WooSyncSummary;
  error?: string;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const WOO_SYNC_STATE_FILE = path.join(DATA_DIR, 'woo-sync-state.json');

let memorySnapshot: WooSyncSnapshot | null = null;
let snapshotHydrated = false;

function emptySummary(): WooSyncSummary {
  return {
    totalProducts: 0,
    publishedProducts: 0,
    variableProducts: 0,
    totalVariations: 0,
    totalCategories: 0,
    inStockCount: 0,
    outOfStockCount: 0,
    backorderCount: 0,
    managedStockUnits: 0,
  };
}

function loadPersistedSnapshot(): WooSyncSnapshot | null {
  if (!snapshotHydrated) {
    snapshotHydrated = true;
    try {
      if (fs.existsSync(WOO_SYNC_STATE_FILE)) {
        const raw = JSON.parse(
          fs.readFileSync(WOO_SYNC_STATE_FILE, 'utf8')
        ) as Partial<WooSyncSnapshot>;
        if (raw && Array.isArray(raw.products) && Array.isArray(raw.categories)) {
          memorySnapshot = {
            syncedAt: typeof raw.syncedAt === 'string' ? raw.syncedAt : new Date().toISOString(),
            storeUrl: typeof raw.storeUrl === 'string' ? raw.storeUrl : '',
            products: raw.products,
            categories: raw.categories,
            variationsByProductId:
              raw.variationsByProductId && typeof raw.variationsByProductId === 'object'
                ? raw.variationsByProductId
                : {},
            inventory: Array.isArray(raw.inventory) ? raw.inventory : [],
            summary: raw.summary || emptySummary(),
          };
        }
      }
    } catch {
      // Fall back cleanly to memory-only snapshot in read-only runtimes
    }
  }
  return memorySnapshot;
}

function saveSnapshot(snapshot: WooSyncSnapshot): void {
  memorySnapshot = snapshot;
  snapshotHydrated = true;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(WOO_SYNC_STATE_FILE, JSON.stringify(snapshot, null, 2));
  } catch {
    // Serverless runtimes may disallow writing to disk; in-memory state stays intact
  }
}

export function getWooSyncSnapshot(): WooSyncSnapshot | null {
  return loadPersistedSnapshot();
}

export function clearWooSyncSnapshot(): void {
  memorySnapshot = null;
  snapshotHydrated = true;
  try {
    if (fs.existsSync(WOO_SYNC_STATE_FILE)) {
      fs.unlinkSync(WOO_SYNC_STATE_FILE);
    }
  } catch {
    // ignore fs cleanup issues in read-only runtimes
  }
}

export async function fetchAllWooCategories(maxPages = 5): Promise<WCCategory[]> {
  const all: WCCategory[] = [];
  for (let page = 1; page <= maxPages; page += 1) {
    const { data, headers } = await wcFetch<WCCategory[]>('/products/categories', {
      params: {
        per_page: 100,
        page,
        hide_empty: false,
        orderby: 'menu_order',
        order: 'asc',
      },
    });
    if (!Array.isArray(data) || data.length === 0) break;
    for (const cat of data) {
      all.push({
        ...cat,
        image: cat.image
          ? {
              ...cat.image,
              src: normalizeImageUrl(cat.image.src) || cat.image.src,
            }
          : null,
      });
    }
    const totalPages = Number(headers.get('x-wp-totalpages') || 1);
    if (page >= totalPages) break;
  }
  return all;
}

export async function fetchAllWooProducts(maxPages = 10): Promise<WCProduct[]> {
  const all: WCProduct[] = [];
  for (let page = 1; page <= maxPages; page += 1) {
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

export async function fetchWooProductVariations(
  productId: number,
  maxPages = 3
): Promise<WCVariation[]> {
  const all: WCVariation[] = [];
  for (let page = 1; page <= maxPages; page += 1) {
    const { data, headers } = await wcFetch<WCVariation[]>(`/products/${productId}/variations`, {
      params: {
        per_page: 100,
        page,
      },
    });
    if (!Array.isArray(data) || data.length === 0) break;
    all.push(...data);
    const totalPages = Number(headers.get('x-wp-totalpages') || 1);
    if (page >= totalPages) break;
  }
  return all;
}

async function fetchVariationsInBatches(
  variableProducts: WCProduct[],
  batchSize = 4
): Promise<Record<number, WCVariation[]>> {
  const map: Record<number, WCVariation[]> = {};
  for (let i = 0; i < variableProducts.length; i += batchSize) {
    const chunk = variableProducts.slice(i, i + batchSize);
    const settled = await Promise.all(
      chunk.map(async (prod) => {
        try {
          const vars = await fetchWooProductVariations(prod.id);
          return { id: prod.id, vars };
        } catch {
          return { id: prod.id, vars: [] as WCVariation[] };
        }
      })
    );
    for (const entry of settled) {
      if (entry.vars.length > 0) {
        map[entry.id] = entry.vars;
      }
    }
  }
  return map;
}

function buildInventoryLedger(
  products: WCProduct[],
  variationsByProductId: Record<number, WCVariation[]>,
  categoriesCount: number
): { inventory: WooInventoryRecord[]; summary: WooSyncSummary } {
  const inventory: WooInventoryRecord[] = [];
  let publishedProducts = 0;
  let variableProducts = 0;
  let totalVariations = 0;
  let inStockCount = 0;
  let outOfStockCount = 0;
  let backorderCount = 0;
  let managedStockUnits = 0;

  for (const prod of products) {
    if (prod.status === 'publish') publishedProducts += 1;
    if (prod.type === 'variable') variableProducts += 1;

    const vars = variationsByProductId[prod.id] || [];
    if (vars.length > 0) {
      for (const v of vars) {
        totalVariations += 1;
        const qty = typeof v.stock_quantity === 'number' ? v.stock_quantity : null;
        if (v.stock_status === 'instock') inStockCount += 1;
        else if (v.stock_status === 'outofstock') outOfStockCount += 1;
        else backorderCount += 1;
        if (qty !== null && qty > 0) managedStockUnits += qty;

        inventory.push({
          productId: prod.id,
          variationId: v.id,
          sku: v.sku || `${prod.sku || `WC-${prod.id}`}-V${v.id}`,
          name: prod.name,
          variantLabel: v.attributes.map((a) => `${a.name}: ${a.option}`).join(' / '),
          type: 'variation',
          status: prod.status,
          stock_status: v.stock_status || 'instock',
          stock_quantity: qty,
          manage_stock: Boolean(v.manage_stock),
          lowStock: Boolean(v.manage_stock && qty !== null && qty <= 5),
        });
      }
    } else {
      const qty = typeof prod.stock_quantity === 'number' ? prod.stock_quantity : null;
      if (prod.stock_status === 'instock') inStockCount += 1;
      else if (prod.stock_status === 'outofstock') outOfStockCount += 1;
      else backorderCount += 1;
      if (qty !== null && qty > 0) managedStockUnits += qty;

      inventory.push({
        productId: prod.id,
        sku: prod.sku || `WC-${prod.id}`,
        name: prod.name,
        type: prod.type,
        status: prod.status,
        stock_status: prod.stock_status || 'instock',
        stock_quantity: qty,
        manage_stock: Boolean(prod.manage_stock),
        lowStock: Boolean(prod.manage_stock && qty !== null && qty <= 5),
      });
    }
  }

  return {
    inventory,
    summary: {
      totalProducts: products.length,
      publishedProducts,
      variableProducts,
      totalVariations,
      totalCategories: categoriesCount,
      inStockCount,
      outOfStockCount,
      backorderCount,
      managedStockUnits,
    },
  };
}

/**
 * Pulls live products, categories, variations, and inventory state directly from
 * the configured WooCommerce REST API v3 store and refreshes local caches.
 */
export async function syncAllFromWooCommerce(origin?: string): Promise<WooSyncExecutionResult> {
  const storeUrl = getWooStoreOrigin();
  if (!isWooCommerceConfigured() || !storeUrl) {
    return {
      configured: false,
      connected: false,
      syncedAt: null,
      storeUrl: null,
      syncedCount: 0,
      categories: [],
      inventory: [],
      summary: emptySummary(),
      error:
        'WooCommerce credentials are not configured on the server (WOOCOMMERCE_URL, WOOCOMMERCE_CONSUMER_KEY, WOOCOMMERCE_CONSUMER_SECRET).',
    };
  }

  wcCache.invalidatePrefix('wc:');

  try {
    const siteOrigin = origin || getPublicSiteOrigin();
    const [rawCategories, rawProducts] = await Promise.all([
      fetchAllWooCategories(5),
      fetchAllWooProducts(10),
    ]);

    const variableProducts = rawProducts.filter((p) => p.type === 'variable');
    const rawVariationsMap = await fetchVariationsInBatches(variableProducts, 4);

    const normalizedProducts: WCProduct[] = [];
    const normalizedVariationsMap: Record<number, WCVariation[]> = {};

    for (const rawProd of rawProducts) {
      const vars = rawVariationsMap[rawProd.id] || [];
      const resolved = resolveProductAndVariationImages(rawProd, vars, siteOrigin);
      normalizedProducts.push(resolved.product);
      if (resolved.variations.length > 0) {
        normalizedVariationsMap[rawProd.id] = resolved.variations;
      }
    }

    const { inventory, summary } = buildInventoryLedger(
      normalizedProducts,
      normalizedVariationsMap,
      rawCategories.length
    );

    const syncedAt = new Date().toISOString();
    const snapshot: WooSyncSnapshot = {
      syncedAt,
      storeUrl,
      products: normalizedProducts,
      categories: rawCategories,
      variationsByProductId: normalizedVariationsMap,
      inventory,
      summary,
    };

    saveSnapshot(snapshot);
    wcCache.set('wc:admin:all-products', normalizedProducts, 30_000, 120_000);

    return {
      configured: true,
      connected: true,
      syncedAt,
      storeUrl,
      syncedCount: normalizedProducts.length,
      categories: rawCategories,
      inventory,
      summary,
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      syncedAt: null,
      storeUrl,
      syncedCount: 0,
      categories: [],
      inventory: [],
      summary: emptySummary(),
      error: (err as Error).message || 'Failed to sync data from WooCommerce REST API.',
    };
  }
}

/**
 * Refreshes live inventory counts and stock_status for specific product IDs (or full store).
 */
export async function syncWooInventory(
  productIds?: number[],
  origin?: string
): Promise<WooSyncExecutionResult> {
  if (!productIds || productIds.length === 0) {
    return syncAllFromWooCommerce(origin);
  }

  const storeUrl = getWooStoreOrigin();
  if (!isWooCommerceConfigured() || !storeUrl) {
    return {
      configured: false,
      connected: false,
      syncedAt: null,
      storeUrl: null,
      syncedCount: 0,
      categories: [],
      inventory: [],
      summary: emptySummary(),
      error: 'WooCommerce credentials are not configured on the server.',
    };
  }

  try {
    const cleanIds = Array.from(
      new Set(productIds.map(Number).filter((n) => Number.isInteger(n) && n > 0))
    ).slice(0, 100);

    const { data: updatedProducts } = await wcFetch<WCProduct[]>('/products', {
      params: {
        include: cleanIds.join(','),
        per_page: 100,
        status: 'any',
      },
    });

    const existing = getWooSyncSnapshot();
    const productsById = new Map<number, WCProduct>(
      (existing?.products || []).map((p) => [p.id, p])
    );
    const variationsMap: Record<number, WCVariation[]> = {
      ...(existing?.variationsByProductId || {}),
    };

    const siteOrigin = origin || getPublicSiteOrigin();
    for (const prod of updatedProducts) {
      const vars =
        prod.type === 'variable' ? await fetchWooProductVariations(prod.id).catch(() => []) : [];
      const resolved = resolveProductAndVariationImages(prod, vars, siteOrigin);
      productsById.set(prod.id, resolved.product);
      if (resolved.variations.length > 0) {
        variationsMap[prod.id] = resolved.variations;
      }
    }

    const mergedProducts = Array.from(productsById.values());
    const categories = existing?.categories || (await fetchAllWooCategories(5));
    const { inventory, summary } = buildInventoryLedger(
      mergedProducts,
      variationsMap,
      categories.length
    );

    const syncedAt = new Date().toISOString();
    const snapshot: WooSyncSnapshot = {
      syncedAt,
      storeUrl,
      products: mergedProducts,
      categories,
      variationsByProductId: variationsMap,
      inventory,
      summary,
    };

    saveSnapshot(snapshot);
    wcCache.invalidatePrefix('wc:');
    wcCache.set('wc:admin:all-products', mergedProducts, 30_000, 120_000);

    return {
      configured: true,
      connected: true,
      syncedAt,
      storeUrl,
      syncedCount: updatedProducts.length,
      categories,
      inventory,
      summary,
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      syncedAt: null,
      storeUrl,
      syncedCount: 0,
      categories: [],
      inventory: [],
      summary: emptySummary(),
      error: (err as Error).message || 'WooCommerce inventory sync failed.',
    };
  }
}
