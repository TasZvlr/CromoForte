import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-api-int-'));
const dbFile = path.join(tmpDir, 'integration.db');
const ADMIN_EMAIL = 'admin@cromoforte.test';
const ADMIN_PASSWORD = 'SuperSecurePassword123!';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = `file:${dbFile.replaceAll('\\', '/')}`;
process.env.SESSION_SECRET = 'test-only-cromoforte-integration-secret-32chars';
process.env.ADMIN_SEED_EMAIL = ADMIN_EMAIL;
process.env.ADMIN_SEED_PASSWORD = ADMIN_PASSWORD;
process.env.MAIL_DRIVER = 'log';

const { db, libsqlClient } = await import('../../src/db/index.js');
const { mediaBlobs, orderStageHistory, orders, quoteAttachments, quoteRequests } = await import(
  '../../src/db/schema.js'
);
const { deleteStoredMedia } = await import('../../src/server/services/storage.service.js');
const { buildApp } = await import('../../src/server/app.js');

// PNG 1x1 valido (magic bytes reais + estrutura completa)
const VALID_1X1_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

function buildMultipartBody(
  fields: Record<string, string>,
  files: Array<{ fieldName: string; filename: string; contentType: string; data: Buffer }> = []
): { body: Buffer; contentType: string } {
  const boundary = `----CfTestBoundary${Date.now()}${Math.random().toString(16).slice(2)}`;
  const chunks: Buffer[] = [];

  for (const [key, value] of Object.entries(fields)) {
    chunks.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${value}\r\n`
      )
    );
  }

  for (const file of files) {
    chunks.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${file.fieldName}"; filename="${file.filename}"\r\nContent-Type: ${file.contentType}\r\n\r\n`
      )
    );
    chunks.push(file.data);
    chunks.push(Buffer.from('\r\n'));
  }

  chunks.push(Buffer.from(`--${boundary}--\r\n`));
  return {
    body: Buffer.concat(chunks),
    contentType: `multipart/form-data; boundary=${boundary}`,
  };
}

function extractCookies(setCookieHeader: string | string[] | undefined): Record<string, string> {
  const jar: Record<string, string> = {};
  if (!setCookieHeader) return jar;
  const list = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader];
  for (const raw of list) {
    const firstPart = raw.split(';')[0] ?? '';
    const eqIdx = firstPart.indexOf('=');
    if (eqIdx > 0) {
      jar[firstPart.slice(0, eqIdx).trim()] = firstPart.slice(eqIdx + 1).trim();
    }
  }
  return jar;
}

function formatCookieHeader(jar: Record<string, string>): string {
  return Object.entries(jar)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

describe('Cromoforte HTTP integration tests', () => {
  let app: FastifyInstance;

  before(async () => {
    app = await buildApp({ runStartupSeed: true, ensurePwaIcons: false });
    await app.ready();
  });

  after(async () => {
    // Limpa arquivos de cache local de anexos privados gerados durante o teste
    const atts = await db
      .select({ storedFilename: quoteAttachments.storedFilename })
      .from(quoteAttachments);
    await Promise.all(atts.map((a) => deleteStoredMedia(a.storedFilename, 'private_quote')));

    await app.close();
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

  async function getAnonymousCsrf(remoteAddress = '198.51.100.1'): Promise<{
    token: string;
    cookieHeader: string;
  }> {
    const res = await app.inject({
      method: 'GET',
      url: '/api/csrf',
      remoteAddress,
    });
    assert.equal(res.statusCode, 200);
    const body = res.json<{ csrf_token: string }>();
    const cookies = extractCookies(res.headers['set-cookie']);
    return {
      token: body.csrf_token,
      cookieHeader: formatCookieHeader(cookies),
    };
  }

  async function loginAsAdmin(remoteAddress = '198.51.100.99'): Promise<{
    csrfToken: string;
    cookieHeader: string;
  }> {
    const sessRes = await app.inject({
      method: 'GET',
      url: '/api/admin/session',
      remoteAddress,
    });
    const sessBody = sessRes.json<{ csrf_token: string }>();
    const jar = extractCookies(sessRes.headers['set-cookie']);

    const loginRes = await app.inject({
      method: 'POST',
      url: '/api/admin/login',
      remoteAddress,
      headers: {
        cookie: formatCookieHeader(jar),
        'x-csrf-token': sessBody.csrf_token,
      },
      payload: {
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD,
      },
    });
    assert.equal(loginRes.statusCode, 200);
    const loginBody = loginRes.json<{ success: boolean; csrf_token: string }>();
    const updatedJar = { ...jar, ...extractCookies(loginRes.headers['set-cookie']) };
    return {
      csrfToken: loginBody.csrf_token,
      cookieHeader: formatCookieHeader(updatedJar),
    };
  }

  it('serves public SSR pages, SEO tags, optional email field and PWA endpoints', async () => {
    const homeRes = await app.inject({ method: 'GET', url: '/' });
    assert.equal(homeRes.statusCode, 200);
    assert.match(homeRes.body, /<link rel="canonical"/);
    assert.match(homeRes.body, /property="og:image"/);
    assert.match(homeRes.body, /name="twitter:card" content="summary_large_image"/);
    assert.match(homeRes.body, /fetchpriority="high"/);
    assert.match(homeRes.body, /E-mail \(Opcional/);
    assert.doesNotMatch(homeRes.body, /id="customerEmail"[^>]*required/);
    assert.match(homeRes.body, /<a href="#envio-nacional" class="nav-link">Envio<\/a>/);
    assert.match(homeRes.body, /14 a 30 dias úteis/);
    assert.match(homeRes.body, /class="mobile-cta-bar"/);
    assert.match(homeRes.body, /Orçamento no WhatsApp/);
    assert.match(homeRes.body, /Cromagem em Salvador/i);
    assert.match(homeRes.body, /Archivo:wght@600;700;800/);
    assert.doesNotMatch(homeRes.body, /\sstyle="/);

    const adminRes = await app.inject({ method: 'GET', url: '/admin' });
    assert.equal(adminRes.statusCode, 200);
    assert.match(adminRes.body, /role="tab"/);
    assert.match(adminRes.body, /aria-selected="true"/);

    const manifestRes = await app.inject({ method: 'GET', url: '/manifest.webmanifest' });
    assert.equal(manifestRes.statusCode, 200);

    const offlineRes = await app.inject({ method: 'GET', url: '/offline.html' });
    assert.equal(offlineRes.statusCode, 200);
    assert.match(offlineRes.body, /\/icons\/icon-192\.png/);

    const robotsRes = await app.inject({ method: 'GET', url: '/robots.txt' });
    assert.equal(robotsRes.statusCode, 200);
    const sitemapRes = await app.inject({ method: 'GET', url: '/sitemap.xml' });
    assert.equal(sitemapRes.statusCode, 200);
  });

  it('handles quote submission without email, with email, CSRF 403, honeypot, invalid upload 422 and rate limit 429', async () => {
    const baseFields = {
      customerSegment: 'automotivo_particular',
      customerName: 'Roberto Silva',
      customerEmail: '',
      customerPhone: '(71) 99102-2674',
      cityState: 'Salvador - BA',
      companyDocument: '',
      vehicleType: 'carro',
      partName: 'Grade Frontal Maverick',
      substrateMaterial: 'zamac',
      serviceTitle: 'Cromagem Decorativa',
      partCondition: 'oxidacao_moderada',
      notes: 'Grade inteira com pontos de oxidação nas bordas, cerca de 1,10m.',
      websiteHp: '',
    };

    // 1. CSRF ausente/invalido -> 403
    const badCsrfRes = await app.inject({
      method: 'POST',
      url: '/api/quotes',
      remoteAddress: '198.51.100.10',
      headers: { 'x-csrf-token': 'invalido.token' },
      payload: baseFields,
    });
    assert.equal(badCsrfRes.statusCode, 403);

    // 2. Envio SEM e-mail + foto PNG real -> 200 (emailNotifiedAt deve permanecer null em modo log)
    const csrf1 = await getAnonymousCsrf('198.51.100.11');
    const mpValid = buildMultipartBody(
      { ...baseFields, csrf_token: csrf1.token },
      [{ fieldName: 'photos', filename: 'grade.png', contentType: 'image/png', data: VALID_1X1_PNG }]
    );
    const noEmailRes = await app.inject({
      method: 'POST',
      url: '/api/quotes',
      remoteAddress: '198.51.100.11',
      headers: {
        cookie: csrf1.cookieHeader,
        'x-csrf-token': csrf1.token,
        'content-type': mpValid.contentType,
      },
      payload: mpValid.body,
    });
    assert.equal(noEmailRes.statusCode, 200);
    const noEmailPayload = noEmailRes.json<{ success: boolean; trackingCode?: string }>();
    assert.equal(noEmailPayload.success, true);
    assert.ok(noEmailPayload.trackingCode);
    const noEmailCode = noEmailPayload.trackingCode;

    const [savedQuote] = await db
      .select()
      .from(quoteRequests)
      .where(eq(quoteRequests.trackingCode, noEmailCode))
      .limit(1);
    assert.ok(savedQuote);
    assert.equal(savedQuote.customerEmail, '');
    assert.equal(savedQuote.emailNotifiedAt, null);

    const savedAtts = await db
      .select()
      .from(quoteAttachments)
      .where(eq(quoteAttachments.quoteRequestId, savedQuote.id));
    assert.equal(savedAtts.length, 1);

    // 3. Rate limit (minIntervalMs = 8000ms no mesmo IP) -> 429
    const rlRes = await app.inject({
      method: 'POST',
      url: '/api/quotes',
      remoteAddress: '198.51.100.11',
      headers: {
        cookie: csrf1.cookieHeader,
        'x-csrf-token': csrf1.token,
      },
      payload: { ...baseFields, csrf_token: csrf1.token },
    });
    assert.equal(rlRes.statusCode, 429);

    // 4. Envio COM e-mail valido -> 200
    const csrf2 = await getAnonymousCsrf('198.51.100.12');
    const withEmailRes = await app.inject({
      method: 'POST',
      url: '/api/quotes',
      remoteAddress: '198.51.100.12',
      headers: {
        cookie: csrf2.cookieHeader,
        'x-csrf-token': csrf2.token,
      },
      payload: {
        ...baseFields,
        customerName: 'Marina Santos',
        customerEmail: 'marina@exemplo.com.br',
        customerPhone: '(71) 98888-4321',
        csrf_token: csrf2.token,
      },
    });
    assert.equal(withEmailRes.statusCode, 200);
    const withEmailCode = withEmailRes.json<{ trackingCode: string }>().trackingCode;
    assert.ok(withEmailCode);

    // 5. Honeypot preenchido -> 200 silencioso sem inserir no banco
    const csrf3 = await getAnonymousCsrf('198.51.100.13');
    const hpRes = await app.inject({
      method: 'POST',
      url: '/api/quotes',
      remoteAddress: '198.51.100.13',
      headers: {
        cookie: csrf3.cookieHeader,
        'x-csrf-token': csrf3.token,
      },
      payload: {
        ...baseFields,
        customerName: 'Bot Spam',
        websiteHp: 'https://spam.example',
        csrf_token: csrf3.token,
      },
    });
    assert.equal(hpRes.statusCode, 200);
    assert.equal(hpRes.json<{ trackingCode?: string }>().trackingCode, undefined);

    // 6. Upload invalido (SVG disfarcado de .jpg) -> 422
    const csrf4 = await getAnonymousCsrf('198.51.100.14');
    const mpInvalid = buildMultipartBody(
      { ...baseFields, csrf_token: csrf4.token },
      [
        {
          fieldName: 'photos',
          filename: 'malicioso.jpg',
          contentType: 'image/jpeg',
          data: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
        },
      ]
    );
    const badFileRes = await app.inject({
      method: 'POST',
      url: '/api/quotes',
      remoteAddress: '198.51.100.14',
      headers: {
        cookie: csrf4.cookieHeader,
        'x-csrf-token': csrf4.token,
        'content-type': mpInvalid.contentType,
      },
      payload: mpInvalid.body,
    });
    assert.equal(badFileRes.statusCode, 422);

    // 7. Rastreamento LGPD: pedido sem e-mail funciona pelos 4 ultimos digitos e rejeita e-mail
    const trackPhoneOk = await app.inject({
      method: 'POST',
      url: '/api/orders/track',
      remoteAddress: '198.51.100.15',
      payload: { trackingCode: noEmailCode, verifier: '2674' },
    });
    assert.equal(trackPhoneOk.statusCode, 200);
    assert.equal(trackPhoneOk.json<{ order: { trackingCode: string } }>().order.trackingCode, noEmailCode);

    const trackEmailRejected = await app.inject({
      method: 'POST',
      url: '/api/orders/track',
      remoteAddress: '198.51.100.15',
      payload: { trackingCode: noEmailCode, verifier: 'qualquer@teste.com' },
    });
    assert.equal(trackEmailRejected.statusCode, 404);

    // Pedido COM e-mail funciona tanto por e-mail quanto pelos 4 ultimos digitos
    const trackWithEmailOk = await app.inject({
      method: 'POST',
      url: '/api/orders/track',
      remoteAddress: '198.51.100.15',
      payload: { trackingCode: withEmailCode, verifier: 'marina@exemplo.com.br' },
    });
    assert.equal(trackWithEmailOk.statusCode, 200);

    const trackWrongVerifier = await app.inject({
      method: 'POST',
      url: '/api/orders/track',
      remoteAddress: '198.51.100.15',
      payload: { trackingCode: withEmailCode, verifier: '9999' },
    });
    assert.equal(trackWrongVerifier.statusCode, 404);
  });

  it('enforces admin auth/CSRF, REST status codes (404/409/422), pagination, transactions and orphan media cleanup', async () => {
    // 1. Nao autenticado -> 401
    const unauthRes = await app.inject({ method: 'GET', url: '/api/admin/overview' });
    assert.equal(unauthRes.statusCode, 401);

    // 2. Login admin
    const admin = await loginAsAdmin();

    // 3. Mutacao sem CSRF -> 403
    const noCsrfRes = await app.inject({
      method: 'POST',
      url: '/api/admin/categories',
      headers: { cookie: admin.cookieHeader },
      payload: { name: 'Sem CSRF', slug: 'sem-csrf', isActive: true, sortOrder: 10 },
    });
    assert.equal(noCsrfRes.statusCode, 403);

    // 4. CRUD + 409 slug duplicado + 422 mensagem Zod + 404 ID inexistente
    const createSrv = await app.inject({
      method: 'POST',
      url: '/api/admin/services',
      headers: { cookie: admin.cookieHeader, 'x-csrf-token': admin.csrfToken },
      payload: {
        title: 'Niquelagem Técnica',
        slug: 'niquelagem-tecnica',
        description: 'Camada intermediária de níquel brilhante para alta durabilidade.',
        iconName: 'sparkles',
        isFeatured: false,
        isActive: true,
        sortOrder: 99,
      },
    });
    assert.equal(createSrv.statusCode, 201);
    const createdSrvId = createSrv.json<{ item: { id: number } }>().item.id;

    const dupSrv = await app.inject({
      method: 'POST',
      url: '/api/admin/services',
      headers: { cookie: admin.cookieHeader, 'x-csrf-token': admin.csrfToken },
      payload: {
        title: 'Niquelagem Duplicada',
        slug: 'niquelagem-tecnica',
        description: 'Teste de duplicidade de slug no cadastro de serviço.',
        iconName: 'sparkles',
        isFeatured: false,
        isActive: true,
        sortOrder: 100,
      },
    });
    assert.equal(dupSrv.statusCode, 409);

    const invalidPut = await app.inject({
      method: 'PUT',
      url: `/api/admin/services/${createdSrvId}`,
      headers: { cookie: admin.cookieHeader, 'x-csrf-token': admin.csrfToken },
      payload: {
        title: 'Niquelagem Técnica',
        slug: 'SLUG INVALIDO COM ESPACOS',
        description: 'Descrição válida para testar erro específico de slug.',
        iconName: 'sparkles',
        isFeatured: false,
        isActive: true,
        sortOrder: 99,
      },
    });
    assert.equal(invalidPut.statusCode, 422);
    assert.match(invalidPut.json<{ message: string }>().message, /Slug inválido/);

    const putDupSlug = await app.inject({
      method: 'PUT',
      url: `/api/admin/services/${createdSrvId}`,
      headers: { cookie: admin.cookieHeader, 'x-csrf-token': admin.csrfToken },
      payload: {
        title: 'Niquelagem Técnica',
        slug: 'cromagem-dura',
        description: 'Tentando colidir com slug já existente no seed.',
        iconName: 'sparkles',
        isFeatured: false,
        isActive: true,
        sortOrder: 99,
      },
    });
    assert.equal(putDupSlug.statusCode, 409);

    const putNotFound = await app.inject({
      method: 'PUT',
      url: '/api/admin/services/999999',
      headers: { cookie: admin.cookieHeader, 'x-csrf-token': admin.csrfToken },
      payload: {
        title: 'Inexistente',
        slug: 'inexistente-teste',
        description: 'Descrição válida para testar retorno 404 em PUT.',
        iconName: 'cog',
        isFeatured: false,
        isActive: true,
        sortOrder: 101,
      },
    });
    assert.equal(putNotFound.statusCode, 404);

    const delOk = await app.inject({
      method: 'DELETE',
      url: `/api/admin/services/${createdSrvId}`,
      headers: { cookie: admin.cookieHeader, 'x-csrf-token': admin.csrfToken },
    });
    assert.equal(delOk.statusCode, 200);

    const delNotFound = await app.inject({
      method: 'DELETE',
      url: `/api/admin/services/${createdSrvId}`,
      headers: { cookie: admin.cookieHeader, 'x-csrf-token': admin.csrfToken },
    });
    assert.equal(delNotFound.statusCode, 404);

    // 5. Paginacao do overview + conversao transacional de orcamento e etapa de pedido
    const ovPage1 = await app.inject({
      method: 'GET',
      url: '/api/admin/overview?limit=1&quotesPage=1&ordersPage=1',
      headers: { cookie: admin.cookieHeader },
    });
    assert.equal(ovPage1.statusCode, 200);
    const ovData = ovPage1.json<{
      quotes: Array<{ id: number }>;
      orders: Array<{ id: number }>;
      categories: Array<{ id: number }>;
      pagination: {
        quotes: { page: number; total: number; totalPages: number };
        orders: { page: number; total: number; totalPages: number };
      };
    }>();
    assert.equal(ovData.quotes.length, 1);
    assert.equal(ovData.orders.length, 1);
    assert.ok(ovData.pagination.quotes.total >= 2);
    assert.ok(ovData.pagination.quotes.totalPages >= 2);

    const quoteId = ovData.quotes[0]!.id;
    const convertRes = await app.inject({
      method: 'PATCH',
      url: `/api/admin/quotes/${quoteId}/status`,
      headers: { cookie: admin.cookieHeader, 'x-csrf-token': admin.csrfToken },
      payload: { status: 'converted' },
    });
    assert.equal(convertRes.statusCode, 200);

    const [linkedOrder] = await db
      .select()
      .from(orders)
      .where(eq(orders.quoteRequestId, quoteId))
      .limit(1);
    assert.ok(linkedOrder);
    assert.equal(linkedOrder.currentStage, 2);

    const stageRes = await app.inject({
      method: 'PATCH',
      url: `/api/admin/orders/${linkedOrder.id}/stage`,
      headers: { cookie: admin.cookieHeader, 'x-csrf-token': admin.csrfToken },
      payload: { stage: 4, publicNote: 'Em banho de cromo', internalNote: 'Cuba 2' },
    });
    assert.equal(stageRes.statusCode, 200);

    const histRows = await db
      .select()
      .from(orderStageHistory)
      .where(eq(orderStageHistory.orderId, linkedOrder.id));
    assert.ok(histRows.some((h) => h.stage === 2));
    assert.ok(histRows.some((h) => h.stage === 4 && h.publicNote === 'Em banho de cromo'));

    // 6. Upload publico + limpeza de media_blobs orfaos (preservando enquanto ainda referenciado)
    const uploadMp = buildMultipartBody({}, [
      { fieldName: 'file', filename: 'peca.png', contentType: 'image/png', data: VALID_1X1_PNG },
    ]);
    const uploadRes = await app.inject({
      method: 'POST',
      url: '/api/admin/upload',
      headers: {
        cookie: admin.cookieHeader,
        'x-csrf-token': admin.csrfToken,
        'content-type': uploadMp.contentType,
      },
      payload: uploadMp.body,
    });
    assert.equal(uploadRes.statusCode, 200);
    const mediaUrl = uploadRes.json<{ url: string }>().url;
    assert.match(mediaUrl, /^\/media\/[0-9a-f-]{36}\.png$/);
    const storedFilename = mediaUrl.slice('/media/'.length);

    const catId = ovData.categories[0]!.id;
    const g1 = await app.inject({
      method: 'POST',
      url: '/api/admin/gallery',
      headers: { cookie: admin.cookieHeader, 'x-csrf-token': admin.csrfToken },
      payload: {
        categoryId: catId,
        serviceId: null,
        title: 'Projeto Mídia 1',
        description: 'Projeto de teste para validar limpeza segura de mídia órfã.',
        imagePath: mediaUrl,
        altText: 'Projeto Mídia 1',
        isActive: true,
        sortOrder: 50,
      },
    });
    const g2 = await app.inject({
      method: 'POST',
      url: '/api/admin/gallery',
      headers: { cookie: admin.cookieHeader, 'x-csrf-token': admin.csrfToken },
      payload: {
        categoryId: catId,
        serviceId: null,
        title: 'Projeto Mídia 2',
        description: 'Segundo projeto compartilhando a mesma URL de mídia.',
        imagePath: mediaUrl,
        altText: 'Projeto Mídia 2',
        isActive: true,
        sortOrder: 51,
      },
    });
    assert.equal(g1.statusCode, 201);
    assert.equal(g2.statusCode, 201);
    const g1Id = g1.json<{ item: { id: number } }>().item.id;
    const g2Id = g2.json<{ item: { id: number } }>().item.id;

    // Exclui primeiro item -> blob ainda referenciado pelo segundo deve permanecer
    await app.inject({
      method: 'DELETE',
      url: `/api/admin/gallery/${g1Id}`,
      headers: { cookie: admin.cookieHeader, 'x-csrf-token': admin.csrfToken },
    });
    const mediaStillAlive = await app.inject({ method: 'GET', url: mediaUrl });
    assert.equal(mediaStillAlive.statusCode, 200);

    // Exclui segundo item -> sem referencias, blob deve ser removido do banco e do cache
    await app.inject({
      method: 'DELETE',
      url: `/api/admin/gallery/${g2Id}`,
      headers: { cookie: admin.cookieHeader, 'x-csrf-token': admin.csrfToken },
    });
    const mediaGone = await app.inject({ method: 'GET', url: mediaUrl });
    assert.equal(mediaGone.statusCode, 404);

    const [blobRow] = await db
      .select()
      .from(mediaBlobs)
      .where(eq(mediaBlobs.storedFilename, storedFilename))
      .limit(1);
    assert.equal(blobRow, undefined);

    // 7. Limpeza de media_blobs orfaos tambem ao excluir item de Antes e Depois
    const uploadBaMp = buildMultipartBody({}, [
      { fieldName: 'file', filename: 'ba.png', contentType: 'image/png', data: VALID_1X1_PNG },
    ]);
    const uploadBaRes = await app.inject({
      method: 'POST',
      url: '/api/admin/upload',
      headers: {
        cookie: admin.cookieHeader,
        'x-csrf-token': admin.csrfToken,
        'content-type': uploadBaMp.contentType,
      },
      payload: uploadBaMp.body,
    });
    assert.equal(uploadBaRes.statusCode, 200);
    const baMediaUrl = uploadBaRes.json<{ url: string }>().url;
    const baStoredFilename = baMediaUrl.slice('/media/'.length);

    const baCreate = await app.inject({
      method: 'POST',
      url: '/api/admin/before-after',
      headers: { cookie: admin.cookieHeader, 'x-csrf-token': admin.csrfToken },
      payload: {
        title: 'Antes e Depois Mídia',
        categoryLabel: 'Teste',
        description: 'Teste de limpeza automática de mídia ao excluir comparativo.',
        beforeImagePath: baMediaUrl,
        afterImagePath: null,
        isActive: true,
        sortOrder: 50,
      },
    });
    assert.equal(baCreate.statusCode, 201);
    const baId = baCreate.json<{ item: { id: number } }>().item.id;

    const baDel = await app.inject({
      method: 'DELETE',
      url: `/api/admin/before-after/${baId}`,
      headers: { cookie: admin.cookieHeader, 'x-csrf-token': admin.csrfToken },
    });
    assert.equal(baDel.statusCode, 200);

    const [baBlobRow] = await db
      .select()
      .from(mediaBlobs)
      .where(eq(mediaBlobs.storedFilename, baStoredFilename))
      .limit(1);
    assert.equal(baBlobRow, undefined);
  });
});
