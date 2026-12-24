import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

const SESSION_COOKIE_NAME = 'sraonex_sid';
const SECRET =
  process.env.SESSION_SECRET?.trim() ||
  process.env.GEMINI_API_KEY?.slice(0, 32) ||
  crypto.randomBytes(32).toString('hex');

interface ApiResponse extends ServerResponse {
  status?: (code: number) => ApiResponse;
  json?: (data: unknown) => void;
}

function sendJson(res: ServerResponse, code: number, data: unknown): void {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function signSessionId(id: string): string {
  const sig = crypto.createHmac('sha256', SECRET).update(id).digest('base64url');
  return `${id}.${sig}`;
}

function buildCookieHeader(value: string, maxAgeSeconds: number, isHttps: boolean): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${value}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

export default function handler(req: IncomingMessage, res: ApiResponse): void {
  res.setHeader('Cache-Control', 'no-store, private');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  const isHttps = proto === 'https';

  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', buildCookieHeader('', 0, isHttps));
    sendJson(res, 200, { active: false });
    return;
  }

  if (req.method !== 'GET' && req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const sid = crypto.randomBytes(18).toString('base64url');
  const signed = signSessionId(sid);
  res.setHeader('Set-Cookie', buildCookieHeader(signed, 60 * 60 * 12, isHttps));
  sendJson(res, 200, { active: true });
}
