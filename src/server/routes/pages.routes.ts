import type { FastifyInstance } from 'fastify';
import { loadPublicCompanyProfile } from '../../config/site.js';
import { getAuthenticatedAdmin, getSessionCsrfBinding } from '../middleware/auth.js';
import { getOrIssueCsrfCookie } from '../middleware/csrf.js';
import { renderAdminPage } from '../views/admin.view.js';
import { renderHomePage } from '../views/home.view.js';
import { loadPublicCatalog } from './public.api.js';

export async function registerPageRoutes(app: FastifyInstance): Promise<void> {
  app.get('/', async (req, reply) => {
    const csrfToken = getOrIssueCsrfCookie(req, reply);
    const catalog = await loadPublicCatalog();
    const html = renderHomePage({
      csrfToken,
      ...catalog,
    });

    reply.header('Content-Type', 'text/html; charset=utf-8');
    reply.header('Cache-Control', 'no-cache');
    return reply.status(200).send(html);
  });

  app.get('/admin', async (req, reply) => {
    const [admin, company] = await Promise.all([
      getAuthenticatedAdmin(req),
      loadPublicCompanyProfile(),
    ]);
    const csrfBinding = admin ? getSessionCsrfBinding(req) : 'anon';
    const csrfToken = getOrIssueCsrfCookie(req, reply, csrfBinding);
    const html = renderAdminPage(csrfToken, admin, company.logoUrl);

    reply.header('Content-Type', 'text/html; charset=utf-8');
    reply.header('Cache-Control', 'no-store, no-cache, must-revalidate');
    reply.header('Pragma', 'no-cache');
    reply.header('X-Frame-Options', 'DENY');
    return reply.status(200).send(html);
  });
}
