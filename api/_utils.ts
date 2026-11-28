import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  extractAdminBearerToken,
  verifyAdminSessionToken,
} from '../server/adminAuth.js';
import { getPublicSiteOrigin } from '../server/commerceConfig.js';

export interface ServerlessReq extends IncomingMessage {
  query: Record<string, string | string[] | undefined>;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
}

export interface ServerlessRes extends ServerResponse {
  status: (code: number) => ServerlessRes;
  json: (data: unknown) => void;
  send: (body: string | Buffer) => void;
}

export function attachResHelpers(res: ServerResponse): ServerlessRes {
  const sRes = res as ServerlessRes;
  if (!sRes.status) {
    sRes.status = (code: number) => {
      sRes.statusCode = code;
      return sRes;
    };
  }
  if (!sRes.json) {
    sRes.json = (data: unknown) => {
      if (!sRes.getHeader('Content-Type')) {
        sRes.setHeader('Content-Type', 'application/json; charset=utf-8');
      }
      sRes.end(JSON.stringify(data));
    };
  }
  if (!sRes.send) {
    sRes.send = (body: string | Buffer) => {
      sRes.end(body);
    };
  }
  return sRes;
}

export async function readRawBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

export async function parseJsonBody(req: ServerlessReq): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  const buf = await readRawBody(req);
  if (!buf.length) return {};
  try {
    return JSON.parse(buf.toString('utf8')) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function assertAdminRequest(req: ServerlessReq, res: ServerlessRes): boolean {
  const token = extractAdminBearerToken(req.headers);
  if (!verifyAdminSessionToken(token)) {
    res.status(401).json({
      error: 'Unauthorized. Valid Admin session token required.',
      code: 'ADMIN_UNAUTHORIZED',
    });
    return false;
  }
  return true;
}

export function getRequestSiteOrigin(req: ServerlessReq): string {
  const hostHeader = req.headers['x-forwarded-host'] || req.headers.host;
  const protoHeader = req.headers['x-forwarded-proto'];
  const host = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
  const proto = Array.isArray(protoHeader) ? protoHeader[0] : protoHeader;
  return getPublicSiteOrigin(host, proto);
}
