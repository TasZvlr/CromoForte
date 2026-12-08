import fs from 'node:fs';
import path from 'node:path';
import { ENV } from '../../config/env.js';
import { escapeHtml } from './logo.js';

interface ViteManifestEntry {
  file: string;
  css?: string[];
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

export function renderViteAssetTags(entryKey: 'src/client/main.ts' | 'src/client/admin.ts'): {
  stylesHtml: string;
  scriptsHtml: string;
} {
  const manifest = loadManifest();
  const entry = manifest?.[entryKey];

  if (!entry) {
    return {
      stylesHtml: '',
      scriptsHtml: '',
    };
  }

  const stylesHtml = (entry.css ?? [])
    .map((cssFile) => `<link rel="stylesheet" href="/build/${escapeHtml(cssFile)}">`)
    .join('\n  ');

  const scriptsHtml = `<script type="module" src="/build/${escapeHtml(entry.file)}"></script>`;

  return { stylesHtml, scriptsHtml };
}
