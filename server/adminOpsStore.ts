import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { normalizeCurrency, type SupportedCurrency } from '../src/lib/currency.js';
import type {
  AdminOrderLineItem,
  AdminOrderRecord,
  AdminOrdersResponse,
  AdminOrderStatus,
  AdminOrderUpdateInput,
  PublicStoreConfigResponse,
  SocialLinksConfig,
  StoreSettingsConfig,
  WCOrder,
} from '../src/types/woocommerce.js';
import {
  deleteWooOrder,
  getAdminWooOrders,
  isWooCommerceConfigured,
  updateWooOrder,
} from './woocommerce.js';

interface WcOrderMetaOverride {
  status?: AdminOrderStatus;
  awbTrackingNumber?: string;
  adminNotes?: string;
  paymentReference?: string;
  updatedAt: string;
}

interface AdminOpsPersistedState {
  orders: AdminOrderRecord[];
  ordersSeeded: boolean;
  deletedOrderIds: number[];
  wcOrderMeta: Record<string, WcOrderMetaOverride>;
  socialConfig: SocialLinksConfig;
  storeSettings: StoreSettingsConfig;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const OPS_STATE_FILE = path.join(DATA_DIR, 'admin-ops-state.json');

export const DEFAULT_SOCIAL_CONFIG: SocialLinksConfig = {
  instagram: 'https://instagram.com/fiftydollarshop',
  facebook: 'https://facebook.com/fiftydollarshop',
  youtube: 'https://youtube.com/@fiftydollarshop',
  tiktok: 'https://tiktok.com/@fiftydollarshop',
  twitter: 'https://x.com/fiftydollarshop',
  whatsapp: 'https://wa.me/61400000050',
  pinterest: 'https://pinterest.com/fiftydollarshop',
  communityTag: '@fiftydollarshop',
  communityHashtag: '#ArtOfBetterLiving',
  communityDescription:
    'Curated essentials across Electronics, Fashion, and Home & Living — selected for quiet materiality, architectural clarity, and enduring daily utility.',
  updatedAt: new Date().toISOString(),
};

export const DEFAULT_STORE_SETTINGS: StoreSettingsConfig = {
  baseCurrency: 'AUD',
  autoGenerateAwb: true,
  updatedAt: new Date().toISOString(),
};

function createSeedDemoOrders(): AdminOrderRecord[] {
  const now = Date.now();
  return [
    {
      id: 1041,
      orderId: 'FDS-1041',
      status: 'Processing',
      customerType: 'VIP MEMBER',
      customerName: 'Elena Vance',
      email: 'elena.vance@atelier-example.com',
      phone: '+61 412 884 910',
      address: '42 Crown Street, Surry Hills',
      city: 'Sydney',
      state: 'NSW',
      postalCode: '2010',
      country: 'AU',
      awbTrackingNumber: '',
      adminNotes: 'Gift wrap requested in matte ivory linen.',
      paymentReference: 'ord_ref_9041AU',
      paymentVerified: true,
      paymentMethodTitle: 'Cash on Delivery',
      currency: 'AUD',
      subtotal: 246.38,
      couponCode: 'LUXE20',
      discount: 49.28,
      shipping: 0,
      total: 197.1,
      createdAt: new Date(now - 2 * 3600 * 1000).toISOString(),
      items: [
        {
          name: 'Premium Wireless Headphones',
          sku: 'LM-AUD-01-OBG',
          variant: 'Obsidian Gold',
          quantity: 1,
          unitPrice: 246.38,
          lineTotal: 246.38,
        },
      ],
      source: 'sample',
    },
    {
      id: 1042,
      orderId: 'FDS-1042',
      status: 'Shipped',
      customerType: 'GUEST ORDER',
      customerName: 'Marcus Sterling',
      email: 'm.sterling@nordic-example.com',
      phone: '+1 212 555 0184',
      address: '118 Mercer Street, Suite 4B',
      city: 'New York',
      state: 'NY',
      postalCode: '10012',
      country: 'US',
      awbTrackingNumber: 'TRK-US8492014',
      adminNotes: 'Dispatched via priority air courier.',
      paymentReference: 'ord_ref_9042US',
      paymentVerified: true,
      paymentMethodTitle: 'Direct Bank Transfer',
      currency: 'USD',
      subtotal: 199.99,
      discount: 0,
      shipping: 0,
      total: 199.99,
      createdAt: new Date(now - 26 * 3600 * 1000).toISOString(),
      items: [
        {
          name: 'Smart Fitness Watch',
          sku: 'LM-WTC-02',
          variant: 'Brushed Gold · Saddle',
          quantity: 1,
          unitPrice: 129.99,
          lineTotal: 129.99,
        },
        {
          name: 'Wireless Earbuds Pro',
          sku: 'LM-EBD-03',
          variant: 'Ivory Ceramic',
          quantity: 1,
          unitPrice: 70.0,
          lineTotal: 70.0,
        },
      ],
      source: 'sample',
    },
    {
      id: 1043,
      orderId: 'FDS-1043',
      status: 'Delivered',
      customerType: 'VIP MEMBER',
      customerName: 'Claire Moreau',
      email: 'claire.moreau@studio-example.co.uk',
      phone: '+44 20 7946 0821',
      address: '19 Redchurch Street, Shoreditch',
      city: 'London',
      state: 'LDN',
      postalCode: 'E2 7DJ',
      country: 'GB',
      awbTrackingNumber: 'TRK-GB3190442',
      adminNotes: 'Signed for at studio reception.',
      paymentReference: 'ord_ref_9043GB',
      paymentVerified: true,
      paymentMethodTitle: 'Cash on Delivery',
      currency: 'GBP',
      subtotal: 142.2,
      discount: 0,
      shipping: 0,
      total: 142.2,
      createdAt: new Date(now - 74 * 3600 * 1000).toISOString(),
      items: [
        {
          name: '4K Digital Camera',
          sku: 'LM-CAM-04',
          variant: 'Obsidian Matte',
          quantity: 1,
          unitPrice: 142.2,
          lineTotal: 142.2,
        },
      ],
      source: 'sample',
    },
    {
      id: 1044,
      orderId: 'FDS-1044',
      status: 'Processing',
      customerType: 'GUEST ORDER',
      customerName: 'Liam Henderson',
      email: 'liam.h@melbourne-example.au',
      phone: '+61 403 910 227',
      address: '215 Gertrude Street, Fitzroy',
      city: 'Melbourne',
      state: 'VIC',
      postalCode: '3065',
      country: 'AU',
      awbTrackingNumber: '',
      adminNotes: '',
      paymentReference: 'ord_ref_9044AU',
      paymentVerified: true,
      paymentMethodTitle: 'Cash on Delivery',
      currency: 'AUD',
      subtotal: 138.58,
      discount: 0,
      shipping: 0,
      total: 138.58,
      createdAt: new Date(now - 5 * 3600 * 1000).toISOString(),
      items: [
        {
          name: 'Leather Backpack',
          sku: 'LM-BAG-05',
          variant: 'Obsidian Calfskin',
          quantity: 1,
          unitPrice: 138.58,
          lineTotal: 138.58,
        },
      ],
      source: 'sample',
    },
  ];
}

const memoryOpsState: AdminOpsPersistedState = {
  orders: createSeedDemoOrders(),
  ordersSeeded: true,
  deletedOrderIds: [],
  wcOrderMeta: {},
  socialConfig: { ...DEFAULT_SOCIAL_CONFIG },
  storeSettings: { ...DEFAULT_STORE_SETTINGS },
};
let opsHydrated = false;

function cloneOpsState(s: AdminOpsPersistedState): AdminOpsPersistedState {
  return {
    orders: s.orders.map((o) => ({ ...o, items: o.items.map((i) => ({ ...i })) })),
    ordersSeeded: s.ordersSeeded,
    deletedOrderIds: [...s.deletedOrderIds],
    wcOrderMeta: { ...s.wcOrderMeta },
    socialConfig: { ...s.socialConfig },
    storeSettings: { ...s.storeSettings },
  };
}

function loadOpsState(): AdminOpsPersistedState {
  if (!opsHydrated) {
    opsHydrated = true;
    try {
      if (fs.existsSync(OPS_STATE_FILE)) {
        const parsed = JSON.parse(
          fs.readFileSync(OPS_STATE_FILE, 'utf8')
        ) as Partial<AdminOpsPersistedState>;
        if (Array.isArray(parsed.orders)) {
          memoryOpsState.orders = parsed.orders.map((raw) => {
            const legacy = raw as AdminOrderRecord & {
              stripeChargeId?: string;
              stripeVerified?: boolean;
            };
            return {
              ...legacy,
              paymentReference:
                legacy.paymentReference || legacy.stripeChargeId || `ord_ref_${legacy.id}`,
              paymentVerified:
                typeof legacy.paymentVerified === 'boolean'
                  ? legacy.paymentVerified
                  : Boolean(legacy.stripeVerified ?? true),
            };
          });
          memoryOpsState.ordersSeeded = parsed.ordersSeeded ?? true;
        }
        if (Array.isArray(parsed.deletedOrderIds)) {
          memoryOpsState.deletedOrderIds = parsed.deletedOrderIds
            .map(Number)
            .filter((n) => Number.isFinite(n));
        }
        if (parsed.wcOrderMeta && typeof parsed.wcOrderMeta === 'object') {
          memoryOpsState.wcOrderMeta = parsed.wcOrderMeta;
        }
        if (parsed.socialConfig && typeof parsed.socialConfig === 'object') {
          memoryOpsState.socialConfig = {
            ...DEFAULT_SOCIAL_CONFIG,
            ...parsed.socialConfig,
          };
        }
        if (parsed.storeSettings && typeof parsed.storeSettings === 'object') {
          memoryOpsState.storeSettings = {
            ...DEFAULT_STORE_SETTINGS,
            ...parsed.storeSettings,
            baseCurrency: normalizeCurrency(parsed.storeSettings.baseCurrency, 'AUD'),
          };
        }
      }
    } catch {
      // Fallback to in-memory defaults
    }
  }
  return cloneOpsState(memoryOpsState);
}

function saveOpsState(next: AdminOpsPersistedState): void {
  memoryOpsState.orders = next.orders.map((o) => ({ ...o, items: o.items.map((i) => ({ ...i })) }));
  memoryOpsState.ordersSeeded = next.ordersSeeded;
  memoryOpsState.deletedOrderIds = Array.from(new Set(next.deletedOrderIds));
  memoryOpsState.wcOrderMeta = { ...next.wcOrderMeta };
  memoryOpsState.socialConfig = { ...next.socialConfig };
  memoryOpsState.storeSettings = { ...next.storeSettings };
  opsHydrated = true;

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(OPS_STATE_FILE, JSON.stringify(memoryOpsState, null, 2));
  } catch {
    // Ignore read-only serverless fs
  }
}

export function generateTrackingNumber(countryCode = 'AU'): string {
  const cleanCountry = (countryCode || 'AU').replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 2) || 'AU';
  const rand = crypto.randomInt(1000000, 9999999);
  return `TRK-${cleanCountry}${rand}`;
}

function mapWcStatusToAdmin(wcStatus: string): AdminOrderStatus {
  const s = (wcStatus || '').toLowerCase();
  if (s === 'completed' || s === 'delivered') return 'Delivered';
  if (s === 'shipped' || s === 'dispatched') return 'Shipped';
  if (s === 'cancelled' || s === 'refunded' || s === 'failed') return 'Cancelled';
  return 'Processing';
}

function mapAdminStatusToWc(status: AdminOrderStatus): string {
  switch (status) {
    case 'Delivered':
      return 'completed';
    case 'Cancelled':
      return 'cancelled';
    case 'Shipped':
      return 'processing';
    case 'Processing':
    default:
      return 'processing';
  }
}

function mapWcOrderToAdminRecord(
  wc: WCOrder,
  override?: WcOrderMetaOverride
): AdminOrderRecord {
  const fullName = `${wc.shipping?.first_name || wc.billing?.first_name || ''} ${
    wc.shipping?.last_name || wc.billing?.last_name || ''
  }`.trim();
  const subtotalNum = Number(
    wc.subtotal ||
      wc.line_items?.reduce((s, li) => s + Number(li.subtotal || li.total || 0), 0) ||
      wc.total ||
      0
  );
  const discountNum = Number(wc.discount_total || 0);
  const totalNum = Number(wc.total || Math.max(0, subtotalNum - discountNum));

  return {
    id: wc.id,
    orderId: `FDS-${wc.number || wc.id}`,
    status: override?.status || mapWcStatusToAdmin(wc.status),
    customerType: wc.customer_id && wc.customer_id > 0 ? 'VIP MEMBER' : 'GUEST ORDER',
    customerName: fullName || wc.billing?.email || 'Store Customer',
    email: wc.billing?.email || '',
    phone: wc.billing?.phone || '',
    address: [wc.shipping?.address_1 || wc.billing?.address_1, wc.shipping?.address_2 || wc.billing?.address_2]
      .filter(Boolean)
      .join(', '),
    city: wc.shipping?.city || wc.billing?.city || '',
    state: wc.shipping?.state || wc.billing?.state || '',
    postalCode: wc.shipping?.postcode || wc.billing?.postcode || '',
    country: wc.shipping?.country || wc.billing?.country || 'AU',
    awbTrackingNumber: override?.awbTrackingNumber || '',
    adminNotes: override?.adminNotes || '',
    paymentReference: override?.paymentReference || `wc_pay_${wc.id}`,
    paymentVerified: Boolean(override?.paymentReference || wc.payment_method),
    paymentMethodTitle: wc.payment_method_title || wc.payment_method || 'Direct Checkout',
    currency: normalizeCurrency(wc.currency, 'AUD'),
    subtotal: Math.round(subtotalNum * 100) / 100,
    couponCode: wc.coupon_lines?.[0]?.code,
    discount: Math.round(discountNum * 100) / 100,
    shipping: 0,
    total: Math.round(totalNum * 100) / 100,
    createdAt: wc.date_created || new Date().toISOString(),
    items: (wc.line_items || []).map((li) => ({
      name: li.name,
      sku: li.sku || String(li.product_id),
      variant: li.meta_data?.map((m) => m.display_value || m.value).filter(Boolean).join(' · ') || undefined,
      quantity: li.quantity,
      unitPrice: Number(li.price || 0),
      lineTotal: Number(li.total || li.subtotal || 0),
    })),
    source: 'woocommerce',
  };
}

export function recordPlacedCheckoutOrder(input: {
  order: WCOrder;
  customerId?: number;
  currency: SupportedCurrency;
  subtotal: number;
  discount: number;
  total: number;
  couponCode?: string;
  items: AdminOrderLineItem[];
}): AdminOrderRecord {
  const state = loadOpsState();
  const autoAwb = state.storeSettings.autoGenerateAwb
    ? generateTrackingNumber(input.order.shipping?.country || input.order.billing?.country || 'AU')
    : '';

  const fullName = `${input.order.shipping?.first_name || input.order.billing?.first_name || ''} ${
    input.order.shipping?.last_name || input.order.billing?.last_name || ''
  }`.trim();

  const record: AdminOrderRecord = {
    id: input.order.id,
    orderId: `FDS-${input.order.number || input.order.id}`,
    status: autoAwb ? 'Shipped' : 'Processing',
    customerType: input.customerId && input.customerId > 0 ? 'VIP MEMBER' : 'GUEST ORDER',
    customerName: fullName || input.order.billing?.email || 'Guest Customer',
    email: input.order.billing?.email || '',
    phone: input.order.billing?.phone || '',
    address: [
      input.order.shipping?.address_1 || input.order.billing?.address_1,
      input.order.shipping?.address_2 || input.order.billing?.address_2,
    ]
      .filter(Boolean)
      .join(', '),
    city: input.order.shipping?.city || input.order.billing?.city || '',
    state: input.order.shipping?.state || input.order.billing?.state || '',
    postalCode: input.order.shipping?.postcode || input.order.billing?.postcode || '',
    country: input.order.shipping?.country || input.order.billing?.country || 'AU',
    awbTrackingNumber: autoAwb,
    adminNotes: input.order.customer_note || '',
    paymentReference: `ord_ref_${input.order.id}_${crypto.randomBytes(3).toString('hex')}`,
    paymentVerified: Boolean(input.order.payment_method),
    paymentMethodTitle:
      input.order.payment_method_title || input.order.payment_method || 'Direct Checkout',
    currency: normalizeCurrency(input.currency, state.storeSettings.baseCurrency),
    subtotal: Math.round(input.subtotal * 100) / 100,
    couponCode: input.couponCode,
    discount: Math.round(input.discount * 100) / 100,
    shipping: 0,
    total: Math.round(input.total * 100) / 100,
    createdAt: input.order.date_created || new Date().toISOString(),
    items: input.items,
    source: isWooCommerceConfigured() ? 'woocommerce' : 'checkout',
  };

  if (autoAwb) {
    state.wcOrderMeta[String(record.id)] = {
      status: record.status,
      awbTrackingNumber: autoAwb,
      adminNotes: record.adminNotes,
      paymentReference: record.paymentReference,
      updatedAt: new Date().toISOString(),
    };
  }

  state.orders = [record, ...state.orders.filter((o) => o.id !== record.id)];
  saveOpsState(state);
  return record;
}

export async function getAdminOrders(): Promise<AdminOrdersResponse> {
  const state = loadOpsState();
  const deletedSet = new Set(state.deletedOrderIds);
  const byId = new Map<number, AdminOrderRecord>();

  for (const local of state.orders) {
    if (!deletedSet.has(local.id)) {
      byId.set(local.id, local);
    }
  }

  if (isWooCommerceConfigured()) {
    try {
      const wcOrders = await getAdminWooOrders(50);
      for (const wc of wcOrders) {
        if (deletedSet.has(wc.id)) continue;
        const override = state.wcOrderMeta[String(wc.id)];
        const mapped = mapWcOrderToAdminRecord(wc, override);
        const existingLocal = byId.get(wc.id);
        byId.set(wc.id, {
          ...mapped,
          awbTrackingNumber: override?.awbTrackingNumber ?? existingLocal?.awbTrackingNumber ?? '',
          adminNotes: override?.adminNotes ?? existingLocal?.adminNotes ?? '',
          status: override?.status ?? existingLocal?.status ?? mapped.status,
          paymentReference:
            override?.paymentReference || existingLocal?.paymentReference || mapped.paymentReference,
        });
      }
    } catch {
      // Keep local/demo orders accessible if WC fetch fails temporarily
    }
  }

  const orders = Array.from(byId.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );

  return {
    orders,
    counts: {
      all: orders.length,
      processing: orders.filter((o) => o.status === 'Processing').length,
      shipped: orders.filter((o) => o.status === 'Shipped').length,
      delivered: orders.filter((o) => o.status === 'Delivered').length,
      cancelled: orders.filter((o) => o.status === 'Cancelled').length,
    },
  };
}

export async function updateAdminOrder(
  id: number,
  patch: AdminOrderUpdateInput
): Promise<AdminOrderRecord> {
  const state = loadOpsState();
  const existingList = await getAdminOrders();
  const current = existingList.orders.find((o) => o.id === id);
  if (!current) {
    throw new Error(`Order #${id} not found.`);
  }

  const allowedStatuses: AdminOrderStatus[] = ['Processing', 'Shipped', 'Delivered', 'Cancelled'];
  const nextStatus =
    patch.status && allowedStatuses.includes(patch.status) ? patch.status : current.status;
  const nextAwb =
    typeof patch.awbTrackingNumber === 'string'
      ? patch.awbTrackingNumber.trim().slice(0, 64)
      : current.awbTrackingNumber;
  const nextNotes =
    typeof patch.adminNotes === 'string'
      ? patch.adminNotes.trim().slice(0, 1000)
      : current.adminNotes;

  const updated: AdminOrderRecord = {
    ...current,
    status: nextStatus,
    awbTrackingNumber: nextAwb,
    adminNotes: nextNotes,
  };

  state.wcOrderMeta[String(id)] = {
    status: nextStatus,
    awbTrackingNumber: nextAwb,
    adminNotes: nextNotes,
    paymentReference: current.paymentReference,
    updatedAt: new Date().toISOString(),
  };

  const idx = state.orders.findIndex((o) => o.id === id);
  if (idx >= 0) {
    state.orders[idx] = updated;
  } else {
    state.orders.unshift(updated);
  }
  saveOpsState(state);

  if (isWooCommerceConfigured() && current.source === 'woocommerce') {
    await updateWooOrder(id, {
      status: mapAdminStatusToWc(nextStatus),
    }).catch(() => {
      // Preserve local update if remote WC API rejects custom state
    });
  }

  return updated;
}

export async function deleteAdminOrder(id: number): Promise<{ deletedId: number }> {
  const state = loadOpsState();
  const current = state.orders.find((o) => o.id === id);

  if (isWooCommerceConfigured() && current?.source === 'woocommerce') {
    await deleteWooOrder(id).catch(() => {
      // Proceed with local removal
    });
  }

  state.orders = state.orders.filter((o) => o.id !== id);
  delete state.wcOrderMeta[String(id)];
  if (!state.deletedOrderIds.includes(id)) {
    state.deletedOrderIds.push(id);
  }
  saveOpsState(state);
  return { deletedId: id };
}

export async function restoreSampleDemoOrders(): Promise<AdminOrdersResponse> {
  const state = loadOpsState();
  const seeds = createSeedDemoOrders();
  const seedIds = new Set(seeds.map((s) => s.id));

  state.deletedOrderIds = state.deletedOrderIds.filter((id) => !seedIds.has(id));
  const nonSeedOrders = state.orders.filter((o) => !seedIds.has(o.id));
  state.orders = [...nonSeedOrders, ...seeds];
  state.ordersSeeded = true;
  saveOpsState(state);

  return getAdminOrders();
}

function sanitizeSocialUrl(raw: unknown, fieldName: string): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`${fieldName} must be a valid URL starting with https:// or http://`);
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`${fieldName} URL must use https:// or http://`);
  }
  return parsed.toString();
}

export function getSocialLinksConfig(): SocialLinksConfig {
  return loadOpsState().socialConfig;
}

export function updateSocialLinksConfig(patch: Partial<SocialLinksConfig>): SocialLinksConfig {
  const state = loadOpsState();
  const current = state.socialConfig;

  const next: SocialLinksConfig = {
    instagram:
      patch.instagram !== undefined
        ? sanitizeSocialUrl(patch.instagram, 'Instagram')
        : current.instagram,
    facebook:
      patch.facebook !== undefined
        ? sanitizeSocialUrl(patch.facebook, 'Facebook')
        : current.facebook,
    youtube:
      patch.youtube !== undefined
        ? sanitizeSocialUrl(patch.youtube, 'YouTube')
        : current.youtube,
    tiktok:
      patch.tiktok !== undefined ? sanitizeSocialUrl(patch.tiktok, 'TikTok') : current.tiktok,
    twitter:
      patch.twitter !== undefined
        ? sanitizeSocialUrl(patch.twitter, 'X / Twitter')
        : current.twitter,
    whatsapp:
      patch.whatsapp !== undefined
        ? sanitizeSocialUrl(patch.whatsapp, 'WhatsApp')
        : current.whatsapp,
    pinterest:
      patch.pinterest !== undefined
        ? sanitizeSocialUrl(patch.pinterest, 'Pinterest')
        : current.pinterest,
    communityTag:
      typeof patch.communityTag === 'string'
        ? patch.communityTag.trim().slice(0, 60)
        : current.communityTag,
    communityHashtag:
      typeof patch.communityHashtag === 'string'
        ? patch.communityHashtag.trim().slice(0, 60)
        : current.communityHashtag,
    communityDescription:
      typeof patch.communityDescription === 'string'
        ? patch.communityDescription.trim().slice(0, 400)
        : current.communityDescription,
    updatedAt: new Date().toISOString(),
  };

  state.socialConfig = next;
  saveOpsState(state);
  return next;
}

export function resetSocialLinksConfig(): SocialLinksConfig {
  const state = loadOpsState();
  state.socialConfig = {
    ...DEFAULT_SOCIAL_CONFIG,
    updatedAt: new Date().toISOString(),
  };
  saveOpsState(state);
  return state.socialConfig;
}

export function getStoreSettingsConfig(): StoreSettingsConfig {
  return loadOpsState().storeSettings;
}

export function updateStoreSettingsConfig(
  patch: Partial<StoreSettingsConfig>
): StoreSettingsConfig {
  const state = loadOpsState();
  const current = state.storeSettings;
  const next: StoreSettingsConfig = {
    baseCurrency:
      patch.baseCurrency !== undefined
        ? normalizeCurrency(patch.baseCurrency, 'AUD')
        : current.baseCurrency,
    autoGenerateAwb:
      typeof patch.autoGenerateAwb === 'boolean'
        ? patch.autoGenerateAwb
        : current.autoGenerateAwb,
    updatedAt: new Date().toISOString(),
  };
  state.storeSettings = next;
  saveOpsState(state);
  return next;
}

export function getPublicStoreConfig(): PublicStoreConfigResponse {
  const state = loadOpsState();
  return {
    socialConfig: state.socialConfig,
    settings: state.storeSettings,
  };
}
