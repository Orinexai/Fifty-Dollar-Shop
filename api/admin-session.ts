import {
  extractAdminBearerToken,
  signAdminSessionToken,
  verifyAdminSecretInput,
  verifyAdminSessionToken,
} from '../server/adminAuth.js';
import {
  attachResHelpers,
  parseJsonBody,
  type ServerlessReq,
  type ServerlessRes,
} from './_utils.js';

export default async function handler(req: ServerlessReq, rawRes: ServerlessRes) {
  const res = attachResHelpers(rawRes);

  if (req.method === 'GET') {
    const token = extractAdminBearerToken(req.headers);
    const verified = verifyAdminSessionToken(token);
    res.status(200).json({
      authenticated: Boolean(verified),
      expiresAt: verified?.exp || null,
      configured: Boolean((process.env.ADMIN_SECRET_TOKEN || '').trim()),
    });
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  const body = await parseJsonBody(req);
  const candidate = typeof body.token === 'string' ? body.token : typeof body.secret === 'string' ? body.secret : '';
  const check = verifyAdminSecretInput(candidate);

  if (!check.configured) {
    res.status(503).json({ error: check.reason, code: 'ADMIN_NOT_CONFIGURED' });
    return;
  }

  if (!check.ok) {
    res.status(401).json({ error: check.reason || 'Invalid admin secret.', code: 'ADMIN_UNAUTHORIZED' });
    return;
  }

  const session = signAdminSessionToken();
  res.status(200).json({
    authenticated: true,
    token: session.token,
    sessionToken: session.token,
    expiresAt: session.expiresAt,
  });
}
