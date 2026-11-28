import { deleteAdminProduct, editAdminProduct } from '../../../server/catalogStore.js';
import {
  assertAdminRequest,
  attachResHelpers,
  getRequestSiteOrigin,
  parseJsonBody,
  type ServerlessReq,
  type ServerlessRes,
} from '../../_utils.js';

export default async function handler(req: ServerlessReq, rawRes: ServerlessRes) {
  const res = attachResHelpers(rawRes);

  if (!assertAdminRequest(req, res)) {
    return;
  }

  const rawId = Array.isArray(req.query.id) ? req.query.id[0] : req.query.id;
  const productId = Number(rawId);
  if (!Number.isInteger(productId) || productId <= 0) {
    res.status(400).json({ error: 'Valid numeric product ID is required.' });
    return;
  }

  if (req.method === 'PATCH') {
    try {
      const body = await parseJsonBody(req);
      const updated = await editAdminProduct(productId, body, getRequestSiteOrigin(req));
      res.status(200).json({ product: updated });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Product update failed.' });
    }
    return;
  }

  if (req.method === 'DELETE') {
    try {
      const result = await deleteAdminProduct(productId);
      res.status(200).json({ deleted: true, ...result });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Product deletion failed.' });
    }
    return;
  }

  res.status(405).json({ error: 'Method not allowed.' });
}
