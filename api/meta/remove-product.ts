import { removeProductFromMetaCatalog } from '../../server/metaCatalog.js';
import {
  assertAdminRequest,
  attachResHelpers,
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
    const result = await removeProductFromMetaCatalog({
      retailerIds: Array.isArray(body.retailerIds)
        ? body.retailerIds.map(String)
        : undefined,
      productId:
        typeof body.productId === 'string' || typeof body.productId === 'number'
          ? body.productId
          : undefined,
    });
    res.status(200).json(result);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Meta catalog removal failed.' });
  }
}
