import { syncAllCatalogProductsToMeta } from '../../server/metaCatalog.js';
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

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  if (!assertAdminRequest(req, res)) {
    return;
  }

  try {
    const body = await parseJsonBody(req);
    const result = await syncAllCatalogProductsToMeta(
      {
        currency: typeof body.currency === 'string' ? body.currency : undefined,
        includeHidden: Boolean(body.includeHidden),
        productIds: Array.isArray(body.productIds) ? body.productIds.map(Number) : undefined,
      },
      getRequestSiteOrigin(req)
    );
    res.status(200).json(result);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Meta bulk sync failed.' });
  }
}
