import { importProductsFromMeta } from '../../server/catalogStore.js';
import type { MetaImportItemInput } from '../../src/types/woocommerce.js';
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
    const result = await importProductsFromMeta({
      items: Array.isArray(body.items) ? (body.items as MetaImportItemInput[]) : undefined,
      catalogId: typeof body.catalogId === 'string' ? body.catalogId : undefined,
      pushToWoo: Boolean(body.pushToWoo),
      origin: getRequestSiteOrigin(req),
    });
    res.status(200).json(result);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Meta product import failed.' });
  }
}
