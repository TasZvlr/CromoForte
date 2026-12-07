import fs from 'node:fs/promises';
import http, { type ServerResponse } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleEnviarOrcamentoHttp } from './api/enviarOrcamento.js';
import { SERVER_HOST, SERVER_PORT } from './config.js';
import { renderIndexPage } from './renderPage.js';
import { getOrIssueCsrfToken } from './security.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const ASSETS_DIR = path.join(ROOT_DIR, 'assets');

const MIME_TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
};

function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Content-Length': Buffer.byteLength(body, 'utf8'),
  });
  res.end(body);
}

async function serveStaticAsset(pathname: string, res: ServerResponse): Promise<boolean> {
  if (!pathname.startsWith('/assets/')) return false;

  const relativePath = decodeURIComponent(pathname.slice('/assets/'.length));
  const resolved = path.resolve(ASSETS_DIR, relativePath);

  if (!resolved.startsWith(ASSETS_DIR + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Acesso negado.');
    return true;
  }

  try {
    const stat = await fs.stat(resolved);
    if (!stat.isFile()) return false;

    const ext = path.extname(resolved).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
    const data = await fs.readFile(resolved);

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': data.length,
      'Cache-Control': 'public, max-age=300',
    });
    res.end(data);
    return true;
  } catch {
    return false;
  }
}

export function createServer(): http.Server {
  return http.createServer(async (req, res) => {
    try {
      const method = (req.method || 'GET').toUpperCase();
      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      const pathname = url.pathname;

      // Rota principal (SSR)
      if (pathname === '/' || pathname === '/index.html') {
        if (method !== 'GET' && method !== 'HEAD') {
          res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Método não permitido.');
          return;
        }
        const csrfToken = getOrIssueCsrfToken(req, res);
        const html = renderIndexPage(csrfToken);
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Length': Buffer.byteLength(html, 'utf8'),
        });
        res.end(method === 'HEAD' ? undefined : html);
        return;
      }

      // Endpoint CSRF (paridade com Vercel)
      if (pathname === '/api/csrf') {
        if (method !== 'GET') {
          sendJson(res, 405, { success: false, message: 'Método não permitido.' });
          return;
        }
        const csrfToken = getOrIssueCsrfToken(req, res);
        res.setHeader('Cache-Control', 'no-store');
        sendJson(res, 200, { csrf_token: csrfToken });
        return;
      }

      // Endpoint de orcamento
      if (pathname === '/api/enviar-orcamento') {
        await handleEnviarOrcamentoHttp(req, res);
        return;
      }

      // Assets estaticos
      if (method === 'GET' || method === 'HEAD') {
        const served = await serveStaticAsset(pathname, res);
        if (served) return;
      }

      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Recurso não encontrado.');
    } catch (err) {
      console.error('CROMOFORTE server error:', err);
      sendJson(res, 500, {
        success: false,
        message: 'Erro interno do servidor.',
      });
    }
  });
}

const isMainModule =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMainModule) {
  const server = createServer();
  server.listen(SERVER_PORT, SERVER_HOST, () => {
    console.info(`CROMOFORTE rodando em http://${SERVER_HOST}:${SERVER_PORT}`);
  });
}
