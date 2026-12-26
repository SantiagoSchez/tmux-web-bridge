// Builds the plugin into dist/dev.twb.status.sdPlugin/, the folder the Stream Deck app loads:
// the static files, and bin/plugin.js, one ES module for the app's Node 24 with the SDK inside.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
export const PLUGIN = 'dev.twb.status.sdPlugin';
const out = `${root}dist/${PLUGIN}`;

rmSync(`${root}dist`, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(`${root}static/${PLUGIN}`, out, { recursive: true });
// The package is handed out on its own: it carries the repository's license and notice.
for (const name of ['LICENSE', 'NOTICE']) cpSync(`${root}../${name}`, `${out}/${name}`);

// The plugin and the hub are released together: twb's VERSION, in the app's four parts.
const version = readFileSync(`${root}../VERSION`, 'utf8').trim();
const manifest = JSON.parse(readFileSync(`${root}static/${PLUGIN}/manifest.json`, 'utf8'));
writeFileSync(`${out}/manifest.json`, `${JSON.stringify({ ...manifest, Version: `${version}.0` }, null, 2)}\n`);

await build({
  root,
  configFile: false,
  logLevel: 'warn',
  // Everything bundled: the app runs bin/plugin.js with no node_modules beside it.
  ssr: { noExternal: true, target: 'node' },
  build: {
    ssr: `${root}src/plugin.ts`,
    outDir: `${out}/bin`,
    emptyOutDir: false,
    minify: false,
    target: 'node24',
    rollupOptions: { output: { format: 'es', entryFileNames: 'plugin.js' } },
  },
});
console.log(`Listo: ${out}`);
