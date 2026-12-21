// What the tests that fork the fake voice process (speech-fake.ts) share.

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const FAKE = new URL('./speech-fake.ts', import.meta.url);

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function until(done: () => boolean, what: string): Promise<void> {
  for (const end = Date.now() + 10_000; !done(); await sleep(10)) assert.ok(Date.now() < end, `still waiting for ${what}`);
}

export function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export function kill(pid: number): void {
  if (alive(pid)) process.kill(pid, 'SIGKILL');
}

/** The pid of every fake voice process that was loaded with its tokens file in `dir`. */
export function pids(dir: string): number[] {
  const log = join(dir, 'speech-fake.log');
  return existsSync(log) ? readFileSync(log, 'utf8').split('\n').filter(Boolean).map(Number) : [];
}
