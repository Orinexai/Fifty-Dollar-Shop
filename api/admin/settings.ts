import { getStoreSettingsConfig, updateStoreSettingsConfig } from '../../server/adminOpsStore.js';
import {
  assertAdminRequest,
  attachResHelpers,
  parseJsonBody,
  type ServerlessReq,
  type ServerlessRes,
} from '../_utils.js';

export default async function handler(req: ServerlessReq, rawRes: ServerlessRes) {
  const res = attachResHelpers(rawRes);
  if (!assertAdminRequest(req, res)) return;

  const authMode = {
    provider: 'ADMIN_SECRET_TOKEN',
    serverVerified: true,
    envConfigured: Boolean((process.env.ADMIN_SECRET_TOKEN || '').trim()),
  };

  if (req.method === 'GET') {
    res.status(200).json({ settings: getStoreSettingsConfig(), authMode });
    return;
  }
  if (req.method === 'PUT') {
    try {
      const body = await parseJsonBody(req);
      res.status(200).json({ settings: updateStoreSettingsConfig(body), authMode });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Failed to save settings.' });
    }
    return;
  }
  res.status(405).json({ error: 'Method not allowed.' });
}
