import { asc, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { loadPublicCompanyProfile } from '../../config/site.js';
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
  testimonials,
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
  PublicCompanyProfileDto,
  PublicGalleryItemDto,
  PublicServiceDto,
  PublicTestimonialDto,
  QuoteSubmissionResponseDto,
} from '../../shared/types.js';
import {
  CSRF_COOKIE_NAME,
  getOrIssueCsrfCookie,
  isValidSignedCsrfToken,
  verifyRequestCsrf,
} from '../middleware/csrf.js';
import { checkRateLimit, extractClientIp, hashClientIp } from '../middleware/rateLimit.js';
import { sendQuoteNotificationEmail } from '../services/mail.service.js';
import {
  deleteStoredMedia,
  readPublicMediaBlob,
  saveValidatedImage,
  type ValidatedUploadFile,
} from '../services/storage.service.js';
import {
  generateUniqueTrackingCode,
  verifyAndLoadPublicOrder,
} from '../services/tracking.service.js';
import { buildWhatsappQuoteLink } from '../services/whatsapp.service.js';

export async function loadPublicCatalog(): Promise<{
  company: PublicCompanyProfileDto;
  services: PublicServiceDto[];
  categories: PublicCategoryDto[];
  galleryItems: PublicGalleryItemDto[];
  beforeAfterItems: PublicBeforeAfterDto[];
  testimonials: PublicTestimonialDto[];
}> {
  const [company, srvRows, catRows, galRows, baRows, testRows] = await Promise.all([
    loadPublicCompanyProfile(),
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
        serviceTitle: services.title,
        title: galleryItems.title,
        description: galleryItems.description,
        imagePath: galleryItems.imagePath,
        altText: galleryItems.altText,
        sortOrder: galleryItems.sortOrder,
      })
      .from(galleryItems)
      .innerJoin(categories, eq(galleryItems.categoryId, categories.id))
      .leftJoin(services, eq(galleryItems.serviceId, services.id))
      .where(eq(galleryItems.isActive, true))
      .orderBy(asc(galleryItems.sortOrder), asc(galleryItems.id)),
    db
      .select()
      .from(beforeAfterItems)
      .where(eq(beforeAfterItems.isActive, true))
      .orderBy(asc(beforeAfterItems.sortOrder), asc(beforeAfterItems.id)),
    db
      .select({
        id: testimonials.id,
        customerName: testimonials.customerName,
        customerRoleOrCity: testimonials.customerRoleOrCity,
        partOrVehicle: testimonials.partOrVehicle,
        serviceTitle: testimonials.serviceTitle,
        rating: testimonials.rating,
        quoteText: testimonials.quoteText,
        sortOrder: testimonials.sortOrder,
      })
      .from(testimonials)
      .where(eq(testimonials.isActive, true))
      .orderBy(asc(testimonials.sortOrder), asc(testimonials.id)),
  ]);

  return {
    company,
    services: srvRows,
    categories: catRows,
    galleryItems: galRows,
    beforeAfterItems: baRows,
    testimonials: testRows,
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

  // Streaming publico de imagens salvas no LibSQL/Turso (sobrevive a Vercel Serverless)
  app.get<{ Params: { filename: string } }>('/media/:filename', async (req, reply) => {
    const media = await readPublicMediaBlob(req.params.filename);
    if (!media) {
      return reply.status(404).send('Imagem não encontrada.');
    }
    reply.header('Content-Type', media.mimeType);
    reply.header('Content-Length', media.bytes.length);
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('Content-Security-Policy', "default-src 'none'");
    reply.header('Cache-Control', 'public, max-age=31536000, immutable');
    return reply.status(200).send(media.bytes);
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
    const rl = await checkRateLimit(req, 'quote_submit', 5, 10 * 60_000, 8_000);
    if (!rl.allowed) {
      const resPayload: QuoteSubmissionResponseDto = {
        success: false,
        message: `Muitas solicitações recentes. Aguarde ${rl.retryAfterSeconds}s e tente novamente.`,
      };
      return reply.status(429).send(resPayload);
    }

    // Bloqueia uploads multipart sem cookie CSRF valido (ou header CSRF invalido) ANTES de bufferizar arquivos em RAM
    const csrfCookie = req.cookies[CSRF_COOKIE_NAME] || '';
    const hasHeaderCsrf =
      typeof req.headers['x-csrf-token'] === 'string' && req.headers['x-csrf-token'].trim() !== '';
    if (!csrfCookie || !isValidSignedCsrfToken(csrfCookie) || (hasHeaderCsrf && !verifyRequestCsrf(req))) {
      return reply.status(403).send({
        success: false,
        message: 'Sessão de segurança expirada. Recarregue a página e envie novamente.',
      } satisfies QuoteSubmissionResponseDto);
    }

    const fields: Record<string, string> = {};
    const pendingFiles: Array<{ filename: string; buffer: Buffer }> = [];

    try {
      if (req.isMultipart()) {
        const parts = req.parts({
          limits: {
            fileSize: MAX_UPLOAD_FILE_BYTES,
            files: MAX_QUOTE_FILES,
            fields: 28,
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
          ? 'Cada foto deve ter no máximo 4 MB (limite de até 3 fotos).'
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

    // Valida e salva fotos privadas por magic bytes no banco + cache (com rollback em caso de falha)
    const savedAttachments: ValidatedUploadFile[] = [];
    const cleanupSavedAttachments = async (): Promise<void> => {
      await Promise.all(
        savedAttachments.map((att) => deleteStoredMedia(att.storedFilename, 'private_quote'))
      );
    };

    try {
      for (const fileItem of pendingFiles) {
        const saved = await saveValidatedImage(
          fileItem.buffer,
          fileItem.filename,
          'private_quote'
        );
        savedAttachments.push(saved);
      }
    } catch (err) {
      await cleanupSavedAttachments();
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

    const stage1Label = getOrderStageLabel(1);
    const initialPublicNote =
      'Solicitação técnica registrada na Cromoforte. Nossa equipe iniciará a avaliação da peça.';

    let quoteId: number;
    try {
      quoteId = await db.transaction(async (tx) => {
        const [insertedQuote] = await tx
          .insert(quoteRequests)
          .values({
            trackingCode,
            customerSegment: data.customerSegment,
            customerName: data.customerName,
            customerEmail: data.customerEmail,
            customerPhoneDigits: data.customerPhone,
            cityState: data.cityState,
            companyDocument: data.companyDocument,
            vehicleType: data.vehicleType,
            partName: data.partName,
            substrateMaterial: data.substrateMaterial,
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

        if (!insertedQuote?.id) {
          throw new Error('QUOTE_INSERT_FAILED');
        }

        for (const att of savedAttachments) {
          await tx.insert(quoteAttachments).values({
            quoteRequestId: insertedQuote.id,
            storedFilename: att.storedFilename,
            originalFilename: att.originalFilename,
            mimeType: att.mimeType,
            sizeBytes: att.sizeBytes,
            createdAt: now,
          });
        }

        const [insertedOrder] = await tx
          .insert(orders)
          .values({
            trackingCode,
            quoteRequestId: insertedQuote.id,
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

        if (!insertedOrder?.id) {
          throw new Error('ORDER_INSERT_FAILED');
        }

        await tx.insert(orderStageHistory).values({
          orderId: insertedOrder.id,
          stage: 1,
          stageLabel: stage1Label,
          publicNote: initialPublicNote,
          changedByUserId: null,
          createdAt: now,
        });

        return insertedQuote.id;
      });
    } catch (err) {
      req.log.error({ err }, 'Falha transacional ao registrar orçamento e pedido');
      await cleanupSavedAttachments();
      return reply.status(500).send({
        success: false,
        message: 'Falha interna ao registrar solicitação.',
      } satisfies QuoteSubmissionResponseDto);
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
      notes: `[${data.customerSegment} | ${data.cityState} | Material: ${data.substrateMaterial}] ${data.notes}`,
      attachmentCount: savedAttachments.length,
    });

    if (mailSent) {
      await db
        .update(quoteRequests)
        .set({ emailNotifiedAt: new Date().toISOString() })
        .where(eq(quoteRequests.id, quoteId));
    }

    const wa = await buildWhatsappQuoteLink({
      trackingCode,
      customerSegment: data.customerSegment,
      customerName: data.customerName,
      cityState: data.cityState,
      companyDocument: data.companyDocument,
      partName: data.partName,
      substrateMaterial: data.substrateMaterial,
      vehicleType: data.vehicleType,
      serviceTitle: data.serviceTitle,
      partCondition: data.partCondition,
      notes: data.notes,
      attachmentCount: savedAttachments.length,
    });

    const responseDto: QuoteSubmissionResponseDto = {
      success: true,
      message:
        'Solicitação registrada na Cromoforte! Guarde seu protocolo único e clique abaixo para abrir a conversa no WhatsApp.',
      trackingCode,
      whatsappUrl: wa.whatsappUrl,
      isWhatsappConfigured: wa.isConfigured,
    };

    return reply.status(200).send(responseDto);
  });

  app.post('/api/orders/track', async (req, reply) => {
    const rl = await checkRateLimit(req, 'order_track', 10, 10 * 60_000, 0);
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
