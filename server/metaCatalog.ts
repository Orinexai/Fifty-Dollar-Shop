import type { MetaBulkSyncResponse, WCProduct, WCVariation } from '../src/types/woocommerce.js';
import {
  getPublicSiteOrigin,
  getWooEnvConfig,
  normalizeImageUrl,
  resolveProductAndVariationImages,
} from './commerceConfig.js';
import {
  findAnyProductForCheckoutOrSync,
  getAdminProductsCatalog,
  getEffectiveStorefrontCatalog,
} from './catalogStore.js';
import { DEMO_PRODUCTS, DEMO_VARIATIONS } from './demoCatalog.js';
import {
  getMetaCredentials,
  loadMetaMap,
  removeMetaMapEntries,
  saveMetaMapEntries,
  type MetaCatalogMapEntry,
} from './metaMapStore.js';
import { getProductBySlugOrId } from './woocommerce.js';

export type { MetaCatalogMapEntry };

export interface SyncProductRequestBody {
  productId?: number | string;
  product?: WCProduct;
  variations?: WCVariation[];
  currency?: string;
}

export async function syncProductToMetaCatalog(
  body: SyncProductRequestBody,
  siteOrigin?: string
): Promise<{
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
}> {
  const origin = siteOrigin || getPublicSiteOrigin();
  const currency = (body.currency || 'AUD').toUpperCase();

  let rawProduct: WCProduct | undefined = body.product;
  let rawVariations: WCVariation[] = body.variations || [];
  let source: 'native' | 'woocommerce' | 'meta' = 'native';

  if (!rawProduct && body.productId !== undefined) {
    const idStr = String(body.productId);
    const catalogMatch = await findAnyProductForCheckoutOrSync(idStr, origin);
    if (catalogMatch) {
      rawProduct = catalogMatch.product;
      rawVariations = catalogMatch.variations;
      source = catalogMatch.source;
    } else if (getWooEnvConfig()) {
      const detail = await getProductBySlugOrId(idStr);
      if (detail?.product) {
        rawProduct = detail.product;
        rawVariations = detail.variations || [];
        source = 'woocommerce';
      }
    }
  }

  if (!rawProduct) {
    throw new Error('Product not found for Meta Commerce catalog sync.');
  }

  const normalized = resolveProductAndVariationImages(rawProduct, rawVariations, origin);
  const product = normalized.product;
  const variations = normalized.variations;
  const itemGroupId = product.sku || `LM-${product.id}`;

  const batchRequests: Array<{
    method: 'CREATE' | 'UPDATE';
    retailer_id: string;
    data: Record<string, unknown>;
  }> = [];

  const syncedEntries: MetaCatalogMapEntry[] = [];
  const syncedVariants: Array<{
    retailer_id: string;
    productId: number;
    variationId?: number;
    image_link: string;
    additional_image_link: string[];
    checkout_url: string;
  }> = [];

  if (variations.length > 0) {
    for (const v of variations) {
      const retailerId = v.sku || `${product.id}-${v.id}`;
      const vImageLink = normalizeImageUrl(v.image?.src, origin) || normalized.image_link;
      const additional = normalized.additional_image_link.filter((u) => u !== vImageLink);
      const colorOpt = v.attributes.find((a) => /colou?r/i.test(a.name))?.option;
      const sizeOpt = v.attributes.find((a) => /size/i.test(a.name))?.option;
      const priceVal = Number(v.price || v.regular_price || product.price || 0).toFixed(2);
      const checkoutUrl = `${origin}/checkout/?add-to-cart=${encodeURIComponent(
        retailerId
      )}&variation_id=${v.id}&quantity=1&cart_origin=meta`;

      batchRequests.push({
        method: 'UPDATE',
        retailer_id: retailerId,
        data: {
          id: retailerId,
          item_group_id: itemGroupId,
          title: `${product.name}${colorOpt ? ` — ${colorOpt}` : ''}${sizeOpt ? ` (${sizeOpt})` : ''}`,
          description: product.short_description || product.description || product.name,
          availability: v.stock_status === 'instock' ? 'in stock' : 'out of stock',
          condition: 'new',
          price: `${priceVal} ${currency}`,
          link: `${origin}/product/${product.slug}`,
          checkout_url: checkoutUrl,
          image_link: vImageLink,
          additional_image_link: additional,
          brand: 'Fifty Dollar Shop',
          ...(colorOpt ? { color: colorOpt } : {}),
          ...(sizeOpt ? { size: sizeOpt } : {}),
        },
      });

      syncedEntries.push({
        retailerId,
        itemGroupId,
        productId: product.id,
        variationId: v.id,
        sku: retailerId,
        slug: product.slug,
        name: product.name,
        image_link: vImageLink,
        additional_image_link: additional,
        source,
        syncedAt: new Date().toISOString(),
      });

      syncedVariants.push({
        retailer_id: retailerId,
        productId: product.id,
        variationId: v.id,
        image_link: vImageLink,
        additional_image_link: additional,
        checkout_url: checkoutUrl,
      });
    }
  } else {
    const retailerId = product.sku || String(product.id);
    const priceVal = Number(product.price || product.regular_price || 0).toFixed(2);
    const checkoutUrl = `${origin}/checkout/?add-to-cart=${encodeURIComponent(
      retailerId
    )}&quantity=1&cart_origin=meta`;

    batchRequests.push({
      method: 'UPDATE',
      retailer_id: retailerId,
      data: {
        id: retailerId,
        item_group_id: itemGroupId,
        title: product.name,
        description: product.short_description || product.description || product.name,
        availability: product.stock_status === 'instock' ? 'in stock' : 'out of stock',
        condition: 'new',
        price: `${priceVal} ${currency}`,
        link: `${origin}/product/${product.slug}`,
        checkout_url: checkoutUrl,
        image_link: normalized.image_link,
        additional_image_link: normalized.additional_image_link,
        brand: 'Fifty Dollar Shop',
      },
    });

    syncedEntries.push({
      retailerId,
      itemGroupId,
      productId: product.id,
      sku: retailerId,
      slug: product.slug,
      name: product.name,
      image_link: normalized.image_link,
      additional_image_link: normalized.additional_image_link,
      source,
      syncedAt: new Date().toISOString(),
    });

    syncedVariants.push({
      retailer_id: retailerId,
      productId: product.id,
      image_link: normalized.image_link,
      additional_image_link: normalized.additional_image_link,
      checkout_url: checkoutUrl,
    });
  }

  saveMetaMapEntries(syncedEntries);

  const { accessToken, catalogId } = getMetaCredentials();
  if (accessToken && catalogId) {
    const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(catalogId)}/items_batch`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        item_type: 'PRODUCT_ITEM',
        allow_upsert: true,
        requests: batchRequests,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        (data as { error?: { message?: string } })?.error?.message ||
          `Meta Graph API sync failed with HTTP ${res.status}`
      );
    }

    return {
      syncedCount: syncedVariants.length,
      itemGroupId,
      syncedVariants,
      metaApiMode: 'live',
      metaResponse: data,
    };
  }

  return {
    syncedCount: syncedVariants.length,
    itemGroupId,
    syncedVariants,
    metaApiMode: 'preview',
  };
}

export async function syncAllCatalogProductsToMeta(
  params: { currency?: string; includeHidden?: boolean; productIds?: number[] },
  siteOrigin?: string
): Promise<MetaBulkSyncResponse> {
  const origin = siteOrigin || getPublicSiteOrigin();
  const currency = (params.currency || 'AUD').toUpperCase();

  let targetProducts: WCProduct[] = [];
  if (params.includeHidden) {
    const adminCat = await getAdminProductsCatalog(origin);
    targetProducts = adminCat.products;
  } else {
    const storefront = await getEffectiveStorefrontCatalog(origin);
    targetProducts = storefront.products;
  }

  if (Array.isArray(params.productIds) && params.productIds.length > 0) {
    const allowed = new Set(params.productIds.map(Number));
    targetProducts = targetProducts.filter((p) => allowed.has(p.id));
  }

  const results: MetaBulkSyncResponse['results'] = [];
  const failed: MetaBulkSyncResponse['failed'] = [];
  let totalItemsSynced = 0;
  let metaApiMode: 'live' | 'preview' = getMetaCredentials().accessToken ? 'live' : 'preview';

  for (const prod of targetProducts) {
    try {
      const synced = await syncProductToMetaCatalog(
        { productId: prod.id, currency },
        origin
      );
      metaApiMode = synced.metaApiMode;
      totalItemsSynced += synced.syncedCount;
      results.push({
        productId: prod.id,
        name: prod.name,
        itemGroupId: synced.itemGroupId,
        syncedCount: synced.syncedCount,
      });
    } catch (err) {
      failed.push({
        productId: prod.id,
        name: prod.name,
        error: (err as Error)?.message || 'Sync error',
      });
    }
  }

  return {
    syncedProducts: results.length,
    totalItemsSynced,
    metaApiMode,
    failed,
    results,
  };
}

export async function removeProductFromMetaCatalog(params: {
  retailerIds?: string[];
  productId?: number | string;
}): Promise<{
  removedRetailerIds: string[];
  metaApiMode: 'live' | 'preview';
  metaResponse?: unknown;
}> {
  const retailerIds = new Set<string>(params.retailerIds || []);

  if (params.productId !== undefined) {
    const pid = String(params.productId);
    const map = loadMetaMap();
    for (const entry of Object.values(map)) {
      if (String(entry.productId) === pid || entry.sku === pid || entry.itemGroupId === pid) {
        retailerIds.add(entry.retailerId);
      }
    }
    const found = await findAnyProductForCheckoutOrSync(pid);
    if (found) {
      retailerIds.add(found.product.sku || String(found.product.id));
      for (const v of found.variations) {
        retailerIds.add(v.sku || `${found.product.id}-${v.id}`);
      }
    }
    const nativeProd = DEMO_PRODUCTS.find((p) => String(p.id) === pid || p.sku === pid);
    if (nativeProd) {
      retailerIds.add(nativeProd.sku || String(nativeProd.id));
      for (const v of DEMO_VARIATIONS[nativeProd.id] || []) {
        retailerIds.add(v.sku || `${nativeProd.id}-${v.id}`);
      }
    }
  }

  const targetIds = Array.from(retailerIds).filter(Boolean);
  if (targetIds.length === 0) {
    throw new Error('Provide retailerIds or productId to remove from Meta Catalog.');
  }

  removeMetaMapEntries(targetIds);

  const { accessToken, catalogId } = getMetaCredentials();
  if (accessToken && catalogId) {
    const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(catalogId)}/items_batch`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        item_type: 'PRODUCT_ITEM',
        requests: targetIds.map((rid) => ({
          method: 'DELETE',
          retailer_id: rid,
        })),
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        (data as { error?: { message?: string } })?.error?.message ||
          `Meta Graph API remove failed with HTTP ${res.status}`
      );
    }

    return {
      removedRetailerIds: targetIds,
      metaApiMode: 'live',
      metaResponse: data,
    };
  }

  return {
    removedRetailerIds: targetIds,
    metaApiMode: 'preview',
  };
}

export interface ResolvedCatalogObject {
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
  attributes?: Array<{ name: string; option: string }>;
  stockStatus?: string;
  maxStock?: number | null;
  error?: string;
}

export async function resolveCatalogIdentifier(
  rawId: string,
  siteOrigin?: string
): Promise<ResolvedCatalogObject> {
  const input = rawId.trim();
  if (!input) {
    return { inputId: rawId, resolved: false, error: 'Empty product identifier.' };
  }

  const origin = siteOrigin || getPublicSiteOrigin();

  // 1. Check local Meta Catalog map first (numeric Meta item ID or retailer_id)
  const localMap = loadMetaMap();
  const mapped = localMap[`meta:${input}`] || localMap[input];
  if (mapped) {
    const byMapped = await resolveDirectNativeOrWoo(
      String(mapped.variationId ? mapped.productId : mapped.sku || mapped.productId),
      mapped.variationId,
      origin
    );
    if (byMapped) {
      return { ...byMapped, inputId: rawId };
    }
  }

  // 2. Direct lookup across unified catalog store (WC, native, Meta imports)
  const direct = await resolveDirectNativeOrWoo(input, undefined, origin);
  if (direct) {
    return { ...direct, inputId: rawId };
  }

  // 3. Fallback: if numeric Meta Catalog item ID & META_ACCESS_TOKEN exists, query Meta Graph API
  const { accessToken } = getMetaCredentials();
  if (/^\d{6,25}$/.test(input) && accessToken) {
    try {
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(
          input
        )}?fields=id,retailer_id,name,price,image_url,product_group{retailer_id}`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );
      if (res.ok) {
        const metaItem = (await res.json()) as {
          id?: string;
          retailer_id?: string;
          name?: string;
        };
        if (metaItem.retailer_id) {
          const matchedFromMeta = await resolveDirectNativeOrWoo(
            metaItem.retailer_id,
            undefined,
            origin
          );
          if (matchedFromMeta) {
            saveMetaMapEntries([
              {
                metaCatalogItemId: input,
                retailerId: metaItem.retailer_id,
                itemGroupId: matchedFromMeta.sku || String(matchedFromMeta.productId),
                productId: matchedFromMeta.productId!,
                variationId: matchedFromMeta.variationId,
                sku: matchedFromMeta.sku || metaItem.retailer_id,
                slug: matchedFromMeta.slug || '',
                name: matchedFromMeta.name || metaItem.name || '',
                image_link: matchedFromMeta.image || '',
                additional_image_link: [],
                source: matchedFromMeta.source === 'woocommerce' ? 'woocommerce' : 'native',
                syncedAt: new Date().toISOString(),
              },
            ]);
            return {
              ...matchedFromMeta,
              inputId: rawId,
              source: 'meta_graph',
            };
          }
        }
      }
    } catch {
      // Fall through to unresolved state
    }
  }

  return {
    inputId: rawId,
    resolved: false,
    error: `Unable to resolve product or Meta catalog identifier "${rawId}".`,
  };
}

async function resolveDirectNativeOrWoo(
  identifier: string,
  explicitVariationId?: number,
  origin?: string
): Promise<ResolvedCatalogObject | null> {
  const lower = identifier.toLowerCase();

  // Check unified catalog (native, WC overrides, Meta imports)
  const found = await findAnyProductForCheckoutOrSync(identifier, origin);
  if (found) {
    const normalized = resolveProductAndVariationImages(found.product, found.variations, origin);
    const targetVar = normalized.variations.find(
      (v) =>
        (explicitVariationId && v.id === explicitVariationId) ||
        String(v.id) === identifier ||
        (v.sku && v.sku.toLowerCase() === lower)
    );
    return {
      inputId: identifier,
      resolved: true,
      source:
        found.source === 'meta'
          ? 'meta_graph'
          : found.source === 'woocommerce'
            ? 'woocommerce'
            : 'native',
      productId: normalized.product.id,
      variationId: targetVar?.id,
      sku: targetVar?.sku || normalized.product.sku,
      slug: normalized.product.slug,
      name: normalized.product.name,
      priceUsd: Number(
        targetVar?.price || normalized.product.price || normalized.product.regular_price || 0
      ),
      regularPriceUsd: Number(
        targetVar?.regular_price || normalized.product.regular_price || normalized.product.price || 0
      ),
      image: targetVar?.image?.src || normalized.image_link,
      attributes: targetVar?.attributes.map((a) => ({ name: a.name, option: a.option })) || [],
      stockStatus: targetVar?.stock_status || normalized.product.stock_status,
      maxStock: targetVar
        ? targetVar.manage_stock
          ? targetVar.stock_quantity
          : null
        : normalized.product.manage_stock
          ? normalized.product.stock_quantity
          : null,
    };
  }

  // Fallback direct live WooCommerce single-item lookup if configured
  if (getWooEnvConfig()) {
    try {
      const detail = await getProductBySlugOrId(identifier);
      if (detail?.product) {
        const normalized = resolveProductAndVariationImages(
          detail.product,
          detail.variations || [],
          origin
        );
        const targetVar = explicitVariationId
          ? normalized.variations.find((v) => v.id === explicitVariationId)
          : undefined;
        return {
          inputId: identifier,
          resolved: true,
          source: 'woocommerce',
          productId: normalized.product.id,
          variationId: targetVar?.id,
          sku: targetVar?.sku || normalized.product.sku,
          slug: normalized.product.slug,
          name: normalized.product.name,
          priceUsd: Number(
            targetVar?.price || normalized.product.price || normalized.product.regular_price || 0
          ),
          regularPriceUsd: Number(
            targetVar?.regular_price || normalized.product.regular_price || normalized.product.price || 0
          ),
          image: targetVar?.image?.src || normalized.image_link,
          attributes: targetVar?.attributes.map((a) => ({ name: a.name, option: a.option })) || [],
          stockStatus: targetVar?.stock_status || normalized.product.stock_status,
          maxStock: targetVar
            ? targetVar.manage_stock
              ? targetVar.stock_quantity
              : null
            : normalized.product.manage_stock
              ? normalized.product.stock_quantity
              : null,
        };
      }
    } catch {
      // Ignore WC miss
    }
  }

  return null;
}

export async function resolveMetaAndStoreIds(
  ids: string[],
  siteOrigin?: string
): Promise<ResolvedCatalogObject[]> {
  return Promise.all(ids.map((id) => resolveCatalogIdentifier(id, siteOrigin)));
}
