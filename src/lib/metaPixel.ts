declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: (...args: unknown[]) => void;
  }
}

const PIXEL_ID = (import.meta.env.VITE_META_PIXEL_ID || '').trim();

let pixelInitialized = false;
let lastPageUrl = '';
let lastViewKey = '';
let lastCheckoutKey = '';
const purchasedOrderKeys = new Set<string>();

function ensurePixelLoaded(): boolean {
  if (!PIXEL_ID || typeof window === 'undefined') {
    return false;
  }

  if (pixelInitialized && typeof window.fbq === 'function') {
    return true;
  }

  if (!window.fbq) {
    const n: ((...args: unknown[]) => void) & {
      callMethod?: (...args: unknown[]) => void;
      queue: unknown[];
      push: (...args: unknown[]) => void;
      loaded: boolean;
      version: string;
    } = Object.assign(
      function (...args: unknown[]) {
        if (n.callMethod) {
          n.callMethod(...args);
        } else {
          n.queue.push(args);
        }
      },
      {
        queue: [] as unknown[],
        push: (...args: unknown[]) => {
          n.queue.push(args);
        },
        loaded: true,
        version: '2.0',
      }
    );

    window.fbq = n;
    window._fbq = n;

    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    const firstScript = document.getElementsByTagName('script')[0];
    firstScript?.parentNode?.insertBefore(script, firstScript);
  }

  window.fbq('init', PIXEL_ID);
  pixelInitialized = true;
  return true;
}

export const metaPixel = {
  isEnabled: () => Boolean(PIXEL_ID),

  pageView: (pathWithQuery: string) => {
    if (lastPageUrl === pathWithQuery) return;
    lastPageUrl = pathWithQuery;
    if (!ensurePixelLoaded()) return;
    window.fbq?.('track', 'PageView');
  },

  viewContent: (params: {
    contentId: string;
    contentName: string;
    value: number;
    currency: string;
  }) => {
    const key = `${params.contentId}:${params.currency}`;
    if (lastViewKey === key) return;
    lastViewKey = key;
    if (!ensurePixelLoaded()) return;
    window.fbq?.('track', 'ViewContent', {
      content_ids: [params.contentId],
      content_name: params.contentName,
      content_type: 'product',
      value: params.value,
      currency: params.currency,
    });
  },

  addToCart: (params: {
    contentId: string;
    contentName: string;
    value: number;
    currency: string;
    quantity: number;
  }) => {
    if (!ensurePixelLoaded()) return;
    window.fbq?.('track', 'AddToCart', {
      content_ids: [params.contentId],
      content_name: params.contentName,
      content_type: 'product',
      value: params.value,
      currency: params.currency,
      num_items: params.quantity,
    });
  },

  initiateCheckout: (params: {
    contentIds: string[];
    value: number;
    currency: string;
    numItems: number;
  }) => {
    const key = `${params.contentIds.join(',')}:${params.value}:${params.currency}`;
    if (lastCheckoutKey === key || params.contentIds.length === 0) return;
    lastCheckoutKey = key;
    if (!ensurePixelLoaded()) return;
    window.fbq?.('track', 'InitiateCheckout', {
      content_ids: params.contentIds,
      content_type: 'product',
      value: params.value,
      currency: params.currency,
      num_items: params.numItems,
    });
  },

  purchase: (params: {
    orderKey: string;
    contentIds: string[];
    value: number;
    currency: string;
    numItems: number;
  }) => {
    if (!params.orderKey || purchasedOrderKeys.has(params.orderKey)) return;
    purchasedOrderKeys.add(params.orderKey);
    if (!ensurePixelLoaded()) return;
    window.fbq?.('track', 'Purchase', {
      content_ids: params.contentIds,
      content_type: 'product',
      value: params.value,
      currency: params.currency,
      num_items: params.numItems,
    });
  },
};
