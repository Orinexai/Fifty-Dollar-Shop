import { deleteAdminOrder, updateAdminOrder } from '../../../server/adminOpsStore.js';
import {
  assertAdminRequest,
  attachResHelpers,
  parseJsonBody,
  type ServerlessReq,
  type ServerlessRes,
} from '../../_utils.js';

export default async function handler(req: ServerlessReq, rawRes: ServerlessRes) {
  const res = attachResHelpers(rawRes);
  if (!assertAdminRequest(req, res)) return;

  const rawId = Array.isArray(req.query.id) ? req.query.id[0] : req.query.id;
  const orderId = Number(rawId);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    res.status(400).json({ error: 'Valid numeric order ID is required.' });
    return;
  }

  if (req.method === 'PATCH') {
    try {
      const body = await parseJsonBody(req);
      const order = await updateAdminOrder(orderId, body);
      res.status(200).json({ order });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Failed to update order.' });
    }
    return;
  }

  if (req.method === 'DELETE') {
    try {
      const result = await deleteAdminOrder(orderId);
      res.status(200).json({ deleted: true, ...result });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Failed to delete order.' });
    }
    return;
  }

  res.status(405).json({ error: 'Method not allowed.' });
}
