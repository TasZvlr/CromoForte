import { createHash, randomBytes } from 'node:crypto';
import { verify } from '@node-rs/argon2';
import { and, eq, gt, lt } from 'drizzle-orm';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { ENV } from '../../config/env.js';
import { db } from '../../db/index.js';
import { adminSessions, adminUsers } from '../../db/schema.js';
import { extractClientIp } from './rateLimit.js';

export const ADMIN_SESSION_COOKIE = 'cf_admin_sid';
const SESSION_DURATION_MS = 12 * 60 * 60 * 1000; // 12 horas
// Hash Argon2id sintetico usado para equalizar latencia quando o e-mail nao existe
const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$Y3JvbW9mb3J0ZWR1bW15c2FsdA$K8v7h5v7r6y5t4r3e2w1q0p9o8i7u6y5t4r3e2w1q0o';

export interface AuthenticatedAdmin {
  readonly id: number;
  readonly email: string;
  readonly name: string;
}

export function hashSessionToken(rawToken: string): string {
  return createHash('sha256').update(`sid:${rawToken}`).digest('hex');
}

export function getSessionCsrfBinding(req: FastifyRequest): string {
  const rawToken = req.cookies[ADMIN_SESSION_COOKIE] || '';
  if (rawToken.length < 20) {
    return 'anon';
  }
  return hashSessionToken(rawToken);
}

export async function authenticateAdminCredentials(
  email: string,
  password: string
): Promise<AuthenticatedAdmin | null> {
  const normalizedEmail = email.trim().toLowerCase();
  const [user] = await db
    .select()
    .from(adminUsers)
    .where(and(eq(adminUsers.email, normalizedEmail), eq(adminUsers.isActive, true)))
    .limit(1);

  if (!user) {
    try {
      await verify(DUMMY_PASSWORD_HASH, password);
    } catch {
      // Equaliza tempo de resposta sem revelar existencia da conta
    }
    return null;
  }

  try {
    const isValid = await verify(user.passwordHash, password);
    if (!isValid) return null;
  } catch {
    return null;
  }

  await db
    .update(adminUsers)
    .set({ lastLoginAt: new Date().toISOString() })
    .where(eq(adminUsers.id, user.id));

  return {
    id: user.id,
    email: user.email,
    name: user.name,
  };
}

export async function issueAdminSession(
  req: FastifyRequest,
  reply: FastifyReply,
  userId: number
): Promise<string> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_DURATION_MS);
  const rawToken = randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(rawToken);

  // Limpa sessoes expiradas antigas
  await db.delete(adminSessions).where(lt(adminSessions.expiresAt, now.toISOString()));

  await db.insert(adminSessions).values({
    tokenHash,
    userId,
    ipAddress: extractClientIp(req),
    userAgent: (req.headers['user-agent'] || '').slice(0, 250),
    expiresAt: expiresAt.toISOString(),
    createdAt: now.toISOString(),
  });

  reply.setCookie(ADMIN_SESSION_COOKIE, rawToken, {
    path: '/',
    httpOnly: true,
    sameSite: 'strict',
    secure: ENV.NODE_ENV === 'production',
    maxAge: Math.floor(SESSION_DURATION_MS / 1000),
  });

  return tokenHash;
}

export async function destroyAdminSession(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  const rawToken = req.cookies[ADMIN_SESSION_COOKIE] || '';
  if (rawToken) {
    const tokenHash = hashSessionToken(rawToken);
    await db.delete(adminSessions).where(eq(adminSessions.tokenHash, tokenHash));
  }
  reply.clearCookie(ADMIN_SESSION_COOKIE, {
    path: '/',
    httpOnly: true,
    sameSite: 'strict',
    secure: ENV.NODE_ENV === 'production',
  });
}

export async function getAuthenticatedAdmin(
  req: FastifyRequest
): Promise<AuthenticatedAdmin | null> {
  const rawToken = req.cookies[ADMIN_SESSION_COOKIE] || '';
  if (!rawToken || rawToken.length < 20) {
    return null;
  }

  const tokenHash = hashSessionToken(rawToken);
  const nowIso = new Date().toISOString();

  const [row] = await db
    .select({
      userId: adminUsers.id,
      email: adminUsers.email,
      name: adminUsers.name,
      isActive: adminUsers.isActive,
    })
    .from(adminSessions)
    .innerJoin(adminUsers, eq(adminSessions.userId, adminUsers.id))
    .where(and(eq(adminSessions.tokenHash, tokenHash), gt(adminSessions.expiresAt, nowIso)))
    .limit(1);

  if (!row || !row.isActive) {
    return null;
  }

  return {
    id: row.userId,
    email: row.email,
    name: row.name,
  };
}
