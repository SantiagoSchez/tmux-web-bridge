import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { UpdateChecker } from './updates.js';

/** A hub's image root (VERSION and, when deployed from a branch, BRANCH) and its dataDir. */
function withHub(files: Record<string, string>, fn: (app: string, data: string) => void): () => void {
  return () => {
    const dir = mkdtempSync(join(tmpdir(), 'twb-updates-'));
    try {
      const app = join(dir, 'app');
      const data = join(dir, 'data');
      mkdirSync(app);
      mkdirSync(data);
      for (const [name, body] of Object.entries(files)) writeFileSync(join(app, name), body);
      fn(app, data);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
}

test(
  'a hub deployed from a branch sends the branch with its version',
  withHub({ VERSION: '9.8.7\n', BRANCH: 'feature/42-dark-mode\n' }, (app, data) => {
    const info = new UpdateChecker(data, app).info;
    assert.equal(info.current, '9.8.7');
    assert.equal(info.branch, 'feature/42-dark-mode');
  }),
);

test(
  'a hub with no BRANCH sends no branch',
  withHub({ VERSION: '9.8.7\n' }, (app, data) => {
    assert.equal(new UpdateChecker(data, app).info.branch, null);
  }),
);

test(
  'an empty BRANCH counts as no branch',
  withHub({ VERSION: '9.8.7\n', BRANCH: '\n' }, (app, data) => {
    assert.equal(new UpdateChecker(data, app).info.branch, null);
  }),
);
