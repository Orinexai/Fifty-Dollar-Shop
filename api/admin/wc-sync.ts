import { syncCatalogFromWooCommerce } from '../../server/catalogStore.js';
import { getWooSyncSnapshot, syncWooInventory } from '../../server/wooSync.js';
import {
  assertAdminRequest,
  attachResHelpers,
  getRequestSiteOrigin,
  parseJsonBody,
  type ServerlessReq,
  type ServerlessRes,
} from '../_utils.js';

export default async function handler(req: ServerlessReq, rawRes: ServerlessRes) {
  const res = attachResHelpers(rawRes);

  if (!assertAdminRequest(req, res)) {
    return;
  }

  if (req.method === 'GET') {
    const snapshot = getWooSyncSnapshot();
    res.status(200).json({
      hasSnapshot: Boolean(snapshot),
      syncedAt: snapshot?.syncedAt || null,
      storeUrl: snapshot?.storeUrl || null,
      summary: snapshot?.summary || null,
      categories: snapshot?.categories || [],
      inventory: snapshot?.inventory || [],
    });
    return;
  }

  if (req.method === 'POST') {
    try {
      const body = await parseJsonBody(req).catch(() => ({} as Record<string, unknown>));
      const origin = getRequestSiteOrigin(req);
      const productIds = Array.isArray(body.productIds)
        ? body.productIds.map(Number).filter((n) => Number.isInteger(n) && n > 0)
        : undefined;
      const inventoryOnly = Boolean(body.inventoryOnly);

      if (inventoryOnly || (productIds && productIds.length > 0)) {
        const invResult = await syncWooInventory(productIds, origin);
        res.status(200).json(invResult);
        return;
      }
      const result = await syncCatalogFromWooCommerce(origin);
      res.status(200).json(result);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'WooCommerce sync failed.' });
    }
    return;
  }

  res.status(405).json({ error: 'Method not allowed.' });
}
