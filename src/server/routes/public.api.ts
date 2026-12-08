import { asc, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { db } from '../../db/index.js';
import {
  beforeAfterItems,
  categories,
  galleryItems,
  orderStageHistory,
  orders,
  quoteAttachments,
  quoteRequests,
  services,
} from '../../db/schema.js';
import {
  MAX_QUOTE_FILES,
  MAX_UPLOAD_FILE_BYTES,
  VEHICLE_TYPES,
  getOrderStageLabel,
} from '../../shared/constants.js';
import { orderTrackQuerySchema, quoteSimulatorSchema } from '../../shared/schemas.js';
import type {
  OrderTrackResponseDto,
  PublicBeforeAfterDto,
  PublicCategoryDto,
  PublicGalleryItemDto,
  PublicServiceDto,
  QuoteSubmissionResponseDto,
} from '../../shared/types.js';
import { getOrIssueCsrfCookie, verifyRequestCsrf } from '../middleware/csrf.js';
import { checkRateLimit, extractClientIp, hashClientIp } from '../middleware/rateLimit.js';
import { sendQuoteNotificationEmail } from '../services/mail.service.js';
import { saveValidatedImage } from '../services/storage.service.js';
import {
  generateUniqueTrackingCode,
  verifyAndLoadPublicOrder,
} from '../services/tracking.service.js';
import { buildWhatsappQuoteLink } from '../services/whatsapp.service.js';

export async function loadPublicCatalog(): Promise<{
  services: PublicServiceDto[];
  categories: PublicCategoryDto[];
  galleryItems: PublicGalleryItemDto[];
  beforeAfterItems: PublicBeforeAfterDto[];
}> {
  const [srvRows, catRows, galRows, baRows] = await Promise.all([
    db
      .select()
      .from(services)
      .where(eq(services.isActive, true))
      .orderBy(asc(services.sortOrder), asc(services.id)),
    db
      .select()
      .from(categories)
      .where(eq(categories.isActive, true))
      .orderBy(asc(categories.sortOrder), asc(categories.id)),
    db
      .select({
        id: galleryItems.id,
        categoryId: galleryItems.categoryId,
        categorySlug: categories.slug,
        categoryName: categories.name,
        serviceId: galleryItems.serviceId,
        title: galleryItems.title,
        description: galleryItems.description,
        imagePath: galleryItems.imagePath,
        altText: galleryItems.altText,
        sortOrder: galleryItems.sortOrder,
      })
      .from(galleryItems)
      .innerJoin(categories, eq(galleryItems.categoryId, categories.id))
      .where(eq(galleryItems.isActive, true))
      .orderBy(asc(galleryItems.sortOrder), asc(galleryItems.id)),
    db
      .select()
      .from(beforeAfterItems)
      .where(eq(beforeAfterItems.isActive, true))
      .orderBy(asc(beforeAfterItems.sortOrder), asc(beforeAfterItems.id)),
  ]);

  return {
    services: srvRows,
    categories: catRows,
    galleryItems: galRows,
    beforeAfterItems: baRows,
  };
}

function formatBrPhone(digits: string): string {
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6, 10)}`;
}

export async function registerPublicApiRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('onSend', async (req, reply, payload) => {
    if (req.url.startsWith('/api/')) {
      reply.header('Cache-Control', 'no-store, no-cache, must-revalidate');
      reply.header('Pragma', 'no-cache');
    }
    return payload;
  });

  app.get('/api/csrf', async (req, reply) => {
    const token = getOrIssueCsrfCookie(req, reply);
    return reply.status(200).send({ csrf_token: token });
  });

  app.get('/api/catalog', async (_req, reply) => {
    const catalog = await loadPublicCatalog();
    return reply.status(200).send({ success: true, ...catalog });
  });

  app.post('/api/quotes', async (req, reply) => {
    const rl = checkRateLimit(req, 'quote_submit', 5, 10 * 60_000, 8_000);
    if (!rl.allowed) {
      const resPayload: QuoteSubmissionResponseDto = {
        success: false,
        message: `Muitas solicitações recentes. Aguarde ${rl.retryAfterSeconds}s e tente novamente.`,
      };
      return reply.status(429).send(resPayload);
    }

    const fields: Record<string, string> = {};
    const pendingFiles: Array<{ filename: string; buffer: Buffer }> = [];

    try {
      if (req.isMultipart()) {
        const parts = req.parts({
          limits: {
            fileSize: MAX_UPLOAD_FILE_BYTES,
            files: MAX_QUOTE_FILES,
            fields: 20,
          },
        });

        for await (const part of parts) {
          if (part.type === 'file') {
            const buf = await part.toBuffer();
            if (part.file.truncated) {
              throw new Error('FILE_TOO_LARGE');
            }
            if (buf.length > 0) {
              pendingFiles.push({ filename: part.filename || 'foto', buffer: buf });
            }
          } else if (typeof part.value === 'string') {
            fields[part.fieldname] = part.value;
          }
        }
      } else if (typeof req.body === 'object' && req.body !== null) {
        for (const [k, v] of Object.entries(req.body as Record<string, unknown>)) {
          if (typeof v === 'string') {
            fields[k] = v;
          }
        }
      }
    } catch (err) {
      const isSizeErr =
        err instanceof Error &&
        (err.message === 'FILE_TOO_LARGE' || err.message.includes('File size limit'));
      return reply.status(isSizeErr ? 413 : 400).send({
        success: false,
        message: isSizeErr
          ? 'Cada foto deve ter no máximo 5 MB (limite de até 3 fotos).'
          : 'Não foi possível processar os arquivos enviados.',
      } satisfies QuoteSubmissionResponseDto);
    }

    if (!verifyRequestCsrf(req, fields.csrf_token)) {
      return reply.status(403).send({
        success: false,
        message: 'Sessão de segurança expirada. Recarregue a página e envie novamente.',
      } satisfies QuoteSubmissionResponseDto);
    }

    // Honeypot anti-spam
    if ((fields.websiteHp || '').trim() !== '') {
      return reply.status(200).send({
        success: true,
        message: 'Solicitação registrada com sucesso.',
      } satisfies QuoteSubmissionResponseDto);
    }

    const parsed = quoteSimulatorSchema.safeParse(fields);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((i) => i.message);
      return reply.status(422).send({
        success: false,
        message: errors[0] ?? 'Verifique os campos obrigatórios.',
        errors,
      } satisfies QuoteSubmissionResponseDto);
    }

    const data = parsed.data;

    // Valida servico contra o banco + 'Outro'
    const activeServices = await db
      .select({ id: services.id, title: services.title })
      .from(services)
      .where(eq(services.isActive, true));

    const matchedService = activeServices.find((s) => s.title === data.serviceTitle);
    if (!matchedService && data.serviceTitle !== 'Outro') {
      return reply.status(422).send({
        success: false,
        message: 'Selecione um serviço válido na lista.',
      } satisfies QuoteSubmissionResponseDto);
    }

    // Valida e salva fotos privadas por magic bytes
    const savedAttachments = [];
    try {
      for (const fileItem of pendingFiles) {
        const saved = await saveValidatedImage(fileItem.buffer, fileItem.filename, 'private_quote');
        savedAttachments.push(saved);
      }
    } catch (err) {
      return reply.status(422).send({
        success: false,
        message: err instanceof Error ? err.message : 'Arquivo de imagem inválido.',
      } satisfies QuoteSubmissionResponseDto);
    }

    const trackingCode = await generateUniqueTrackingCode();
    const now = new Date().toISOString();
    const ipHash = hashClientIp(extractClientIp(req));
    const phoneLast4 = data.customerPhone.slice(-4);
    const vehicleLabel =
      VEHICLE_TYPES.find((v) => v.value === data.vehicleType)?.label ?? data.vehicleType;
    const partSummary = `${data.partName} (${vehicleLabel})`;

    const [insertedQuote] = await db
      .insert(quoteRequests)
      .values({
        trackingCode,
        customerName: data.customerName,
        customerEmail: data.customerEmail,
        customerPhoneDigits: data.customerPhone,
        vehicleType: data.vehicleType,
        partName: data.partName,
        serviceId: matchedService?.id ?? null,
        serviceTitleSnapshot: data.serviceTitle,
        partCondition: data.partCondition,
        notes: data.notes,
        status: 'pending',
        emailNotifiedAt: null,
        ipHash,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: quoteRequests.id });

    const quoteId = insertedQuote?.id;
    if (!quoteId) {
      return reply.status(500).send({
        success: false,
        message: 'Falha interna ao registrar solicitação.',
      } satisfies QuoteSubmissionResponseDto);
    }

    for (const att of savedAttachments) {
      await db.insert(quoteAttachments).values({
        quoteRequestId: quoteId,
        storedFilename: att.storedFilename,
        originalFilename: att.originalFilename,
        mimeType: att.mimeType,
        sizeBytes: att.sizeBytes,
        createdAt: now,
      });
    }

    const stage1Label = getOrderStageLabel(1);
    const initialPublicNote =
      'Solicitação técnica registrada. Nossa equipe iniciará a avaliação da peça.';

    const [insertedOrder] = await db
      .insert(orders)
      .values({
        trackingCode,
        quoteRequestId: quoteId,
        customerName: data.customerName,
        customerEmailNormalized: data.customerEmail.toLowerCase(),
        customerPhoneLast4: phoneLast4,
        customerPhoneDigits: data.customerPhone,
        partSummary,
        serviceTitle: data.serviceTitle,
        currentStage: 1,
        publicNote: initialPublicNote,
        internalNote: null,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: orders.id });

    if (insertedOrder) {
      await db.insert(orderStageHistory).values({
        orderId: insertedOrder.id,
        stage: 1,
        stageLabel: stage1Label,
        publicNote: initialPublicNote,
        changedByUserId: null,
        createdAt: now,
      });
    }

    const mailSent = await sendQuoteNotificationEmail({
      trackingCode,
      customerName: data.customerName,
      customerEmail: data.customerEmail,
      customerPhoneFormatted: formatBrPhone(data.customerPhone),
      vehicleType: data.vehicleType,
      partName: data.partName,
      serviceTitle: data.serviceTitle,
      partCondition: data.partCondition,
      notes: data.notes,
      attachmentCount: savedAttachments.length,
    });

    if (mailSent) {
      await db
        .update(quoteRequests)
        .set({ emailNotifiedAt: new Date().toISOString() })
        .where(eq(quoteRequests.id, quoteId));
    }

    const wa = buildWhatsappQuoteLink({
      trackingCode,
      customerName: data.customerName,
      partName: data.partName,
      vehicleType: data.vehicleType,
      serviceTitle: data.serviceTitle,
      partCondition: data.partCondition,
      attachmentCount: savedAttachments.length,
    });

    const responseDto: QuoteSubmissionResponseDto = {
      success: true,
      message:
        'Solicitação técnica registrada com sucesso! Guarde seu código único para acompanhar todas as etapas.',
      trackingCode,
      whatsappUrl: wa.whatsappUrl,
      isWhatsappConfigured: wa.isConfigured,
    };

    return reply.status(200).send(responseDto);
  });

  app.post('/api/orders/track', async (req, reply) => {
    const rl = checkRateLimit(req, 'order_track', 10, 10 * 60_000, 0);
    if (!rl.allowed) {
      return reply.status(429).send({
        success: false,
        message: `Limite de consultas excedido. Aguarde ${rl.retryAfterSeconds}s.`,
      } satisfies OrderTrackResponseDto);
    }

    const parsed = orderTrackQuerySchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(422).send({
        success: false,
        message: parsed.error.issues[0]?.message ?? 'Dados de consulta inválidos.',
      } satisfies OrderTrackResponseDto);
    }

    const tracked = await verifyAndLoadPublicOrder(parsed.data.trackingCode, parsed.data.verifier);
    if (!tracked) {
      return reply.status(404).send({
        success: false,
        message:
          'Pedido não localizado ou dado de verificação não confere. Confira o protocolo CF-XXXX-XXXX e os 4 últimos dígitos do telefone.',
      } satisfies OrderTrackResponseDto);
    }

    return reply.status(200).send({
      success: true,
      order: tracked,
    } satisfies OrderTrackResponseDto);
  });
}
