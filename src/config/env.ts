import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile(envPath);
  } catch {
    // Variaveis ja injetadas pelo ambiente de execucao
  }
}

const PLACEHOLDER_SECRET = 'SUBSTITUIR_POR_CHAVE_ALEATORIA_SEGURA_MIN_32_CHARS';

const rawEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().trim().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  SITE_URL: z.string().trim().url().default('http://localhost:3000'),
  SESSION_SECRET: z
    .string()
    .trim()
    .min(32)
    .default('dev-only-cromoforte-local-secret-change-in-prod-2026'),
  ADMIN_SEED_NAME: z.string().trim().default('Administrador Cromoforte'),
  ADMIN_SEED_EMAIL: z.string().trim().default(''),
  ADMIN_SEED_PASSWORD: z.string().default(''),
  DATABASE_URL: z.string().trim().min(1).default('file:./storage/db/cromoforte.db'),
  DATABASE_AUTH_TOKEN: z.string().trim().default(''),
  PUBLIC_LOGO_IMAGE_PATH: z.string().trim().default(''),
  COMPANY_WHATSAPP_E164: z.string().trim().default('5571991022674'),
  COMPANY_PHONE_DISPLAY: z.string().trim().default('(71) 9 9102-2674'),
  COMPANY_CITY_REGION: z.string().trim().default('Salvador - BA'),
  COMPANY_EMAIL: z.string().trim().default(''),
  COMPANY_ADDRESS: z.string().trim().default(''),
  COMPANY_BUSINESS_HOURS: z.string().trim().default(''),
  MAIL_DRIVER: z.enum(['log', 'smtp']).default('log'),
  SMTP_HOST: z.string().trim().default('127.0.0.1'),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(1025),
  SMTP_SECURE: z
    .string()
    .trim()
    .default('false')
    .transform((v) => v === 'true' || v === '1'),
  SMTP_USER: z.string().trim().default(''),
  SMTP_PASS: z.string().default(''),
  MAIL_FROM_NAME: z.string().trim().default('Cromoforte Orçamentos'),
  MAIL_FROM_ADDRESS: z.string().trim().default(''),
  MAIL_TO_ADDRESS: z.string().trim().default(''),
});

const parsed = rawEnvSchema.safeParse(process.env);

if (!parsed.success) {
  const formatted = parsed.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`[Cromoforte ENV] Falha na validação de variáveis de ambiente: ${formatted}`);
}

const isVercel = Boolean(process.env.VERCEL);

if (
  (parsed.data.NODE_ENV === 'production' || isVercel) &&
  (parsed.data.SESSION_SECRET === PLACEHOLDER_SECRET ||
    parsed.data.SESSION_SECRET.startsWith('dev-only-'))
) {
  throw new Error(
    '[Cromoforte ENV] SESSION_SECRET inseguro em produção. Configure uma chave aleatória real com pelo menos 32 caracteres.'
  );
}

if (parsed.data.NODE_ENV !== 'production' && parsed.data.SITE_URL.startsWith('https://')) {
  console.warn(
    '[Cromoforte ENV] Aviso: SITE_URL usa HTTPS mas NODE_ENV não é production (cookies sem flag Secure).'
  );
}

const resolvedDatabaseUrl =
  isVercel && parsed.data.DATABASE_URL === 'file:./storage/db/cromoforte.db'
    ? 'file:/tmp/cromoforte.db'
    : parsed.data.DATABASE_URL;

const isEphemeralDb = isVercel && resolvedDatabaseUrl.startsWith('file:/tmp/');

export const ENV = Object.freeze({
  ...parsed.data,
  COMPANY_WHATSAPP_E164: parsed.data.COMPANY_WHATSAPP_E164 || '5571991022674',
  COMPANY_PHONE_DISPLAY: parsed.data.COMPANY_PHONE_DISPLAY || '(71) 9 9102-2674',
  COMPANY_CITY_REGION: parsed.data.COMPANY_CITY_REGION || 'Salvador - BA',
  DATABASE_URL: resolvedDatabaseUrl,
  IS_VERCEL: isVercel,
  IS_EPHEMERAL_DB: isEphemeralDb,
});
export type ValidatedEnv = typeof ENV;
