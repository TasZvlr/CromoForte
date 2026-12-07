import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderIndexPage } from './renderPage.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const ASSETS_SRC = path.join(ROOT_DIR, 'assets');
const ASSETS_DEST = path.join(PUBLIC_DIR, 'assets');

async function buildStatic(): Promise<void> {
  await fs.rm(PUBLIC_DIR, { recursive: true, force: true });
  await fs.mkdir(PUBLIC_DIR, { recursive: true });

  const html = renderIndexPage('');
  await fs.writeFile(path.join(PUBLIC_DIR, 'index.html'), html, 'utf8');
  await fs.cp(ASSETS_SRC, ASSETS_DEST, { recursive: true });

  console.info('Static output generated in public/ for Vercel deployment.');
}

buildStatic().catch((err) => {
  console.error('Failed to build static output:', err);
  process.exit(1);
});
