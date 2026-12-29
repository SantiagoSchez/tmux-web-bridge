import { readFileSync } from 'node:fs';
import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';

const hub = process.env.HUB_URL ?? 'http://127.0.0.1:7681';

export default defineConfig({
  plugins: [preact()],
  server: {
    host: true,
    fs: { allow: ['..'] },
    proxy: {
      '/api': hub,
      '/ws': { target: hub.replace(/^http/, 'ws'), ws: true },
    },
  },
  // What the dialog tells its client (web/src/launch-dialog/client.ts).
  define: { __TWB_VERSION__: JSON.stringify(readFileSync(new URL('../VERSION', import.meta.url), 'utf8').trim()) },
  // The panel. The dialog's page is built apart, into one file (vite.dialog.config.ts).
  build: { target: 'es2022', sourcemap: true },
});
