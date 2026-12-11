import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import type { FastifyRequest } from 'fastify';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-rl-test-'));
const dbFile = path.join(tmpDir, 'rate-limit.db');
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = `file:${dbFile.replaceAll('\\', '/')}`;
process.env.SESSION_SECRET = 'test-only-cromoforte-secret-key-minimum-32-chars-ok';

const { libsqlClient } = await import('../../src/db/index.js');
const { runMigrations } = await import('../../src/db/migrate.js');
const { checkRateLimit, extractClientIp, hashClientIp } = await import(
  '../../src/server/middleware/rateLimit.js'
);

function mockReq(ip: string): FastifyRequest {
  return {
    ip,
    headers: {},
  } as unknown as FastifyRequest;
}

describe('Rate limit middleware unit tests', () => {
  before(async () => {
    await runMigrations();
  });

  after(async () => {
    try {
      await libsqlClient.execute('PRAGMA wal_checkpoint(TRUNCATE);');
    } catch {
      // Ignora caso ja fechado
    }
    libsqlClient.close();
    try {
      await fs.promises.rm(tmpDir, {
        recursive: true,
        force: true,
        maxRetries: 2,
        retryDelay: 50,
      });
    } catch {
      // Windows pode manter lock curto de WAL apos close()
    }
  });

  it('hashes client IPs deterministically and extracts req.ip', () => {
    const h1 = hashClientIp('192.168.1.10');
    const h2 = hashClientIp('192.168.1.10');
    const h3 = hashClientIp('192.168.1.11');
    assert.equal(h1.length, 32);
    assert.equal(h1, h2);
    assert.notEqual(h1, h3);
    assert.equal(extractClientIp(mockReq('10.0.0.5')), '10.0.0.5');
  });

  it('enforces maxRequests within sliding window and isolates scopes/IPs', async () => {
    const reqA = mockReq('203.0.113.10');
    const reqB = mockReq('203.0.113.11');

    const r1 = await checkRateLimit(reqA, 'unit_window', 2, 60_000, 0);
    const r2 = await checkRateLimit(reqA, 'unit_window', 2, 60_000, 0);
    const r3 = await checkRateLimit(reqA, 'unit_window', 2, 60_000, 0);
    const rOtherIp = await checkRateLimit(reqB, 'unit_window', 2, 60_000, 0);
    const rOtherScope = await checkRateLimit(reqA, 'unit_window_other', 2, 60_000, 0);

    assert.equal(r1.allowed, true);
    assert.equal(r2.allowed, true);
    assert.equal(r3.allowed, false);
    assert.ok(r3.retryAfterSeconds >= 1);
    assert.equal(rOtherIp.allowed, true);
    assert.equal(rOtherScope.allowed, true);
  });

  it('enforces minIntervalMs between rapid consecutive requests', async () => {
    const req = mockReq('203.0.113.20');
    const first = await checkRateLimit(req, 'unit_interval', 10, 60_000, 5_000);
    const second = await checkRateLimit(req, 'unit_interval', 10, 60_000, 5_000);

    assert.equal(first.allowed, true);
    assert.equal(second.allowed, false);
    assert.ok(second.retryAfterSeconds >= 1);
  });
});
