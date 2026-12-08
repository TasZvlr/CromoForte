import { ENV } from '../config/env.js';
import { buildApp } from './app.js';

async function start(): Promise<void> {
  const app = await buildApp();
  await app.listen({
    host: ENV.HOST,
    port: ENV.PORT,
  });
  console.info(`[CROMOFORTE] Servidor Full-Stack TypeScript ativo em http://${ENV.HOST}:${ENV.PORT}`);
}

start().catch((err: unknown) => {
  console.error('[CROMOFORTE] Falha fatal na inicializacao:', err);
  process.exit(1);
});
