import { and, asc, count, desc, eq, inArray, like, lt, or, type SQL } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { ENV } from '../../config/env.js';
import { loadPublicCompanyProfile } from '../../config/site.js';
import { db } from '../../db/index.js';
import {
  beforeAfterItems,
  categories,
  companySettings,
  galleryItems,
  orderStageHistory,
  orders,
  quoteAttachments,
  quoteRequests,
  services,
  testimonials,
} from '../../db/schema.js';
import {
  MAX_UPLOAD_FILE_BYTES,
  QUOTE_STATUSES,
  getOrderStageLabel,
} from '../../shared/constants.js';
import {
  adminBeforeAfterSchema,
  adminCategorySchema,
  adminCompanySettingsSchema,
  adminGalleryItemSchema,
  adminLoginSchema,
  adminOrderStageUpdateSchema,
  adminQuoteStatusUpdateSchema,
  adminServiceSchema,
  adminTestimonialSchema,
} from '../../shared/schemas.js';
import type { AdminDashboardKpisDto } from '../../shared/types.js';
import {
  type AuthenticatedAdmin,
  authenticateAdminCredentials,
  destroyAdminSession,
  getAuthenticatedAdmin,
  getSessionCsrfBinding,
  issueAdminSession,
} from '../middleware/auth.js';
import { getOrIssueCsrfCookie, rotateCsrfCookie, verifyRequestCsrf } from '../middleware/csrf.js';
import { checkRateLimit } from '../middleware/rateLimit.js';
import {
  deleteStoredMedia,
  readPrivateQuoteAttachment,
  saveValidatedImage,
} from '../services/storage.service.js';

const LOCAL_MEDIA_URL_RE = /^\/media\/([0-9a-f-]{36}\.(?:jpg|png|webp))$/i;

function parsePositiveId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function parseBoundedInt(raw: unknown, fallback: number, min: number, max: number): number {
  if (typeof raw !== 'string' && typeof raw !== 'number') return fallback;
  const n = Number.parseInt(String(raw), 10);
  if (!Number.isSafeInteger(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function collectErrorText(err: unknown): string {
  const parts: string[] = [];
  let current: unknown = err;
  for (let depth = 0; depth < 4 && current !== null && current !== undefined; depth += 1) {
    if (current instanceof Error) {
      parts.push(current.message);
      const code = (current as { code?: unknown }).code;
      if (typeof code === 'string') parts.push(code);
      current = current.cause;
    } else if (typeof current === 'object') {
      const rec = current as Record<string, unknown>;
      if (typeof rec.message === 'string') parts.push(rec.message);
      if (typeof rec.code === 'string') parts.push(rec.code);
      current = rec.cause;
    } else {
      parts.push(String(current));
      break;
    }
  }
  return parts.join(' ');
}

function isUniqueConstraintError(err: unknown): boolean {
  const text = collectErrorText(err);
  return /UNIQUE constraint failed|SQLITE_CONSTRAINT_UNIQUE|SQLITE_CONSTRAINT_PRIMARYKEY/i.test(
    text
  );
}

function isForeignKeyConstraintError(err: unknown): boolean {
  const text = collectErrorText(err);
  return /FOREIGN KEY constraint failed|SQLITE_CONSTRAINT_FOREIGNKEY/i.test(text);
}

function extractLocalMediaFilename(mediaPath: string | null | undefined): string | null {
  if (!mediaPath) return null;
  const match = LOCAL_MEDIA_URL_RE.exec(mediaPath.trim());
  return match?.[1] ?? null;
}

async function cleanupOrphanPublicMedia(paths: Array<string | null | undefined>): Promise<void> {
  const uniquePaths = new Set<string>();
  for (const raw of paths) {
    if (!raw) continue;
    const trimmed = raw.trim();
    if (LOCAL_MEDIA_URL_RE.test(trimmed)) {
      uniquePaths.add(trimmed);
    }
  }

  for (const mediaPath of uniquePaths) {
    const filename = extractLocalMediaFilename(mediaPath);
    if (!filename) continue;

    const [[galRef], [baRef], [settingsRef]] = await Promise.all([
      db
        .select({ id: galleryItems.id })
        .from(galleryItems)
        .where(eq(galleryItems.imagePath, mediaPath))
        .limit(1),
      db
        .select({ id: beforeAfterItems.id })
        .from(beforeAfterItems)
        .where(
          or(
            eq(beforeAfterItems.beforeImagePath, mediaPath),
            eq(beforeAfterItems.afterImagePath, mediaPath)
          )
        )
        .limit(1),
      db
        .select({ id: companySettings.id })
        .from(companySettings)
        .where(eq(companySettings.logoUrl, mediaPath))
        .limit(1),
    ]);

    if (!galRef && !baRef && !settingsRef) {
      await deleteStoredMedia(filename, 'public_media');
    }
  }
}

async function requireAdminAndCsrf(
  req: FastifyRequest,
  reply: FastifyReply,
  requireCsrf: boolean
): Promise<AuthenticatedAdmin | null> {
  const admin = await getAuthenticatedAdmin(req);
  if (!admin) {
    await reply
      .status(401)
      .send({ success: false, message: 'Autenticação administrativa necessária.' });
    return null;
  }
  if (requireCsrf && !verifyRequestCsrf(req, undefined, getSessionCsrfBinding(req))) {
    await reply.status(403).send({ success: false, message: 'Token CSRF inválido ou ausente.' });
    return null;
  }
  return admin;
}

interface OverviewQuery {
  quotesPage?: string;
  ordersPage?: string;
  limit?: string;
  quotesStatus?: string;
  quotesSearch?: string;
  ordersStage?: string;
  ordersSearch?: string;
}

export async function registerAdminApiRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/admin/login', async (req, reply) => {
    const rl = await checkRateLimit(req, 'admin_login', 5, 15 * 60_000, 1_000);
    if (!rl.allowed) {
      return reply.status(429).send({
        success: false,
        message: `Muitas tentativas de login. Aguarde ${rl.retryAfterSeconds}s.`,
      });
    }

    if (!verifyRequestCsrf(req)) {
      return reply.status(403).send({
        success: false,
        message: 'Sessão CSRF inválida. Recarregue a página de login.',
      });
    }

    const parsed = adminLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(422).send({
        success: false,
        message: parsed.error.issues[0]?.message ?? 'Credenciais inválidas.',
      });
    }

    const admin = await authenticateAdminCredentials(parsed.data.email, parsed.data.password);
    if (!admin) {
      return reply.status(401).send({
        success: false,
        message: 'E-mail ou senha inválidos.',
      });
    }

    const sessionBinding = await issueAdminSession(req, reply, admin.id);
    const freshCsrf = rotateCsrfCookie(reply, sessionBinding);

    return reply.status(200).send({
      success: true,
      admin,
      csrf_token: freshCsrf,
    });
  });

  app.post('/api/admin/logout', async (req, reply) => {
    const admin = await getAuthenticatedAdmin(req);
    const csrfBinding = admin ? getSessionCsrfBinding(req) : 'anon';
    if (!verifyRequestCsrf(req, undefined, csrfBinding)) {
      return reply.status(403).send({ success: false, message: 'Token CSRF inválido.' });
    }
    await destroyAdminSession(req, reply);
    rotateCsrfCookie(reply, 'anon');
    return reply.status(200).send({ success: true });
  });

  app.get('/api/admin/session', async (req, reply) => {
    const admin = await getAuthenticatedAdmin(req);
    const csrfBinding = admin ? getSessionCsrfBinding(req) : 'anon';
    const csrfToken = getOrIssueCsrfCookie(req, reply, csrfBinding);
    return reply.status(200).send({
      authenticated: Boolean(admin),
      admin,
      csrf_token: csrfToken,
    });
  });

  // Dashboard + snapshot paginado para o painel /admin
  app.get<{ Querystring: OverviewQuery }>('/api/admin/overview', async (req, reply) => {
    const admin = await requireAdminAndCsrf(req, reply, false);
    if (!admin) return;

    const query = req.query ?? {};
    const limit = parseBoundedInt(query.limit, 25, 1, 100);
    const requestedQuotesPage = parseBoundedInt(query.quotesPage, 1, 1, 10000);
    const requestedOrdersPage = parseBoundedInt(query.ordersPage, 1, 1, 10000);

    const quoteFilters: SQL[] = [];
    const quotesStatus = typeof query.quotesStatus === 'string' ? query.quotesStatus.trim() : '';
    if (quotesStatus && (QUOTE_STATUSES as readonly string[]).includes(quotesStatus)) {
      quoteFilters.push(eq(quoteRequests.status, quotesStatus));
    }
    const quotesSearch = typeof query.quotesSearch === 'string' ? query.quotesSearch.trim() : '';
    if (quotesSearch) {
      const pattern = `%${quotesSearch}%`;
      const searchCond = or(
        like(quoteRequests.trackingCode, pattern),
        like(quoteRequests.customerName, pattern),
        like(quoteRequests.partName, pattern)
      );
      if (searchCond) quoteFilters.push(searchCond);
    }
    const quotesWhere = quoteFilters.length > 0 ? and(...quoteFilters) : undefined;

    const orderFilters: SQL[] = [];
    const ordersStageNum = parseBoundedInt(query.ordersStage, 0, 0, 6);
    if (ordersStageNum >= 1 && ordersStageNum <= 6) {
      orderFilters.push(eq(orders.currentStage, ordersStageNum));
    }
    const ordersSearch = typeof query.ordersSearch === 'string' ? query.ordersSearch.trim() : '';
    if (ordersSearch) {
      const pattern = `%${ordersSearch}%`;
      const searchCond = or(
        like(orders.trackingCode, pattern),
        like(orders.customerName, pattern),
        like(orders.partSummary, pattern)
      );
      if (searchCond) orderFilters.push(searchCond);
    }
    const ordersWhere = orderFilters.length > 0 ? and(...orderFilters) : undefined;

    const [
      [pendingQ],
      [activeO],
      [completedO],
      [totalG],
      [totalQuotesRow],
      [totalOrdersRow],
      companyProfile,
      srvList,
      catList,
      galList,
      baList,
      testList,
    ] = await Promise.all([
      db.select({ v: count() }).from(quoteRequests).where(eq(quoteRequests.status, 'pending')),
      db.select({ v: count() }).from(orders).where(lt(orders.currentStage, 6)),
      db.select({ v: count() }).from(orders).where(eq(orders.currentStage, 6)),
      db.select({ v: count() }).from(galleryItems),
      quotesWhere
        ? db.select({ v: count() }).from(quoteRequests).where(quotesWhere)
        : db.select({ v: count() }).from(quoteRequests),
      ordersWhere
        ? db.select({ v: count() }).from(orders).where(ordersWhere)
        : db.select({ v: count() }).from(orders),
      loadPublicCompanyProfile(),
      db.select().from(services).orderBy(asc(services.sortOrder), asc(services.id)),
      db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.id)),
      db.select().from(galleryItems).orderBy(asc(galleryItems.sortOrder), desc(galleryItems.id)),
      db
        .select()
        .from(beforeAfterItems)
        .orderBy(asc(beforeAfterItems.sortOrder), desc(beforeAfterItems.id)),
      db.select().from(testimonials).orderBy(asc(testimonials.sortOrder), desc(testimonials.id)),
    ]);

    const totalQuotes = totalQuotesRow?.v ?? 0;
    const totalOrders = totalOrdersRow?.v ?? 0;
    const quotesTotalPages = Math.max(1, Math.ceil(totalQuotes / limit));
    const ordersTotalPages = Math.max(1, Math.ceil(totalOrders / limit));
    const quotesPage = Math.min(requestedQuotesPage, quotesTotalPages);
    const ordersPage = Math.min(requestedOrdersPage, ordersTotalPages);

    const [quoteList, orderList] = await Promise.all([
      (quotesWhere
        ? db.select().from(quoteRequests).where(quotesWhere)
        : db.select().from(quoteRequests)
      )
        .orderBy(desc(quoteRequests.id))
        .limit(limit)
        .offset((quotesPage - 1) * limit),
      (ordersWhere ? db.select().from(orders).where(ordersWhere) : db.select().from(orders))
        .orderBy(desc(orders.updatedAt), desc(orders.id))
        .limit(limit)
        .offset((ordersPage - 1) * limit),
    ]);

    const quoteIds = quoteList.map((q) => q.id);
    const orderIds = orderList.map((o) => o.id);

    const [attList, historyList] = await Promise.all([
      quoteIds.length > 0
        ? db
            .select()
            .from(quoteAttachments)
            .where(inArray(quoteAttachments.quoteRequestId, quoteIds))
            .orderBy(asc(quoteAttachments.id))
        : Promise.resolve([]),
      orderIds.length > 0
        ? db
            .select()
            .from(orderStageHistory)
            .where(inArray(orderStageHistory.orderId, orderIds))
            .orderBy(asc(orderStageHistory.id))
        : Promise.resolve([]),
    ]);

    const kpis: AdminDashboardKpisDto = {
      pendingQuotes: pendingQ?.v ?? 0,
      activeOrders: activeO?.v ?? 0,
      completedOrders: completedO?.v ?? 0,
      totalGalleryProjects: totalG?.v ?? 0,
      isEphemeralDb: ENV.IS_EPHEMERAL_DB,
    };

    const attachmentsByQuote = new Map<number, typeof attList>();
    for (const att of attList) {
      const list = attachmentsByQuote.get(att.quoteRequestId) ?? [];
      list.push(att);
      attachmentsByQuote.set(att.quoteRequestId, list);
    }

    const historyByOrder = new Map<number, typeof historyList>();
    for (const h of historyList) {
      const list = historyByOrder.get(h.orderId) ?? [];
      list.push(h);
      historyByOrder.set(h.orderId, list);
    }

    return reply.status(200).send({
      success: true,
      kpis,
      company: companyProfile,
      services: srvList,
      categories: catList,
      galleryItems: galList,
      beforeAfterItems: baList,
      testimonials: testList,
      quotes: quoteList.map((q) => ({
        ...q,
        attachments: (attachmentsByQuote.get(q.id) ?? []).map((a) => ({
          id: a.id,
          originalFilename: a.originalFilename,
          mimeType: a.mimeType,
          sizeBytes: a.sizeBytes,
          url: `/api/admin/attachments/${a.id}`,
        })),
      })),
      orders: orderList.map((o) => ({
        ...o,
        history: historyByOrder.get(o.id) ?? [],
      })),
      pagination: {
        limit,
        quotes: {
          page: quotesPage,
          limit,
          total: totalQuotes,
          totalPages: quotesTotalPages,
        },
        orders: {
          page: ordersPage,
          limit,
          total: totalOrders,
          totalPages: ordersTotalPages,
        },
      },
    });
  });

  // Upload publico autenticado para Galeria / Antes-Depois / Logo Oficial (salvo no LibSQL/Turso)
  app.post('/api/admin/upload', async (req, reply) => {
    const admin = await requireAdminAndCsrf(req, reply, true);
    if (!admin) return;

    if (!req.isMultipart()) {
      return reply
        .status(400)
        .send({ success: false, message: 'Envie o arquivo via multipart/form-data.' });
    }

    try {
      const filePart = await req.file({ limits: { fileSize: MAX_UPLOAD_FILE_BYTES } });
      if (!filePart) {
        return reply.status(400).send({ success: false, message: 'Nenhum arquivo selecionado.' });
      }
      const buffer = await filePart.toBuffer();
      if (filePart.file.truncated) {
        return reply
          .status(413)
          .send({ success: false, message: 'A imagem excede o limite de 4 MB.' });
      }

      const saved = await saveValidatedImage(buffer, filePart.filename || 'midia', 'public_media');
      return reply.status(200).send({
        success: true,
        url: saved.publicUrlPath,
        mimeType: saved.mimeType,
        sizeBytes: saved.sizeBytes,
      });
    } catch (err) {
      return reply.status(422).send({
        success: false,
        message: err instanceof Error ? err.message : 'Falha ao validar imagem.',
      });
    }
  });

  // Streaming autenticado de foto privada de orcamento
  app.get<{ Params: { id: string } }>('/api/admin/attachments/:id', async (req, reply) => {
    const admin = await requireAdminAndCsrf(req, reply, false);
    if (!admin) return;

    const attId = parsePositiveId(req.params.id);
    if (!attId) {
      return reply.status(400).send({ success: false, message: 'ID inválido.' });
    }

    const [att] = await db
      .select()
      .from(quoteAttachments)
      .where(eq(quoteAttachments.id, attId))
      .limit(1);

    if (!att) {
      return reply.status(404).send({ success: false, message: 'Anexo não encontrado.' });
    }

    const bytes = await readPrivateQuoteAttachment(att.storedFilename);
    if (!bytes) {
      return reply.status(404).send({ success: false, message: 'Arquivo físico ausente.' });
    }

    reply.header('Content-Type', att.mimeType);
    reply.header('Content-Length', bytes.length);
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('Content-Security-Policy', "default-src 'none'");
    reply.header('Cache-Control', 'private, no-store');
    return reply.status(200).send(bytes);
  });

  // Configuracoes Institucionais & Logo Oficial
  app.put('/api/admin/company-settings', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const parsed = adminCompanySettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(422).send({
        success: false,
        message: parsed.error.issues[0]?.message ?? 'Dados institucionais inválidos.',
      });
    }

    const now = new Date().toISOString();
    const values = {
      id: 1,
      ...parsed.data,
      updatedAt: now,
    };

    const [existing] = await db
      .select({ id: companySettings.id, logoUrl: companySettings.logoUrl })
      .from(companySettings)
      .where(eq(companySettings.id, 1))
      .limit(1);

    if (existing) {
      await db.update(companySettings).set(values).where(eq(companySettings.id, 1));
      if (existing.logoUrl && existing.logoUrl !== parsed.data.logoUrl) {
        await cleanupOrphanPublicMedia([existing.logoUrl]);
      }
    } else {
      await db.insert(companySettings).values(values);
    }

    return reply.status(200).send({ success: true });
  });

  // CRUD Depoimentos Reais
  app.post('/api/admin/testimonials', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const parsed = adminTestimonialSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(422).send({
        success: false,
        message: parsed.error.issues[0]?.message ?? 'Dados do depoimento inválidos.',
      });
    }
    const now = new Date().toISOString();
    const [created] = await db
      .insert(testimonials)
      .values({ ...parsed.data, createdAt: now, updatedAt: now })
      .returning();
    return reply.status(201).send({ success: true, item: created });
  });

  app.put<{ Params: { id: string } }>('/api/admin/testimonials/:id', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return reply.status(400).send({ success: false, message: 'ID inválido.' });
    }
    const parsed = adminTestimonialSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(422).send({
        success: false,
        message: parsed.error.issues[0]?.message ?? 'Dados do depoimento inválidos.',
      });
    }
    const [updated] = await db
      .update(testimonials)
      .set({ ...parsed.data, updatedAt: new Date().toISOString() })
      .where(eq(testimonials.id, id))
      .returning();
    if (!updated) {
      return reply.status(404).send({ success: false, message: 'Depoimento não encontrado.' });
    }
    return reply.status(200).send({ success: true, item: updated });
  });

  app.delete<{ Params: { id: string } }>('/api/admin/testimonials/:id', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return reply.status(400).send({ success: false, message: 'ID inválido.' });
    }
    const [deleted] = await db
      .delete(testimonials)
      .where(eq(testimonials.id, id))
      .returning({ id: testimonials.id });
    if (!deleted) {
      return reply.status(404).send({ success: false, message: 'Depoimento não encontrado.' });
    }
    return reply.status(200).send({ success: true });
  });

  // CRUD Servicos
  app.post('/api/admin/services', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const parsed = adminServiceSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(422).send({
        success: false,
        message: parsed.error.issues[0]?.message ?? 'Dados do serviço inválidos.',
      });
    }
    const now = new Date().toISOString();
    try {
      const [created] = await db
        .insert(services)
        .values({ ...parsed.data, createdAt: now, updatedAt: now })
        .returning();
      return reply.status(201).send({ success: true, item: created });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return reply.status(409).send({ success: false, message: 'Slug de serviço já existente.' });
      }
      throw err;
    }
  });

  app.put<{ Params: { id: string } }>('/api/admin/services/:id', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return reply.status(400).send({ success: false, message: 'ID inválido.' });
    }
    const parsed = adminServiceSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(422).send({
        success: false,
        message: parsed.error.issues[0]?.message ?? 'Dados inválidos para o serviço.',
      });
    }
    try {
      const [updated] = await db
        .update(services)
        .set({ ...parsed.data, updatedAt: new Date().toISOString() })
        .where(eq(services.id, id))
        .returning();
      if (!updated) {
        return reply.status(404).send({ success: false, message: 'Serviço não encontrado.' });
      }
      return reply.status(200).send({ success: true, item: updated });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return reply.status(409).send({ success: false, message: 'Slug de serviço já existente.' });
      }
      throw err;
    }
  });

  app.delete<{ Params: { id: string } }>('/api/admin/services/:id', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return reply.status(400).send({ success: false, message: 'ID inválido.' });
    }
    const [deleted] = await db
      .delete(services)
      .where(eq(services.id, id))
      .returning({ id: services.id });
    if (!deleted) {
      return reply.status(404).send({ success: false, message: 'Serviço não encontrado.' });
    }
    return reply.status(200).send({ success: true });
  });

  // CRUD Categorias
  app.post('/api/admin/categories', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const parsed = adminCategorySchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(422).send({
        success: false,
        message: parsed.error.issues[0]?.message ?? 'Dados da categoria inválidos.',
      });
    }
    try {
      const [created] = await db
        .insert(categories)
        .values({ ...parsed.data, createdAt: new Date().toISOString() })
        .returning();
      return reply.status(201).send({ success: true, item: created });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return reply
          .status(409)
          .send({ success: false, message: 'Slug de categoria já existente.' });
      }
      throw err;
    }
  });

  app.put<{ Params: { id: string } }>('/api/admin/categories/:id', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return reply.status(400).send({ success: false, message: 'ID inválido.' });
    }
    const parsed = adminCategorySchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(422).send({
        success: false,
        message: parsed.error.issues[0]?.message ?? 'Dados da categoria inválidos.',
      });
    }
    try {
      const [updated] = await db
        .update(categories)
        .set(parsed.data)
        .where(eq(categories.id, id))
        .returning();
      if (!updated) {
        return reply.status(404).send({ success: false, message: 'Categoria não encontrada.' });
      }
      return reply.status(200).send({ success: true, item: updated });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return reply
          .status(409)
          .send({ success: false, message: 'Slug de categoria já existente.' });
      }
      throw err;
    }
  });

  app.delete<{ Params: { id: string } }>('/api/admin/categories/:id', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return reply.status(400).send({ success: false, message: 'ID inválido.' });
    }
    try {
      const [deleted] = await db
        .delete(categories)
        .where(eq(categories.id, id))
        .returning({ id: categories.id });
      if (!deleted) {
        return reply.status(404).send({ success: false, message: 'Categoria não encontrada.' });
      }
      return reply.status(200).send({ success: true });
    } catch (err) {
      if (isForeignKeyConstraintError(err)) {
        return reply.status(409).send({
          success: false,
          message:
            'Não é possível excluir uma categoria que possui projetos vinculados na galeria.',
        });
      }
      throw err;
    }
  });

  // CRUD Galeria
  app.post('/api/admin/gallery', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const parsed = adminGalleryItemSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(422).send({
        success: false,
        message: parsed.error.issues[0]?.message ?? 'Dados do projeto inválidos.',
      });
    }
    const now = new Date().toISOString();
    try {
      const [created] = await db
        .insert(galleryItems)
        .values({ ...parsed.data, createdAt: now, updatedAt: now })
        .returning();
      return reply.status(201).send({ success: true, item: created });
    } catch (err) {
      if (isForeignKeyConstraintError(err)) {
        return reply
          .status(422)
          .send({ success: false, message: 'Categoria ou serviço vinculado inválido.' });
      }
      throw err;
    }
  });

  app.put<{ Params: { id: string } }>('/api/admin/gallery/:id', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return reply.status(400).send({ success: false, message: 'ID inválido.' });
    }
    const parsed = adminGalleryItemSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(422).send({
        success: false,
        message: parsed.error.issues[0]?.message ?? 'Dados do projeto inválidos.',
      });
    }

    const [previous] = await db
      .select({ imagePath: galleryItems.imagePath })
      .from(galleryItems)
      .where(eq(galleryItems.id, id))
      .limit(1);

    if (!previous) {
      return reply.status(404).send({ success: false, message: 'Projeto não encontrado.' });
    }

    try {
      const [updated] = await db
        .update(galleryItems)
        .set({ ...parsed.data, updatedAt: new Date().toISOString() })
        .where(eq(galleryItems.id, id))
        .returning();
      if (!updated) {
        return reply.status(404).send({ success: false, message: 'Projeto não encontrado.' });
      }
      if (previous.imagePath !== updated.imagePath) {
        await cleanupOrphanPublicMedia([previous.imagePath]);
      }
      return reply.status(200).send({ success: true, item: updated });
    } catch (err) {
      if (isForeignKeyConstraintError(err)) {
        return reply
          .status(422)
          .send({ success: false, message: 'Categoria ou serviço vinculado inválido.' });
      }
      throw err;
    }
  });

  app.delete<{ Params: { id: string } }>('/api/admin/gallery/:id', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return reply.status(400).send({ success: false, message: 'ID inválido.' });
    }
    const [deleted] = await db
      .delete(galleryItems)
      .where(eq(galleryItems.id, id))
      .returning({ id: galleryItems.id, imagePath: galleryItems.imagePath });
    if (!deleted) {
      return reply.status(404).send({ success: false, message: 'Projeto não encontrado.' });
    }
    await cleanupOrphanPublicMedia([deleted.imagePath]);
    return reply.status(200).send({ success: true });
  });

  // CRUD Comparador Antes e Depois
  app.post('/api/admin/before-after', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const parsed = adminBeforeAfterSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(422).send({
        success: false,
        message: parsed.error.issues[0]?.message ?? 'Dados do comparativo inválidos.',
      });
    }
    const now = new Date().toISOString();
    const [created] = await db
      .insert(beforeAfterItems)
      .values({ ...parsed.data, createdAt: now, updatedAt: now })
      .returning();
    return reply.status(201).send({ success: true, item: created });
  });

  app.put<{ Params: { id: string } }>('/api/admin/before-after/:id', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return reply.status(400).send({ success: false, message: 'ID inválido.' });
    }
    const parsed = adminBeforeAfterSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(422).send({
        success: false,
        message: parsed.error.issues[0]?.message ?? 'Dados do comparativo inválidos.',
      });
    }

    const [previous] = await db
      .select({
        beforeImagePath: beforeAfterItems.beforeImagePath,
        afterImagePath: beforeAfterItems.afterImagePath,
      })
      .from(beforeAfterItems)
      .where(eq(beforeAfterItems.id, id))
      .limit(1);

    if (!previous) {
      return reply.status(404).send({ success: false, message: 'Comparativo não encontrado.' });
    }

    const [updated] = await db
      .update(beforeAfterItems)
      .set({ ...parsed.data, updatedAt: new Date().toISOString() })
      .where(eq(beforeAfterItems.id, id))
      .returning();
    if (!updated) {
      return reply.status(404).send({ success: false, message: 'Comparativo não encontrado.' });
    }

    const replacedPaths: Array<string | null> = [];
    if (previous.beforeImagePath && previous.beforeImagePath !== updated.beforeImagePath) {
      replacedPaths.push(previous.beforeImagePath);
    }
    if (previous.afterImagePath && previous.afterImagePath !== updated.afterImagePath) {
      replacedPaths.push(previous.afterImagePath);
    }
    if (replacedPaths.length > 0) {
      await cleanupOrphanPublicMedia(replacedPaths);
    }

    return reply.status(200).send({ success: true, item: updated });
  });

  app.delete<{ Params: { id: string } }>('/api/admin/before-after/:id', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return reply.status(400).send({ success: false, message: 'ID inválido.' });
    }
    const [deleted] = await db
      .delete(beforeAfterItems)
      .where(eq(beforeAfterItems.id, id))
      .returning({
        id: beforeAfterItems.id,
        beforeImagePath: beforeAfterItems.beforeImagePath,
        afterImagePath: beforeAfterItems.afterImagePath,
      });
    if (!deleted) {
      return reply.status(404).send({ success: false, message: 'Comparativo não encontrado.' });
    }
    await cleanupOrphanPublicMedia([deleted.beforeImagePath, deleted.afterImagePath]);
    return reply.status(200).send({ success: true });
  });

  // Atualizacao de Status de Orcamento e Conversao em Avaliacao (transacional)
  app.patch<{ Params: { id: string } }>('/api/admin/quotes/:id/status', async (req, reply) => {
    const admin = await requireAdminAndCsrf(req, reply, true);
    if (!admin) return;
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return reply.status(400).send({ success: false, message: 'ID inválido.' });
    }
    const parsed = adminQuoteStatusUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(422).send({
        success: false,
        message: parsed.error.issues[0]?.message ?? 'Status inválido.',
      });
    }

    const now = new Date().toISOString();
    const updatedQuote = await db.transaction(async (tx) => {
      const [quoteRow] = await tx
        .update(quoteRequests)
        .set({ status: parsed.data.status, updatedAt: now })
        .where(eq(quoteRequests.id, id))
        .returning({ id: quoteRequests.id });

      if (!quoteRow) {
        return null;
      }

      if (parsed.data.status === 'converted') {
        const [linkedOrder] = await tx
          .select()
          .from(orders)
          .where(eq(orders.quoteRequestId, id))
          .limit(1);

        if (linkedOrder && linkedOrder.currentStage === 1) {
          const label2 = getOrderStageLabel(2);
          const note = 'Peça encaminhada para avaliação técnica da equipe Cromoforte.';
          await tx
            .update(orders)
            .set({ currentStage: 2, publicNote: note, updatedAt: now })
            .where(eq(orders.id, linkedOrder.id));

          await tx.insert(orderStageHistory).values({
            orderId: linkedOrder.id,
            stage: 2,
            stageLabel: label2,
            publicNote: note,
            changedByUserId: admin.id,
            createdAt: now,
          });
        }
      }

      return quoteRow;
    });

    if (!updatedQuote) {
      return reply.status(404).send({ success: false, message: 'Orçamento não encontrado.' });
    }

    return reply.status(200).send({ success: true });
  });

  // Atualizacao das 6 Etapas de Pedido (transacional)
  app.patch<{ Params: { id: string } }>('/api/admin/orders/:id/stage', async (req, reply) => {
    const admin = await requireAdminAndCsrf(req, reply, true);
    if (!admin) return;

    const id = parsePositiveId(req.params.id);
    if (!id) {
      return reply.status(400).send({ success: false, message: 'ID inválido.' });
    }
    const parsed = adminOrderStageUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(422).send({
        success: false,
        message: parsed.error.issues[0]?.message ?? 'Etapa inválida.',
      });
    }

    const now = new Date().toISOString();
    const stageLabel = getOrderStageLabel(parsed.data.stage);

    const updatedOrder = await db.transaction(async (tx) => {
      const [existing] = await tx.select().from(orders).where(eq(orders.id, id)).limit(1);
      if (!existing) {
        return null;
      }

      const [updated] = await tx
        .update(orders)
        .set({
          currentStage: parsed.data.stage,
          publicNote: parsed.data.publicNote,
          internalNote:
            parsed.data.internalNote !== null ? parsed.data.internalNote : existing.internalNote,
          updatedAt: now,
        })
        .where(eq(orders.id, id))
        .returning({ id: orders.id });

      if (!updated) {
        return null;
      }

      await tx.insert(orderStageHistory).values({
        orderId: id,
        stage: parsed.data.stage,
        stageLabel,
        publicNote: parsed.data.publicNote,
        changedByUserId: admin.id,
        createdAt: now,
      });

      return updated;
    });

    if (!updatedOrder) {
      return reply.status(404).send({ success: false, message: 'Pedido não encontrado.' });
    }

    return reply.status(200).send({ success: true });
  });
}
