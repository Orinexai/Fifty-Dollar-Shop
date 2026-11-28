import { proxyWooCommerceRequest, WooCommerceApiError, WooCommerceConfigError } from '../../server/woocommerce.js';
import {
  attachResHelpers,
  parseJsonBody,
  type ServerlessReq,
  type ServerlessRes,
} from '../_utils.js';

export default async function handler(req: ServerlessReq, rawRes: ServerlessRes) {
  const res = attachResHelpers(rawRes);

  const rawPath = req.query.path;
  const segments = Array.isArray(rawPath) ? rawPath : rawPath ? [rawPath] : [];
  const subPath = segments.join('/');

  if (!subPath) {
    res.status(400).json({ error: 'WooCommerce proxy path is required.' });
    return;
  }

  try {
    const queryCopy: Record<string, string | undefined> = {};
    for (const [k, v] of Object.entries(req.query || {})) {
      if (k === 'path') continue;
      queryCopy[k] = Array.isArray(v) ? v[0] : v;
    }

    const body =
      req.method && !['GET', 'HEAD'].includes(req.method.toUpperCase())
        ? await parseJsonBody(req)
        : undefined;

    const cartTokenHeader = req.headers['cart-token'];
    const cartToken = Array.isArray(cartTokenHeader) ? cartTokenHeader[0] : cartTokenHeader;

    const result = await proxyWooCommerceRequest({
      method: req.method || 'GET',
      subPath,
      query: queryCopy,
      body,
      cartToken,
    });

    for (const [hk, hv] of Object.entries(result.headers)) {
      res.setHeader(hk, hv);
    }

    res.status(result.status).json(result.data);
  } catch (err) {
    if (err instanceof WooCommerceConfigError) {
      res.status(503).json({
        configured: false,
        error: err.message,
        requiredEnvVars: ['WOOCOMMERCE_URL', 'WOOCOMMERCE_CONSUMER_KEY', 'WOOCOMMERCE_CONSUMER_SECRET'],
      });
      return;
    }
    if (err instanceof WooCommerceApiError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({ error: (err as Error).message || 'WooCommerce proxy error.' });
  }
}
