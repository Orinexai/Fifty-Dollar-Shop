import { resolveCheckoutQueryState } from '../server/checkoutSsr.js';
import {
  attachResHelpers,
  getRequestSiteOrigin,
  type ServerlessReq,
  type ServerlessRes,
} from './_utils.js';

export default async function handler(req: ServerlessReq, rawRes: ServerlessRes) {
  const res = attachResHelpers(rawRes);

  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  try {
    const state = await resolveCheckoutQueryState(req.query || {}, getRequestSiteOrigin(req));
    res.status(200).json(state);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Checkout resolution failed.' });
  }
}
