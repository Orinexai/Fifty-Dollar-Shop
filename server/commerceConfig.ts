import type { WCImage, WCProduct, WCVariation } from '../src/types/woocommerce.js';

export interface WooEnvConfig {
  storeUrl: string;
  consumerKey: string;
  consumerSecret: string;
}

export function getPublicSiteOrigin(reqHost?: string, reqProto?: string): string {
  const configured = (process.env.SITE_URL || process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured && /^https?:\/\//i.test(configured)) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'http:' && !parsed.hostname.includes('localhost') && !parsed.hostname.startsWith('127.')) {
        parsed.protocol = 'https:';
      }
      return parsed.origin;
    } catch {
      // fall through
    }
  }
  if (reqHost) {
    const cleanHost = reqHost.split(',')[0].trim();
    const isLocal = cleanHost.startsWith('localhost') || cleanHost.startsWith('127.');
    const proto = isLocal ? (reqProto || 'http') : 'https';
    return `${proto}://${cleanHost}`;
  }
  return 'https://example.com';
}

export function getWooEnvConfig(): WooEnvConfig | null {
  const storeUrl = (process.env.WOOCOMMERCE_URL || process.env.WC_STORE_URL || '')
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

  if (!storeUrl || !consumerKey || !consumerSecret) {
    return null;
  }

  try {
    const parsed = new URL(storeUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const lower = parsed.hostname.toLowerCase();
    if (
      lower === '169.254.169.254' ||
      lower === 'metadata.google.internal' ||
      lower === '0.0.0.0'
    ) {
      return null;
    }
    return {
      storeUrl: parsed.origin + parsed.pathname.replace(/\/+$/, ''),
      consumerKey,
      consumerSecret,
    };
  } catch {
    return null;
  }
}

export function normalizeImageUrl(
  rawUrl: string | undefined | null,
  siteOrigin?: string
): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';

  // Strip WooCommerce size suffixes (-300x300, -150x150, etc.) to preserve full resolution
  const stripWpResizeSuffix = (pathname: string) =>
    pathname.replace(/-\d{2,4}x\d{2,4}(\.(?:jpe?g|png|webp|avif))$/i, '$1');

  if (trimmed.startsWith('/')) {
    const base = (siteOrigin || getPublicSiteOrigin()).replace(/\/+$/, '');
    const cleanPath = stripWpResizeSuffix(trimmed);
    return `${base}${cleanPath}`;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    if (
      parsed.protocol === 'http:' &&
      !parsed.hostname.includes('localhost') &&
      !parsed.hostname.startsWith('127.')
    ) {
      parsed.protocol = 'https:';
    }
    parsed.pathname = stripWpResizeSuffix(parsed.pathname);
    return parsed.toString();
  } catch {
    return '';
  }
}

export interface ProductLikeVariantSource {
  images?: Array<WCImage | string>;
  variants?: Array<{ id?: number; sku?: string; image?: WCImage | string | null; color?: string; size?: string }>;
  colors?: Array<{ name?: string; image?: WCImage | string | null }>;
  sizeImageMap?: Record<string, string>;
}

export function resolveProductAndVariationImages(
  product: WCProduct & ProductLikeVariantSource,
  variations: WCVariation[] = [],
  siteOrigin?: string
): {
  image_link: string;
  additional_image_link: string[];
  product: WCProduct;
  variations: WCVariation[];
} {
  const imageCandidates: string[] = [];

  for (const img of product.images || []) {
    const src = typeof img === 'string' ? img : img?.src;
    const norm = normalizeImageUrl(src, siteOrigin);
    if (norm && !imageCandidates.includes(norm)) {
      imageCandidates.push(norm);
    }
  }

  for (const v of variations) {
    const norm = normalizeImageUrl(v.image?.src, siteOrigin);
    if (norm && !imageCandidates.includes(norm)) {
      imageCandidates.push(norm);
    }
  }

  for (const v of product.variants || []) {
    const src = typeof v.image === 'string' ? v.image : v.image?.src;
    const norm = normalizeImageUrl(src, siteOrigin);
    if (norm && !imageCandidates.includes(norm)) {
      imageCandidates.push(norm);
    }
  }

  for (const c of product.colors || []) {
    const src = typeof c.image === 'string' ? c.image : c.image?.src;
    const norm = normalizeImageUrl(src, siteOrigin);
    if (norm && !imageCandidates.includes(norm)) {
      imageCandidates.push(norm);
    }
  }

  if (product.sizeImageMap) {
    for (const src of Object.values(product.sizeImageMap)) {
      const norm = normalizeImageUrl(src, siteOrigin);
      if (norm && !imageCandidates.includes(norm)) {
        imageCandidates.push(norm);
      }
    }
  }

  const primaryImageLink = imageCandidates[0] || '';
  const fallbackImageObj: WCImage | null = primaryImageLink
    ? {
        id: product.images?.[0]?.id || 1,
        src: primaryImageLink,
        name: product.name,
        alt: product.images?.[0]?.alt || product.name,
      }
    : null;

  const normalizedProductImages: WCImage[] =
    (product.images || []).length > 0
      ? product.images.map((img, idx) => ({
          ...img,
          src: normalizeImageUrl(img.src, siteOrigin) || primaryImageLink,
          alt: img.alt || `${product.name} view ${idx + 1}`,
        }))
      : fallbackImageObj
        ? [fallbackImageObj]
        : [];

  const normalizedVariations: WCVariation[] = variations.map((v) => {
    const directImg = normalizeImageUrl(v.image?.src, siteOrigin);
    const colorAttr = v.attributes.find((a) => /colou?r/i.test(a.name))?.option;
    const sizeAttr = v.attributes.find((a) => /size/i.test(a.name))?.option;

    const colorFallback = colorAttr
      ? normalizeImageUrl(
          typeof product.colors?.find((c) => c.name?.toLowerCase() === colorAttr.toLowerCase())?.image === 'string'
            ? (product.colors?.find((c) => c.name?.toLowerCase() === colorAttr.toLowerCase())?.image as string)
            : (product.colors?.find((c) => c.name?.toLowerCase() === colorAttr.toLowerCase())?.image as WCImage | undefined)?.src,
          siteOrigin
        )
      : '';
    const sizeFallback =
      sizeAttr && product.sizeImageMap ? normalizeImageUrl(product.sizeImageMap[sizeAttr], siteOrigin) : '';

    const resolvedSrc = directImg || colorFallback || sizeFallback || primaryImageLink;

    return {
      ...v,
      image: resolvedSrc
        ? {
            id: v.image?.id || v.id,
            src: resolvedSrc,
            name: v.image?.name || `${product.name} ${v.sku || ''}`.trim(),
            alt: v.image?.alt || `${product.name} variant`,
          }
        : null,
    };
  });

  return {
    image_link: primaryImageLink,
    additional_image_link: imageCandidates.slice(1, 10),
    product: {
      ...product,
      images: normalizedProductImages,
    },
    variations: normalizedVariations,
  };
}
