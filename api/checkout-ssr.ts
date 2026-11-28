import { renderCheckoutSsrHtml } from '../server/checkoutSsr.js';
import {
  attachResHelpers,
  getRequestSiteOrigin,
  type ServerlessReq,
  type ServerlessRes,
} from './_utils.js';

export default async function handler(req: ServerlessReq, rawRes: ServerlessRes) {
  const res = attachResHelpers(rawRes);

  try {
    const html = await renderCheckoutSsrHtml(req.query || {}, getRequestSiteOrigin(req));
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(html);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Checkout SSR failed.' });
  }
}
