import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { FastifyRequest } from 'fastify';
import {
  CSRF_COOKIE_NAME,
  generateSignedCsrfToken,
  isValidSignedCsrfToken,
  safeCompareStrings,
  verifyRequestCsrf,
} from '../../src/server/middleware/csrf.js';

function createMockRequest(
  cookieToken: string | undefined,
  headerToken?: string
): FastifyRequest {
  return {
    cookies: cookieToken !== undefined ? { [CSRF_COOKIE_NAME]: cookieToken } : {},
    headers: headerToken !== undefined ? { 'x-csrf-token': headerToken } : {},
  } as unknown as FastifyRequest;
}

describe('CSRF middleware unit tests', () => {
  it('generates and validates signed tokens with matching session binding', () => {
    const token = generateSignedCsrfToken('anon');
    assert.ok(token.includes('.'));
    assert.equal(isValidSignedCsrfToken(token, 'anon'), true);
    assert.equal(isValidSignedCsrfToken(token, 'other-session-hash'), false);
  });

  it('rejects malformed or tampered CSRF tokens', () => {
    const token = generateSignedCsrfToken('session-1');
    const tampered = `${token.slice(0, -2)}xx`;
    assert.equal(isValidSignedCsrfToken(tampered, 'session-1'), false);
    assert.equal(isValidSignedCsrfToken('no-dot-token', 'session-1'), false);
    assert.equal(isValidSignedCsrfToken('.missing-nonce', 'session-1'), false);
    assert.equal(isValidSignedCsrfToken('missing-sig.', 'session-1'), false);
  });

  it('compares strings in constant time with length check', () => {
    assert.equal(safeCompareStrings('abc123', 'abc123'), true);
    assert.equal(safeCompareStrings('abc123', 'abc124'), false);
    assert.equal(safeCompareStrings('short', 'longer-string'), false);
  });

  it('verifies double-submit CSRF via header or body token', () => {
    const token = generateSignedCsrfToken('bind-42');
    const reqWithHeader = createMockRequest(token, token);
    assert.equal(verifyRequestCsrf(reqWithHeader, undefined, 'bind-42'), true);
    assert.equal(verifyRequestCsrf(reqWithHeader, undefined, 'wrong-bind'), false);

    const reqWithBody = createMockRequest(token);
    assert.equal(verifyRequestCsrf(reqWithBody, token, 'bind-42'), true);
    assert.equal(verifyRequestCsrf(reqWithBody, 'invalid.token', 'bind-42'), false);
    assert.equal(verifyRequestCsrf(createMockRequest(undefined, token), undefined, 'bind-42'), false);
  });
});
