import { getPublicStoreConfig } from '../server/adminOpsStore.js';
import { attachResHelpers, type ServerlessReq, type ServerlessRes } from './_utils.js';

export default async function handler(req: ServerlessReq, rawRes: ServerlessRes) {
  const res = attachResHelpers(rawRes);
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }
  res.status(200).json(getPublicStoreConfig());
}
