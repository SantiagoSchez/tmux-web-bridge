// Builds the panel and the dialog's page before the tests, as `pnpm build` does, so they never run
// on an old web/dist.

import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

export default async function (): Promise<void> {
  const root = fileURLToPath(new URL('..', import.meta.url));
  await build({ root, logLevel: 'warn' });
  await build({ root, configFile: join(root, 'vite.dialog.config.ts'), logLevel: 'warn' });
}
