import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const AUTH_STORE_FILE = path.join(DATA_DIR, 'customer-auth.json');

const RUNTIME_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return (process.env.SESSION_SECRET || '').trim() || RUNTIME_SESSION_SECRET;
}

export interface StoredCustomerCredential {
  email: string;
  customerId: number;
  passwordHash: string; // scrypt salt:hash
  resetTokenHash?: string;
  resetExpiresAt?: number;
  updatedAt: string;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readAuthStore(): Record<string, StoredCustomerCredential> {
  try {
    if (!fs.existsSync(AUTH_STORE_FILE)) {
      return {};
    }
    const raw = fs.readFileSync(AUTH_STORE_FILE, 'utf8');
    return JSON.parse(raw) as Record<string, StoredCustomerCredential>;
  } catch {
    return {};
  }
}

function writeAuthStore(store: Record<string, StoredCustomerCredential>): void {
  ensureDataDir();
  fs.writeFileSync(AUTH_STORE_FILE, JSON.stringify(store, null, 2), { mode: 0o600 });
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function saveCustomerCredential(email: string, customerId: number, password: string): void {
  const key = email.trim().toLowerCase();
  const store = readAuthStore();
  store[key] = {
    email: key,
    customerId,
    passwordHash: hashPassword(password),
    updatedAt: new Date().toISOString(),
  };
  writeAuthStore(store);
}

export function getCustomerCredential(email: string): StoredCustomerCredential | null {
  const key = email.trim().toLowerCase();
  const store = readAuthStore();
  return store[key] || null;
}

export function createPasswordResetToken(email: string): string | null {
  const key = email.trim().toLowerCase();
  const store = readAuthStore();
  const record = store[key];
  if (!record) return null;

  const rawToken = crypto.randomBytes(24).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  record.resetTokenHash = tokenHash;
  record.resetExpiresAt = Date.now() + 30 * 60 * 1000; // 30 mins
  store[key] = record;
  writeAuthStore(store);
  return rawToken;
}

export function consumePasswordResetToken(
  email: string,
  token: string,
  newPassword: string
): StoredCustomerCredential | null {
  const key = email.trim().toLowerCase();
  const store = readAuthStore();
  const record = store[key];
  if (!record || !record.resetTokenHash || !record.resetExpiresAt) {
    return null;
  }
  if (Date.now() > record.resetExpiresAt) {
    return null;
  }
  const incomingHash = crypto.createHash('sha256').update(token.trim()).digest('hex');
  const a = Buffer.from(incomingHash, 'hex');
  const b = Buffer.from(record.resetTokenHash, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  record.passwordHash = hashPassword(newPassword);
  delete record.resetTokenHash;
  delete record.resetExpiresAt;
  record.updatedAt = new Date().toISOString();
  store[key] = record;
  writeAuthStore(store);
  return record;
}

export interface SessionPayload {
  customerId: number;
  email: string;
  exp: number;
}

export const SESSION_COOKIE_NAME = 'veron_session';

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(encoded)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!decoded.exp || Date.now() > decoded.exp) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      out[k] = decodeURIComponent(v);
    }
  }
  return out;
}

export function setSessionCookie(res: Response, token: string): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${7 * 24 * 60 * 60}; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

export function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

export interface AuthenticatedRequest extends Request {
  session?: SessionPayload;
}

export function extractSession(req: Request): SessionPayload | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const verified = verifySessionToken(token);
    if (verified) return verified;
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) {
    return verifySessionToken(cookieToken);
  }
  return null;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const session = extractSession(req);
  if (!session) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  // CSRF check for cookie-based mutations
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase());
  const usedBearer = req.headers.authorization?.startsWith('Bearer ');
  if (isMutation && !usedBearer) {
    const hasCustomHeader = req.headers['x-requested-with'] === 'XMLHttpRequest';
    const origin = req.headers.origin;
    const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
    let originMatches = false;
    if (origin && host) {
      try {
        originMatches = new URL(origin).host === host;
      } catch {
        originMatches = false;
      }
    }
    if (!hasCustomHeader && !originMatches) {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
  }

  req.session = session;
  next();
}
