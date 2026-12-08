import { createHash } from 'node:crypto';
import type { FastifyRequest } from 'fastify';
import { ENV } from '../../config/env.js';

interface RateBucket {
  timestamps: number[];
  lastHitMs: number;
}

const buckets = new Map<string, RateBucket>();

export function hashClientIp(ip: string): string {
  return createHash('sha256').update(`${ENV.SESSION_SECRET}:ip:${ip}`).digest('hex').slice(0, 32);
}

export function extractClientIp(req: FastifyRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0]?.trim() || req.ip || '127.0.0.1';
  }
  return req.ip || '127.0.0.1';
}

export interface RateLimitCheckResult {
  readonly allowed: boolean;
  readonly retryAfterSeconds: number;
}

export function checkRateLimit(
  req: FastifyRequest,
  scope: string,
  maxRequests: number,
  windowMs: number,
  minIntervalMs = 0
): RateLimitCheckResult {
  const now = Date.now();
  const ipHash = hashClientIp(extractClientIp(req));
  const key = `${scope}:${ipHash}`;

  if (buckets.size > 5000) {
    for (const [k, b] of buckets.entries()) {
      if (now - b.lastHitMs > 3600_000) {
        buckets.delete(k);
      }
    }
  }

  const existing = buckets.get(key) ?? { timestamps: [], lastHitMs: 0 };
  existing.timestamps = existing.timestamps.filter((ts) => now - ts < windowMs);

  if (minIntervalMs > 0 && existing.lastHitMs > 0 && now - existing.lastHitMs < minIntervalMs) {
    const retryAfterSeconds = Math.max(1, Math.ceil((minIntervalMs - (now - existing.lastHitMs)) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  if (existing.timestamps.length >= maxRequests) {
    const oldest = existing.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  existing.timestamps.push(now);
  existing.lastHitMs = now;
  buckets.set(key, existing);

  return { allowed: true, retryAfterSeconds: 0 };
}
