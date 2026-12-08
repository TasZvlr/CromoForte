import path from 'node:path';
import fastifyCookie from '@fastify/cookie';
import fastifyHelmet from '@fastify/helmet';
import fastifyMultipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyInstance } from 'fastify';
import { ENV } from '../config/env.js';
import { runSeed } from '../db/seed.js';
import { MAX_QUOTE_FILES, MAX_UPLOAD_FILE_BYTES } from '../shared/constants.js';
import { registerAdminApiRoutes } from './routes/admin.api.js';
import { registerPageRoutes } from './routes/pages.routes.js';
import { registerPublicApiRoutes } from './routes/public.api.js';
import { ensurePwaIconsGenerated } from './services/pwaIcons.js';

export async function buildApp(): Promise<FastifyInstance> {
  await runSeed();
  await ensurePwaIconsGenerated();

  const app = Fastify({
    logger: ENV.NODE_ENV === 'development' ? { level: 'warn' } : true,
    trustProxy: ENV.NODE_ENV === 'production',
  });

  await app.register(fastifyHelmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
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
    crossOriginEmbedderPolicy: false,
  });

  await app.register(fastifyCookie);

  await app.register(fastifyMultipart, {
    limits: {
      fileSize: MAX_UPLOAD_FILE_BYTES,
      files: MAX_QUOTE_FILES,
    },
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
      .send('<!DOCTYPE html><html lang="pt-BR"><body style="background:#0b1121;color:#f8fafc;font-family:sans-serif;padding:3rem;text-align:center"><h1>404 — Página não encontrada</h1><p><a href="/" style="color:#0ea5e9">Voltar para CROMOFORTE</a></p></body></html>');
  });

  return app;
}
