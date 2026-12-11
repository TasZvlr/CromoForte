import { createHmac } from 'node:crypto';
import { eq, lt } from 'drizzle-orm';
import type { FastifyRequest } from 'fastify';
import { ENV } from '../../config/env.js';
import { db } from '../../db/index.js';
import { rateLimits } from '../../db/schema.js';

interface RateBucket {
  timestamps: number[];
  lastHitMs: number;
}

const memoryFallbackBuckets = new Map<string, RateBucket>();
let cleanupCounter = 0;

export function hashClientIp(ip: string): string {
  return createHmac('sha256', ENV.SESSION_SECRET).update(`ip:${ip}`).digest('hex').slice(0, 32);
}

/**
 * Extrai o IP real do cliente sem confiar no primeiro IP de X-Forwarded-For enviado pelo cliente.
 * Na Vercel, usa os headers sobrescritos pelo Edge Router (x-vercel-forwarded-for / x-real-ip).
 * Em ambientes locais ou atras de 1 proxy reverso, delega para req.ip com trustProxy: 1.
 */
export function extractClientIp(req: FastifyRequest): string {
  if (ENV.IS_VERCEL) {
    const vercelIp = req.headers['x-vercel-forwarded-for'];
    if (typeof vercelIp === 'string' && vercelIp.trim().length > 0) {
      const first = vercelIp.split(',')[0]?.trim();
      if (first) return first;
    }
    const realIp = req.headers['x-real-ip'];
    if (typeof realIp === 'string' && realIp.trim().length > 0) {
      return realIp.trim();
    }
  }
  return req.ip || '127.0.0.1';
}

export interface RateLimitCheckResult {
  readonly allowed: boolean;
  readonly retryAfterSeconds: number;
}

function evaluateBucket(
  existing: RateBucket,
  now: number,
  maxRequests: number,
  windowMs: number,
  minIntervalMs: number
): { result: RateLimitCheckResult; updated: RateBucket } {
  const validTimestamps = existing.timestamps.filter((ts) => now - ts < windowMs);

  if (minIntervalMs > 0 && existing.lastHitMs > 0 && now - existing.lastHitMs < minIntervalMs) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((minIntervalMs - (now - existing.lastHitMs)) / 1000)
    );
    return {
      result: { allowed: false, retryAfterSeconds },
      updated: { timestamps: validTimestamps, lastHitMs: existing.lastHitMs },
    };
  }

  if (validTimestamps.length >= maxRequests) {
    const oldest = validTimestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    return {
      result: { allowed: false, retryAfterSeconds },
      updated: { timestamps: validTimestamps, lastHitMs: existing.lastHitMs },
    };
  }

  validTimestamps.push(now);
  return {
    result: { allowed: true, retryAfterSeconds: 0 },
    updated: { timestamps: validTimestamps, lastHitMs: now },
  };
}

function checkMemoryFallback(
  key: string,
  now: number,
  maxRequests: number,
  windowMs: number,
  minIntervalMs: number
): RateLimitCheckResult {
  if (memoryFallbackBuckets.size > 5000) {
    for (const [k, b] of memoryFallbackBuckets.entries()) {
      if (now - b.lastHitMs > 3600_000) {
        memoryFallbackBuckets.delete(k);
      }
    }
  }

  const existing = memoryFallbackBuckets.get(key) ?? { timestamps: [], lastHitMs: 0 };
  const { result, updated } = evaluateBucket(existing, now, maxRequests, windowMs, minIntervalMs);
  if (result.allowed) {
    memoryFallbackBuckets.set(key, updated);
  }
  return result;
}

export async function checkRateLimit(
  req: FastifyRequest,
  scope: string,
  maxRequests: number,
  windowMs: number,
  minIntervalMs = 0
): Promise<RateLimitCheckResult> {
  const now = Date.now();
  const ipHash = hashClientIp(extractClientIp(req));
  const key = `${scope}:${ipHash}`;

  try {
    cleanupCounter = (cleanupCounter + 1) % 25;
    if (cleanupCounter === 0) {
      await db.delete(rateLimits).where(lt(rateLimits.expiresAtMs, now));
    }

    const [row] = await db
      .select()
      .from(rateLimits)
      .where(eq(rateLimits.bucketKey, key))
      .limit(1);

    let existing: RateBucket = { timestamps: [], lastHitMs: 0 };
    if (row) {
      let parsedTimestamps: number[] = [];
      try {
        const raw = JSON.parse(row.timestampsJson) as unknown;
        if (Array.isArray(raw)) {
          parsedTimestamps = raw.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
        }
      } catch {
        parsedTimestamps = [];
      }
      existing = { timestamps: parsedTimestamps, lastHitMs: row.lastHitMs };
    }

    const { result, updated } = evaluateBucket(existing, now, maxRequests, windowMs, minIntervalMs);

    if (result.allowed) {
      const expiresAtMs = now + Math.max(windowMs, minIntervalMs) + 60_000;
      const timestampsJson = JSON.stringify(updated.timestamps);
      await db
        .insert(rateLimits)
        .values({
          bucketKey: key,
          timestampsJson,
          lastHitMs: updated.lastHitMs,
          expiresAtMs,
        })
        .onConflictDoUpdate({
          target: rateLimits.bucketKey,
          set: {
            timestampsJson,
            lastHitMs: updated.lastHitMs,
            expiresAtMs,
          },
        });
    }

    return result;
  } catch (err) {
    console.warn('[Cromoforte RateLimit] Fallback em memoria devido a erro no banco:', err);
    return checkMemoryFallback(key, now, maxRequests, windowMs, minIntervalMs);
  }
}
