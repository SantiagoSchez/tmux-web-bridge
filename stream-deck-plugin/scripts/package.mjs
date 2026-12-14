// Validates and packs the built plugin (dist/dev.twb.status.sdPlugin, from build.mjs) into
// dist/twb-stream-deck-vX.Y.Z.streamDeckPlugin, the file attached to each GitHub release
// (.github/workflows/release.yml), with Elgato's CLI at the version the lockfile holds.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const version = readFileSync(`${root}../VERSION`, 'utf8').trim();
// The folder build.mjs writes (its PLUGIN): importing it would run the build again.
const built = `${root}dist/dev.twb.status.sdPlugin`;
if (!existsSync(`${built}/manifest.json`)) throw new Error('Falta dist/: ejecuta antes el build');
const packed = `${root}dist/dev.twb.status.streamDeckPlugin`;
const out = `${root}dist/twb-stream-deck-v${version}.streamDeckPlugin`;
rmSync(packed, { force: true });
rmSync(out, { force: true });
// No schema update check: the locked CLI validates the same way on every machine and in CI.
const streamdeck = (...args) => execFileSync('pnpm', ['exec', 'streamdeck', ...args, '--no-update-check'], { cwd: root, stdio: 'inherit' });
streamdeck('validate', built);
streamdeck('pack', built, '--output', `${root}dist`, '--force', '--no-file-list');
renameSync(packed, out);
console.log(`Listo: ${out}`);
