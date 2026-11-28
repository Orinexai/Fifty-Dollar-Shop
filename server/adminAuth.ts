import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

const RUNTIME_ADMIN_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  return (
    (process.env.ADMIN_SESSION_SECRET || '').trim() ||
    (process.env.SESSION_SECRET || '').trim() ||
    RUNTIME_ADMIN_SECRET
  );
}

export interface AdminSessionPayload {
  role: 'admin';
  iat: number;
  exp: number;
  jti: string;
}

function sha256(val: string): Buffer {
  return crypto.createHash('sha256').update(val).digest();
}

export function verifyAdminSecretInput(candidate: string): {
  ok: boolean;
  configured: boolean;
  reason?: string;
} {
  const configuredToken = (process.env.ADMIN_SECRET_TOKEN || '').trim();
  if (!configuredToken) {
    return {
      ok: false,
      configured: false,
      reason: 'ADMIN_SECRET_TOKEN is not configured on the server.',
    };
  }
  if (!candidate || typeof candidate !== 'string') {
    return { ok: false, configured: true, reason: 'Admin token is required.' };
  }
  const a = sha256(candidate.trim());
  const b = sha256(configuredToken);
  if (!crypto.timingSafeEqual(a, b)) {
    return { ok: false, configured: true, reason: 'Invalid admin credentials.' };
  }
  return { ok: true, configured: true };
}

export function signAdminSessionToken(ttlMs = 2 * 60 * 60 * 1000): {
  token: string;
  expiresAt: number;
} {
  const now = Date.now();
  const payload: AdminSessionPayload = {
    role: 'admin',
    iat: now,
    exp: now + ttlMs,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return {
    token: `${encoded}.${sig}`,
    expiresAt: payload.exp,
  };
}

export function verifyAdminSessionToken(token: string | undefined | null): AdminSessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as AdminSessionPayload;
    if (decoded.role !== 'admin' || !decoded.exp || Date.now() > decoded.exp) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function extractAdminBearerToken(headers: Record<string, string | string[] | undefined>): string | null {
  const auth = headers.authorization || headers.Authorization;
  const raw = Array.isArray(auth) ? auth[0] : auth;
  if (typeof raw === 'string' && raw.startsWith('Bearer ')) {
    return raw.slice(7).trim();
  }
  return null;
}

export function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractAdminBearerToken(req.headers);
  const verified = verifyAdminSessionToken(token);
  if (!verified) {
    res.status(401).json({
      error: 'Unauthorized. Valid Admin session token required.',
      code: 'ADMIN_UNAUTHORIZED',
    });
    return;
  }
  next();
}
