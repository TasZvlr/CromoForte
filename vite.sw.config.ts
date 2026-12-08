import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig({
  publicDir: false,
  build: {
    outDir: path.resolve(__dirname, 'public'),
    emptyOutDir: false,
    sourcemap: false,
    rollupOptions: {
      input: {
        sw: path.resolve(__dirname, 'src/client/sw.ts'),
      },
      output: {
        format: 'iife',
        entryFileNames: 'sw.js',
      },
    },
  },
});
