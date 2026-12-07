import type { IncomingMessage, ServerResponse } from 'node:http';
import { getOrIssueCsrfToken } from '../src/security.js';

export default function handler(req: IncomingMessage, res: ServerResponse): void {
  const method = (req.method || 'GET').toUpperCase();
  if (method !== 'GET') {
    const body = JSON.stringify({ success: false, message: 'Método não permitido.' });
    res.writeHead(405, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': Buffer.byteLength(body, 'utf8'),
    });
    res.end(body);
    return;
  }

  const csrfToken = getOrIssueCsrfToken(req, res);
  const body = JSON.stringify({ csrf_token: csrfToken });
  res.writeHead(200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Length': Buffer.byteLength(body, 'utf8'),
  });
  res.end(body);
}
