import fs from 'node:fs';
import path from 'node:path';
import { createClient, type Client } from '@libsql/client';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import { ENV } from '../config/env.js';
import * as schema from './schema.js';

function ensureLocalDbDirectory(dbUrl: string): void {
  if (!dbUrl.startsWith('file:')) return;
  const rawFilePath = dbUrl.slice('file:'.length);
  if (rawFilePath === ':memory:') return;
  const resolved = path.resolve(process.cwd(), rawFilePath);
  const dir = path.dirname(resolved);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

ensureLocalDbDirectory(ENV.DATABASE_URL);

export const libsqlClient: Client = createClient({
  url: ENV.DATABASE_URL,
  authToken: ENV.DATABASE_AUTH_TOKEN || undefined,
});

export const db: LibSQLDatabase<typeof schema> = drizzle(libsqlClient, { schema });

let pragmasInitialized = false;

export async function initDatabasePragmas(): Promise<void> {
  if (pragmasInitialized) return;
  if (ENV.DATABASE_URL.startsWith('file:')) {
    await libsqlClient.execute('PRAGMA journal_mode = WAL;');
    await libsqlClient.execute('PRAGMA synchronous = NORMAL;');
  }
  await libsqlClient.execute('PRAGMA foreign_keys = ON;');
  pragmasInitialized = true;
}
