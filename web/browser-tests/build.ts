// Builds the panel before the tests, so they never run on an old web/dist.

import { fileURLToPath } from 'node:url';
import { build } from 'vite';

export default async function (): Promise<void> {
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'warn' });
}
