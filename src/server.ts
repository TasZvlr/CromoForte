import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  handleEnviarOrcamento,
  type QuoteRequestBody,
  type SessionData,
} from './api/enviarOrcamento.js';
import { SERVER_HOST, SERVER_PORT } from './config.js';
import { renderIndexPage } from './renderPage.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const ASSETS_DIR = path.join(ROOT_DIR, 'assets');

const SESSION_COOKIE_NAME = 'cf_sid';
const sessions = new Map<string, SessionData>();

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

function parseCookies(headerValue: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!headerValue) return result;

  for (const part of headerValue.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      result[key] = decodeURIComponent(val);
    }
  }
  return result;
}

function getOrCreateSession(
  req: IncomingMessage,
  res: ServerResponse
): { sid: string; session: SessionData } {
  const cookies = parseCookies(req.headers.cookie);
  const existingSid = cookies[SESSION_COOKIE_NAME];

  if (existingSid) {
    const existing = sessions.get(existingSid);
    if (existing) {
      return { sid: existingSid, session: existing };
    }
  }

  const sid = randomBytes(24).toString('hex');
  const session: SessionData = {
    csrfToken: randomBytes(32).toString('hex'),
    lastQuoteSubmitAt: 0,
  };
  sessions.set(sid, session);
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(sid)}; Path=/; HttpOnly; SameSite=Lax`
  );
  return { sid, session };
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Content-Length': Buffer.byteLength(body, 'utf8'),
  });
  res.end(body);
}

async function readRequestBody(req: IncomingMessage, maxBytes = 64 * 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function parseMultipartFormData(rawBody: string, boundary: string): QuoteRequestBody {
  const result: Record<string, string> = {};
  const parts = rawBody.split(`--${boundary}`);

  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed || trimmed === '--') continue;

    const sepIdx = part.indexOf('\r\n\r\n');
    if (sepIdx === -1) continue;

    const headerSection = part.slice(0, sepIdx);
    const valueSection = part.slice(sepIdx + 4).replace(/\r\n$/, '');
    const nameMatch = headerSection.match(/name="([^"]+)"/);
    const fieldName = nameMatch?.[1];
    if (fieldName) {
      result[fieldName] = valueSection;
    }
  }

  return result as QuoteRequestBody;
}

function parseBodyByContentType(rawBody: string, contentType: string): QuoteRequestBody {
  const lowerType = contentType.toLowerCase();

  if (lowerType.includes('application/json')) {
    try {
      const parsed: unknown = JSON.parse(rawBody);
      return typeof parsed === 'object' && parsed !== null ? (parsed as QuoteRequestBody) : {};
    } catch {
      return {};
    }
  }

  if (lowerType.includes('multipart/form-data')) {
    const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;\s]+))/i);
    const boundary = boundaryMatch?.[1] ?? boundaryMatch?.[2] ?? '';
    return boundary ? parseMultipartFormData(rawBody, boundary) : {};
  }

  const params = new URLSearchParams(rawBody);
  const result: Record<string, string> = {};
  for (const [key, value] of params.entries()) {
    result[key] = value;
  }
  return result as QuoteRequestBody;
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
        const { session } = getOrCreateSession(req, res);
        const html = renderIndexPage(session.csrfToken);
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Length': Buffer.byteLength(html, 'utf8'),
        });
        res.end(method === 'HEAD' ? undefined : html);
        return;
      }

      // Endpoint de orcamento
      if (pathname === '/api/enviar-orcamento') {
        if (method !== 'POST') {
          sendJson(res, 405, {
            success: false,
            message: 'Método não permitido. Utilize POST.',
          });
          return;
        }

        const { session } = getOrCreateSession(req, res);
        const rawBody = await readRequestBody(req);
        const contentType = req.headers['content-type'] || '';
        const parsedBody = parseBodyByContentType(rawBody, contentType);
        const result = await handleEnviarOrcamento(parsedBody, session);
        sendJson(res, result.statusCode, result.payload);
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
      if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
        sendJson(res, 413, {
          success: false,
          message: 'Conteúdo da solicitação excede o limite permitido.',
        });
        return;
      }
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
