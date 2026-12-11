import path from 'node:path';
import fastifyCookie from '@fastify/cookie';
import fastifyHelmet from '@fastify/helmet';
import fastifyMultipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyInstance } from 'fastify';
import { ENV } from '../config/env.js';
import { SITE_CONFIG } from '../config/site.js';
import { initDatabasePragmas } from '../db/index.js';
import { runSeed } from '../db/seed.js';
import { MAX_QUOTE_FILES, MAX_UPLOAD_FILE_BYTES } from '../shared/constants.js';
import { registerAdminApiRoutes } from './routes/admin.api.js';
import { registerPageRoutes } from './routes/pages.routes.js';
import { registerPublicApiRoutes } from './routes/public.api.js';
import { ensurePwaIconsGenerated } from './services/pwaIcons.js';

export interface BuildAppOptions {
  readonly runStartupSeed?: boolean;
  readonly ensurePwaIcons?: boolean;
}

export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const isServerlessPersistentProd = ENV.IS_VERCEL && !ENV.IS_EPHEMERAL_DB;
  const shouldRunSeed =
    options.runStartupSeed ??
    (!isServerlessPersistentProd || process.env.RUN_STARTUP_SEED === 'true');
  const shouldEnsureIcons =
    options.ensurePwaIcons ?? (!ENV.IS_VERCEL && ENV.NODE_ENV !== 'production');

  if (shouldRunSeed) {
    await runSeed();
  } else {
    await initDatabasePragmas();
  }

  if (shouldEnsureIcons) {
    await ensurePwaIconsGenerated();
  }

  const app = Fastify({
    logger:
      ENV.NODE_ENV === 'test' ? false : ENV.NODE_ENV === 'development' ? { level: 'warn' } : true,
    trustProxy: ENV.NODE_ENV === 'production' || ENV.IS_VERCEL ? (_address, hop) => hop === 0 : false,
  });

  await app.register(fastifyHelmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
        connectSrc: ["'self'"],
        workerSrc: ["'self'"],
        manifestSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: ENV.NODE_ENV === 'production' ? [] : null,
      },
    },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    crossOriginEmbedderPolicy: false,
  });

  app.addHook('onSend', async (_req, reply, payload) => {
    reply.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    return payload;
  });

  await app.register(fastifyCookie);

  await app.register(fastifyMultipart, {
    limits: {
      fileSize: MAX_UPLOAD_FILE_BYTES,
      files: MAX_QUOTE_FILES,
    },
  });

  // SEO: robots.txt e sitemap.xml dinamicos
  app.get('/robots.txt', async (_req, reply) => {
    const robots = [
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /api/',
      `Sitemap: ${SITE_CONFIG.siteUrl.replace(/\/+$/, '')}/sitemap.xml`,
    ].join('\n');
    reply.header('Content-Type', 'text/plain; charset=utf-8');
    return reply.status(200).send(robots);
  });

  app.get('/sitemap.xml', async (_req, reply) => {
    const base = SITE_CONFIG.siteUrl.replace(/\/+$/, '');
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${base}/</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`;
    reply.header('Content-Type', 'application/xml; charset=utf-8');
    return reply.status(200).send(xml);
  });

  await registerPublicApiRoutes(app);
  await registerAdminApiRoutes(app);
  await registerPageRoutes(app);

  await app.register(fastifyStatic, {
    root: path.resolve(process.cwd(), 'public'),
    prefix: '/',
    index: false,
    setHeaders(reply, filePath) {
      const normalized = filePath.replaceAll('\\', '/');
      if (normalized.endsWith('/sw.js') || normalized.endsWith('/manifest.webmanifest')) {
        reply.header('Cache-Control', 'no-cache');
      } else if (normalized.includes('/public/build/')) {
        reply.header('Cache-Control', 'public, max-age=31536000, immutable');
      } else {
        reply.header('Cache-Control', 'public, max-age=3600');
      }
    },
  });

  app.setNotFoundHandler(async (req, reply) => {
    if (req.url.startsWith('/api/')) {
      return reply.status(404).send({ success: false, message: 'Rota de API não encontrada.' });
    }
    return reply
      .status(404)
      .header('Content-Type', 'text/html; charset=utf-8')
      .send(
        '<!DOCTYPE html><html lang="pt-BR"><body style="background:#08090c;color:#f8fafc;font-family:sans-serif;padding:3rem;text-align:center"><h1>404 — Página não encontrada</h1><p><a href="/" style="color:#22d3ee">Voltar para o site da Cromoforte</a></p></body></html>'
      );
  });

  return app;
}
