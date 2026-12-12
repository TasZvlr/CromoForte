import fs from 'node:fs';
import path from 'node:path';
import { ENV } from '../../config/env.js';
import { escapeHtml } from './logo.js';

interface ViteManifestEntry {
  file: string;
  css?: string[];
  imports?: string[];
}

type ViteManifest = Record<string, ViteManifestEntry>;

let cachedManifest: ViteManifest | null = null;

function loadManifest(): ViteManifest | null {
  if (ENV.NODE_ENV === 'production' && cachedManifest) {
    return cachedManifest;
  }

  const manifestPath = path.resolve(process.cwd(), 'public/build/.vite/manifest.json');
  if (!fs.existsSync(manifestPath)) {
    return null;
  }

  try {
    const raw = fs.readFileSync(manifestPath, 'utf8');
    const parsed = JSON.parse(raw) as ViteManifest;
    if (ENV.NODE_ENV === 'production') {
      cachedManifest = parsed;
    }
    return parsed;
  } catch {
    return null;
  }
}

function collectImportedChunks(
  manifest: ViteManifest,
  entry: ViteManifestEntry,
  visited = new Set<string>()
): string[] {
  const files: string[] = [];
  for (const importKey of entry.imports ?? []) {
    if (visited.has(importKey)) continue;
    visited.add(importKey);
    const imported = manifest[importKey];
    if (!imported) continue;
    files.push(imported.file);
    files.push(...collectImportedChunks(manifest, imported, visited));
  }
  return files;
}

export interface RenderedViteAssets {
  readonly stylesHtml: string;
  readonly preloadsHtml: string;
  readonly scriptsHtml: string;
}

export function renderViteAssetTags(
  entryKey: 'src/client/main.ts' | 'src/client/admin.ts'
): RenderedViteAssets {
  const manifest = loadManifest();
  const entry = manifest?.[entryKey];

  if (!entry || !manifest) {
    return {
      stylesHtml: '',
      preloadsHtml: '',
      scriptsHtml: '',
    };
  }

  const stylesHtml = (entry.css ?? [])
    .map((cssFile) => `<link rel="stylesheet" href="/build/${escapeHtml(cssFile)}">`)
    .join('\n  ');

  const preloadFiles = Array.from(new Set(collectImportedChunks(manifest, entry)));
  const preloadsHtml = preloadFiles
    .map((chunkFile) => `<link rel="modulepreload" href="/build/${escapeHtml(chunkFile)}">`)
    .join('\n  ');

  const scriptsHtml = `<script type="module" src="/build/${escapeHtml(entry.file)}"></script>`;

  return { stylesHtml, preloadsHtml, scriptsHtml };
}
