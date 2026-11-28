import { getAdminProductsCatalog } from '../../server/catalogStore.js';
import {
  assertAdminRequest,
  attachResHelpers,
  getRequestSiteOrigin,
  type ServerlessReq,
  type ServerlessRes,
} from '../_utils.js';

export default async function handler(req: ServerlessReq, rawRes: ServerlessRes) {
  const res = attachResHelpers(rawRes);

  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  if (!assertAdminRequest(req, res)) {
    return;
  }

  try {
    const data = await getAdminProductsCatalog(getRequestSiteOrigin(req));
    res.status(200).json(data);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to load admin catalog.' });
  }
}
