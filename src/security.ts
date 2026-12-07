import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { APP_ENV } from './config.js';

const SECRET = process.env.SESSION_SECRET || 'cromoforte-hmac-secret-2026';

export const CSRF_COOKIE_NAME = 'cf_csrf';
export const RATE_LIMIT_COOKIE_NAME = 'cf_rl';

function signValue(value: string): string {
  return createHmac('sha256', SECRET).update(value).digest('base64url');
}

export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export function parseCookies(headerValue: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!headerValue) return result;

  for (const part of headerValue.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export function createSignedCsrfToken(): string {
  const nonce = randomBytes(24).toString('hex');
  const sig = signValue(`csrf:${nonce}`);
  return `${nonce}.${sig}`;
}

export function isValidSignedCsrfToken(token: string): boolean {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return false;
  const nonce = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!nonce || !sig) return false;
  return safeEqual(sig, signValue(`csrf:${nonce}`));
}

export function verifyCsrf(postedToken: string, cookieHeader: string | undefined): boolean {
  if (!postedToken || !isValidSignedCsrfToken(postedToken)) return false;
  const cookies = parseCookies(cookieHeader);
  const cookieToken = cookies[CSRF_COOKIE_NAME] || '';
  if (!cookieToken) return false;
  return safeEqual(postedToken, cookieToken);
}

export function createRateLimitValue(timestampSec: number): string {
  const ts = String(timestampSec);
  const sig = signValue(`rl:${ts}`);
  return `${ts}.${sig}`;
}

export function readRateLimitTimestamp(cookieHeader: string | undefined): number {
  const cookies = parseCookies(cookieHeader);
  const raw = cookies[RATE_LIMIT_COOKIE_NAME] || '';
  const dotIdx = raw.indexOf('.');
  if (dotIdx <= 0) return 0;
  const ts = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);
  if (!ts || !sig || !safeEqual(sig, signValue(`rl:${ts}`))) return 0;
  const parsed = Number.parseInt(ts, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function appendSetCookie(res: ServerResponse, cookieStr: string): void {
  const existing = res.getHeader('Set-Cookie');
  if (!existing) {
    res.setHeader('Set-Cookie', [cookieStr]);
    return;
  }
  if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, cookieStr]);
    return;
  }
  res.setHeader('Set-Cookie', [String(existing), cookieStr]);
}

export function buildCookie(name: string, value: string, maxAgeSeconds = 7200): string {
  const secure = APP_ENV === 'production' || Boolean(process.env.VERCEL) ? '; Secure' : '';
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`;
}

export function getOrIssueCsrfToken(req: IncomingMessage, res: ServerResponse): string {
  const cookies = parseCookies(req.headers.cookie);
  const existing = cookies[CSRF_COOKIE_NAME] || '';
  if (existing && isValidSignedCsrfToken(existing)) {
    return existing;
  }
  const fresh = createSignedCsrfToken();
  appendSetCookie(res, buildCookie(CSRF_COOKIE_NAME, fresh, 7200));
  return fresh;
}
