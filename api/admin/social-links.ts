import {
  getSocialLinksConfig,
  resetSocialLinksConfig,
  updateSocialLinksConfig,
} from '../../server/adminOpsStore.js';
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

  if (req.method === 'GET') {
    res.status(200).json({ socialConfig: getSocialLinksConfig() });
    return;
  }
  if (req.method === 'PUT') {
    try {
      const body = await parseJsonBody(req);
      res.status(200).json({ socialConfig: updateSocialLinksConfig(body) });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Invalid social links config.' });
    }
    return;
  }
  if (req.method === 'POST') {
    res.status(200).json({ socialConfig: resetSocialLinksConfig() });
    return;
  }
  res.status(405).json({ error: 'Method not allowed.' });
}
