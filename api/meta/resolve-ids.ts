import { resolveMetaAndStoreIds } from '../../server/metaCatalog.js';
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
    const rawIds = Array.isArray(body.ids)
      ? body.ids.map(String)
      : typeof body.id === 'string' || typeof body.id === 'number'
        ? [String(body.id)]
        : [];
    if (rawIds.length === 0) {
      res.status(400).json({ error: 'Provide ids array to resolve.' });
      return;
    }
    const resolved = await resolveMetaAndStoreIds(rawIds, getRequestSiteOrigin(req));
    res.status(200).json({ resolved, items: resolved });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'ID resolution failed.' });
  }
}
