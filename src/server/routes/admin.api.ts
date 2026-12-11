import { asc, count, desc, eq, lt } from 'drizzle-orm';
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
import { MAX_UPLOAD_FILE_BYTES, getOrderStageLabel } from '../../shared/constants.js';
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
  readPrivateQuoteAttachment,
  saveValidatedImage,
} from '../services/storage.service.js';

function parsePositiveId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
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

  // Dashboard + snapshot completo para o painel /admin
  app.get('/api/admin/overview', async (req, reply) => {
    const admin = await requireAdminAndCsrf(req, reply, false);
    if (!admin) return;

    const [
      [pendingQ],
      [activeO],
      [completedO],
      [totalG],
      companyProfile,
      srvList,
      catList,
      galList,
      baList,
      testList,
      quoteList,
      attList,
      orderList,
      historyList,
    ] = await Promise.all([
      db.select({ v: count() }).from(quoteRequests).where(eq(quoteRequests.status, 'pending')),
      db.select({ v: count() }).from(orders).where(lt(orders.currentStage, 6)),
      db.select({ v: count() }).from(orders).where(eq(orders.currentStage, 6)),
      db.select({ v: count() }).from(galleryItems),
      loadPublicCompanyProfile(),
      db.select().from(services).orderBy(asc(services.sortOrder), asc(services.id)),
      db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.id)),
      db.select().from(galleryItems).orderBy(asc(galleryItems.sortOrder), desc(galleryItems.id)),
      db
        .select()
        .from(beforeAfterItems)
        .orderBy(asc(beforeAfterItems.sortOrder), desc(beforeAfterItems.id)),
      db.select().from(testimonials).orderBy(asc(testimonials.sortOrder), desc(testimonials.id)),
      db.select().from(quoteRequests).orderBy(desc(quoteRequests.id)),
      db.select().from(quoteAttachments).orderBy(asc(quoteAttachments.id)),
      db.select().from(orders).orderBy(desc(orders.updatedAt), desc(orders.id)),
      db.select().from(orderStageHistory).orderBy(asc(orderStageHistory.id)),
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
      .select({ id: companySettings.id })
      .from(companySettings)
      .where(eq(companySettings.id, 1))
      .limit(1);

    if (existing) {
      await db.update(companySettings).set(values).where(eq(companySettings.id, 1));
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
      return reply
        .status(422)
        .send({ success: false, message: parsed.error.issues[0]?.message });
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
    const parsed = adminTestimonialSchema.safeParse(req.body);
    if (!id || !parsed.success) {
      return reply.status(422).send({ success: false, message: 'Dados inválidos.' });
    }
    const [updated] = await db
      .update(testimonials)
      .set({ ...parsed.data, updatedAt: new Date().toISOString() })
      .where(eq(testimonials.id, id))
      .returning();
    return reply.status(200).send({ success: true, item: updated });
  });

  app.delete<{ Params: { id: string } }>('/api/admin/testimonials/:id', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return reply.status(400).send({ success: false, message: 'ID inválido.' });
    }
    await db.delete(testimonials).where(eq(testimonials.id, id));
    return reply.status(200).send({ success: true });
  });

  // CRUD Servicos
  app.post('/api/admin/services', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const parsed = adminServiceSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(422).send({ success: false, message: parsed.error.issues[0]?.message });
    }
    const now = new Date().toISOString();
    try {
      const [created] = await db
        .insert(services)
        .values({ ...parsed.data, createdAt: now, updatedAt: now })
        .returning();
      return reply.status(201).send({ success: true, item: created });
    } catch {
      return reply.status(409).send({ success: false, message: 'Slug de serviço já existente.' });
    }
  });

  app.put<{ Params: { id: string } }>('/api/admin/services/:id', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const id = parsePositiveId(req.params.id);
    const parsed = adminServiceSchema.safeParse(req.body);
    if (!id || !parsed.success) {
      return reply.status(422).send({ success: false, message: 'Dados inválidos para o serviço.' });
    }
    const [updated] = await db
      .update(services)
      .set({ ...parsed.data, updatedAt: new Date().toISOString() })
      .where(eq(services.id, id))
      .returning();
    return reply.status(200).send({ success: true, item: updated });
  });

  app.delete<{ Params: { id: string } }>('/api/admin/services/:id', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return reply.status(400).send({ success: false, message: 'ID inválido.' });
    }
    await db.delete(services).where(eq(services.id, id));
    return reply.status(200).send({ success: true });
  });

  // CRUD Categorias
  app.post('/api/admin/categories', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const parsed = adminCategorySchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(422).send({ success: false, message: parsed.error.issues[0]?.message });
    }
    try {
      const [created] = await db
        .insert(categories)
        .values({ ...parsed.data, createdAt: new Date().toISOString() })
        .returning();
      return reply.status(201).send({ success: true, item: created });
    } catch {
      return reply.status(409).send({ success: false, message: 'Slug de categoria já existente.' });
    }
  });

  app.put<{ Params: { id: string } }>('/api/admin/categories/:id', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const id = parsePositiveId(req.params.id);
    const parsed = adminCategorySchema.safeParse(req.body);
    if (!id || !parsed.success) {
      return reply.status(422).send({ success: false, message: 'Dados inválidos.' });
    }
    const [updated] = await db
      .update(categories)
      .set(parsed.data)
      .where(eq(categories.id, id))
      .returning();
    return reply.status(200).send({ success: true, item: updated });
  });

  app.delete<{ Params: { id: string } }>('/api/admin/categories/:id', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return reply.status(400).send({ success: false, message: 'ID inválido.' });
    }
    try {
      await db.delete(categories).where(eq(categories.id, id));
      return reply.status(200).send({ success: true });
    } catch {
      return reply.status(409).send({
        success: false,
        message:
          'Não é possível excluir uma categoria que possui projetos vinculados na galeria.',
      });
    }
  });

  // CRUD Galeria
  app.post('/api/admin/gallery', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const parsed = adminGalleryItemSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(422).send({ success: false, message: parsed.error.issues[0]?.message });
    }
    const now = new Date().toISOString();
    try {
      const [created] = await db
        .insert(galleryItems)
        .values({ ...parsed.data, createdAt: now, updatedAt: now })
        .returning();
      return reply.status(201).send({ success: true, item: created });
    } catch {
      return reply
        .status(422)
        .send({ success: false, message: 'Categoria ou serviço vinculado inválido.' });
    }
  });

  app.put<{ Params: { id: string } }>('/api/admin/gallery/:id', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const id = parsePositiveId(req.params.id);
    const parsed = adminGalleryItemSchema.safeParse(req.body);
    if (!id || !parsed.success) {
      return reply.status(422).send({ success: false, message: 'Dados inválidos.' });
    }
    try {
      const [updated] = await db
        .update(galleryItems)
        .set({ ...parsed.data, updatedAt: new Date().toISOString() })
        .where(eq(galleryItems.id, id))
        .returning();
      return reply.status(200).send({ success: true, item: updated });
    } catch {
      return reply
        .status(422)
        .send({ success: false, message: 'Categoria ou serviço vinculado inválido.' });
    }
  });

  app.delete<{ Params: { id: string } }>('/api/admin/gallery/:id', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return reply.status(400).send({ success: false, message: 'ID inválido.' });
    }
    await db.delete(galleryItems).where(eq(galleryItems.id, id));
    return reply.status(200).send({ success: true });
  });

  // CRUD Comparador Antes e Depois
  app.post('/api/admin/before-after', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const parsed = adminBeforeAfterSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(422).send({ success: false, message: parsed.error.issues[0]?.message });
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
    const parsed = adminBeforeAfterSchema.safeParse(req.body);
    if (!id || !parsed.success) {
      return reply.status(422).send({ success: false, message: 'Dados inválidos.' });
    }
    const [updated] = await db
      .update(beforeAfterItems)
      .set({ ...parsed.data, updatedAt: new Date().toISOString() })
      .where(eq(beforeAfterItems.id, id))
      .returning();
    return reply.status(200).send({ success: true, item: updated });
  });

  app.delete<{ Params: { id: string } }>('/api/admin/before-after/:id', async (req, reply) => {
    if (!(await requireAdminAndCsrf(req, reply, true))) return;
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return reply.status(400).send({ success: false, message: 'ID inválido.' });
    }
    await db.delete(beforeAfterItems).where(eq(beforeAfterItems.id, id));
    return reply.status(200).send({ success: true });
  });

  // Atualizacao de Status de Orcamento e Conversao em Avaliacao
  app.patch<{ Params: { id: string } }>('/api/admin/quotes/:id/status', async (req, reply) => {
    const admin = await requireAdminAndCsrf(req, reply, true);
    if (!admin) return;
    const id = parsePositiveId(req.params.id);
    const parsed = adminQuoteStatusUpdateSchema.safeParse(req.body);
    if (!id || !parsed.success) {
      return reply.status(422).send({ success: false, message: 'Status inválido.' });
    }

    const now = new Date().toISOString();
    await db
      .update(quoteRequests)
      .set({ status: parsed.data.status, updatedAt: now })
      .where(eq(quoteRequests.id, id));

    if (parsed.data.status === 'converted') {
      const [linkedOrder] = await db
        .select()
        .from(orders)
        .where(eq(orders.quoteRequestId, id))
        .limit(1);

      if (linkedOrder && linkedOrder.currentStage === 1) {
        const label2 = getOrderStageLabel(2);
        const note = 'Peça encaminhada para avaliação técnica da equipe Cromoforte.';
        await db
          .update(orders)
          .set({ currentStage: 2, publicNote: note, updatedAt: now })
          .where(eq(orders.id, linkedOrder.id));

        await db.insert(orderStageHistory).values({
          orderId: linkedOrder.id,
          stage: 2,
          stageLabel: label2,
          publicNote: note,
          changedByUserId: admin.id,
          createdAt: now,
        });
      }
    }

    return reply.status(200).send({ success: true });
  });

  // Atualizacao das 6 Etapas de Pedido
  app.patch<{ Params: { id: string } }>('/api/admin/orders/:id/stage', async (req, reply) => {
    const admin = await requireAdminAndCsrf(req, reply, true);
    if (!admin) return;

    const id = parsePositiveId(req.params.id);
    const parsed = adminOrderStageUpdateSchema.safeParse(req.body);
    if (!id || !parsed.success) {
      return reply.status(422).send({ success: false, message: 'Etapa inválida.' });
    }

    const [existing] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
    if (!existing) {
      return reply.status(404).send({ success: false, message: 'Pedido não encontrado.' });
    }

    const now = new Date().toISOString();
    const stageLabel = getOrderStageLabel(parsed.data.stage);

    await db
      .update(orders)
      .set({
        currentStage: parsed.data.stage,
        publicNote: parsed.data.publicNote,
        internalNote:
          parsed.data.internalNote !== null ? parsed.data.internalNote : existing.internalNote,
        updatedAt: now,
      })
      .where(eq(orders.id, id));

    await db.insert(orderStageHistory).values({
      orderId: id,
      stage: parsed.data.stage,
      stageLabel,
      publicNote: parsed.data.publicNote,
      changedByUserId: admin.id,
      createdAt: now,
    });

    return reply.status(200).send({ success: true });
  });
}
