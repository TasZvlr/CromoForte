import { randomBytes } from 'node:crypto';
import { asc, eq } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { orderStageHistory, orders, quoteRequests } from '../../db/schema.js';
import { getOrderStageLabel } from '../../shared/constants.js';
import type { PublicTrackedOrderDto } from '../../shared/types.js';
import { safeCompareStrings } from '../middleware/csrf.js';

const TRACKING_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 caracteres sem 0/O/1/I

export function generateRandomTrackingCode(): string {
  const bytes = randomBytes(8);
  let chars = '';
  for (let i = 0; i < 8; i += 1) {
    const byteVal = bytes[i] ?? 0;
    chars += TRACKING_ALPHABET[byteVal & 31] ?? 'A';
  }
  return `CF-${chars.slice(0, 4)}-${chars.slice(4, 8)}`;
}

export async function generateUniqueTrackingCode(): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const candidate = generateRandomTrackingCode();
    const [existingOrder] = await db
      .select({ id: orders.id })
      .from(orders)
      .where(eq(orders.trackingCode, candidate))
      .limit(1);
    const [existingQuote] = await db
      .select({ id: quoteRequests.id })
      .from(quoteRequests)
      .where(eq(quoteRequests.trackingCode, candidate))
      .limit(1);

    if (!existingOrder && !existingQuote) {
      return candidate;
    }
  }
  throw new Error('Falha ao gerar código único de acompanhamento.');
}

/**
 * Consulta publica protegida por LGPD: exige codigo unico + chave secundaria
 * (ultimos 4 digitos do telefone OU e-mail normalizado) e retorna apenas dados nao sensiveis.
 */
export async function verifyAndLoadPublicOrder(
  trackingCode: string,
  verifier: string
): Promise<PublicTrackedOrderDto | null> {
  const normalizedCode = trackingCode.trim().toUpperCase();
  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.trackingCode, normalizedCode))
    .limit(1);

  if (!order) {
    return null;
  }

  const trimmedVerifier = verifier.trim();
  const verifierDigits = trimmedVerifier.replace(/\D+/g, '');
  let verified = false;

  if (trimmedVerifier.includes('@')) {
    verified =
      order.customerEmailNormalized.length > 0 &&
      safeCompareStrings(trimmedVerifier.toLowerCase(), order.customerEmailNormalized);
  } else if (verifierDigits.length === 4) {
    verified = safeCompareStrings(verifierDigits, order.customerPhoneLast4);
  }

  if (!verified) {
    return null;
  }

  const historyRows = await db
    .select()
    .from(orderStageHistory)
    .where(eq(orderStageHistory.orderId, order.id))
    .orderBy(asc(orderStageHistory.createdAt), asc(orderStageHistory.id));

  return {
    trackingCode: order.trackingCode,
    partSummary: order.partSummary,
    serviceTitle: order.serviceTitle,
    currentStage: order.currentStage,
    currentStageLabel: getOrderStageLabel(order.currentStage),
    publicNote: order.publicNote,
    updatedAt: order.updatedAt,
    history: historyRows.map((h) => ({
      stage: h.stage,
      stageLabel: h.stageLabel,
      publicNote: h.publicNote,
      createdAt: h.createdAt,
    })),
  };
}
