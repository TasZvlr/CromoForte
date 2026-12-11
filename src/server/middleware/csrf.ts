import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { ENV } from '../../config/env.js';

export const CSRF_COOKIE_NAME = 'cf_csrf';

function signCsrfNonce(nonce: string, sessionBinding = 'anon'): string {
  return createHmac('sha256', ENV.SESSION_SECRET)
    .update(`csrf:${sessionBinding}:${nonce}`)
    .digest('base64url');
}

export function safeCompareStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export function generateSignedCsrfToken(sessionBinding = 'anon'): string {
  const nonce = randomBytes(24).toString('hex');
  return `${nonce}.${signCsrfNonce(nonce, sessionBinding)}`;
}

export function isValidSignedCsrfToken(token: string, sessionBinding = 'anon'): boolean {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return false;
  const nonce = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!nonce || !sig) return false;
  return safeCompareStrings(sig, signCsrfNonce(nonce, sessionBinding));
}

export function rotateCsrfCookie(reply: FastifyReply, sessionBinding = 'anon'): string {
  const fresh = generateSignedCsrfToken(sessionBinding);
  reply.setCookie(CSRF_COOKIE_NAME, fresh, {
    path: '/',
    httpOnly: true,
    sameSite: 'strict',
    secure: ENV.NODE_ENV === 'production',
    maxAge: 7200,
  });
  return fresh;
}

export function getOrIssueCsrfCookie(
  req: FastifyRequest,
  reply: FastifyReply,
  sessionBinding = 'anon'
): string {
  const existing = req.cookies[CSRF_COOKIE_NAME] || '';
  if (existing && isValidSignedCsrfToken(existing, sessionBinding)) {
    return existing;
  }

  return rotateCsrfCookie(reply, sessionBinding);
}

export function verifyRequestCsrf(
  req: FastifyRequest,
  bodyToken?: string,
  sessionBinding = 'anon'
): boolean {
  const cookieToken = req.cookies[CSRF_COOKIE_NAME] || '';
  if (!cookieToken || !isValidSignedCsrfToken(cookieToken, sessionBinding)) {
    return false;
  }

  const headerRaw = req.headers['x-csrf-token'];
  const headerToken = Array.isArray(headerRaw) ? (headerRaw[0] ?? '') : (headerRaw ?? '');
  const candidate = (headerToken || bodyToken || '').trim();

  if (!candidate || !isValidSignedCsrfToken(candidate, sessionBinding)) {
    return false;
  }

  return safeCompareStrings(candidate, cookieToken);
}
