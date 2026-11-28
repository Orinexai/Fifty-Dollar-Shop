import { syncProductToMetaCatalog, type SyncProductRequestBody } from '../../server/metaCatalog.js';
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
    const body = (await parseJsonBody(req)) as SyncProductRequestBody;
    const result = await syncProductToMetaCatalog(body, getRequestSiteOrigin(req));
    res.status(200).json(result);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Meta catalog sync failed.' });
  }
}
