import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleEnviarOrcamentoHttp } from '../src/api/enviarOrcamento.js';

export default async function handler(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse
): Promise<void> {
  await handleEnviarOrcamentoHttp(req, res);
}
