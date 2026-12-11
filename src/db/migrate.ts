import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initDatabasePragmas, libsqlClient } from './index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function runMigrations(): Promise<void> {
  await initDatabasePragmas();

  await libsqlClient.execute(`
    CREATE TABLE IF NOT EXISTS _cf_migrations (
      name TEXT PRIMARY KEY NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const migrationsDir = path.resolve(process.cwd(), 'src/db/migrations');
  const entries = await fs.readdir(migrationsDir);
  const sqlFiles = entries.filter((f) => f.endsWith('.sql')).sort();

  for (const fileName of sqlFiles) {
    const existing = await libsqlClient.execute({
      sql: 'SELECT name FROM _cf_migrations WHERE name = ? LIMIT 1',
      args: [fileName],
    });
    if (existing.rows.length > 0) continue;

    const sqlContent = await fs.readFile(path.join(migrationsDir, fileName), 'utf8');
    const statements = sqlContent
      .split(';')
      .map((s) =>
        s
          .split('\n')
          .filter((line) => !line.trim().startsWith('--'))
          .join('\n')
          .trim()
      )
      .filter((s) => s.length > 0);

    const tx = await libsqlClient.transaction('write');
    try {
      for (const stmt of statements) {
        await tx.execute(stmt);
      }

      await tx.execute({
        sql: 'INSERT INTO _cf_migrations (name, applied_at) VALUES (?, ?)',
        args: [fileName, new Date().toISOString()],
      });

      await tx.commit();
      console.info(`[CROMOFORTE DB] Migration aplicada: ${fileName}`);
    } catch (err) {
      await tx.rollback();
      throw err;
    } finally {
      tx.close();
    }
  }
}

const isMain =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMain) {
  runMigrations()
    .then(() => {
      console.info('[CROMOFORTE DB] Todas as migrations estao atualizadas.');
      process.exit(0);
    })
    .catch((err: unknown) => {
      console.error('[CROMOFORTE DB] Erro ao aplicar migrations:', err);
      process.exit(1);
    });
}
