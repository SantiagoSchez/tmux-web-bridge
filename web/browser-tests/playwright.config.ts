// The tests of the pages the hub serves to other programs, in real browsers. They need no hub, no
// tmux and no agent: servers.ts serves the built files with the hub's own headers.

import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

/**
 * Whether this machine lacks the system libraries a browser needs, which only its own launch can
 * say. Any other failure is left to the tests, so it shows as one.
 */
function lacksLibraries(name: 'firefox' | 'webkit'): boolean {
  const script = `require('@playwright/test').${name}.launch().then((b) => b.close(), (e) => process.stdout.write(e.message))`;
  const run = spawnSync(process.execPath, ['-e', script], { cwd: fileURLToPath(new URL('.', import.meta.url)), encoding: 'utf8', timeout: 60_000 });
  if (!/Host system is missing/i.test(run.stdout)) return false;
  console.log(`${name}: sin probar, faltan bibliotecas del sistema (playwright install-deps ${name})`);
  return true;
}

// Asked once, by the main process: the workers load this file too and inherit the answer.
process.env.TWB_SKIPPED_BROWSERS ??= (['firefox', 'webkit'] as const).filter(lacksLibraries).join(',');
const skipped = process.env.TWB_SKIPPED_BROWSERS.split(',');

export default defineConfig({
  testDir: '.',
  outputDir: './results',
  globalSetup: './build.ts',
  fullyParallel: true,
  workers: 2,
  reporter: 'list',
  // Chromium is never skipped: it is the browser both clients of the dialog run in today.
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], channel: 'chromium' } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ].filter((project) => !skipped.includes(project.name)),
});
