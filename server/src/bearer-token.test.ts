import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, realpathSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { BearerTokenStore } from './bearer-token.js';

function tempDir(): string {
  return realpathSync(mkdtempSync(join(tmpdir(), 'twb-token-')));
}

const ext = (dir: string) => new BearerTokenStore(dir, { file: 'ext-token.json', prefix: 'twbx_', tag: 'ext' });
const status = (dir: string) => new BearerTokenStore(dir, { file: 'status-token.json', prefix: 'twbs_', tag: 'estado' });

test('the token works until revoked, survives a restart and only its hash is kept', () => {
  const dir = tempDir();
  try {
    const store = ext(dir);
    assert.equal(store.info.active, false);
    assert.equal(store.check('Bearer nada'), false);

    const token = store.generate();
    assert.match(token, /^twbx_[A-Za-z0-9_-]{43}$/);
    assert.equal(store.check(`Bearer ${token}`), true);
    assert.equal(store.check(`bearer ${token}`), true);
    assert.equal(store.check(token), false);
    assert.equal(store.check(`Bearer ${token}x`), false);
    assert.equal(store.check(undefined), false);
    assert.ok(!readFileSync(join(dir, 'ext-token.json'), 'utf8').includes(token));
    assert.equal(statSync(join(dir, 'ext-token.json')).mode & 0o777, 0o600);

    const again = ext(dir);
    assert.equal(again.check(`Bearer ${token}`), true);
    assert.ok(again.info.createdAt! > 0);

    const other = again.generate();
    assert.equal(again.check(`Bearer ${token}`), false);
    assert.equal(again.check(`Bearer ${other}`), true);

    again.revoke();
    assert.equal(again.check(`Bearer ${other}`), false);
    assert.equal(ext(dir).info.active, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('two stores in one folder keep their tokens apart', () => {
  const dir = tempDir();
  try {
    const extTokens = ext(dir);
    const statusTokens = status(dir);
    const extToken = extTokens.generate();
    const statusToken = statusTokens.generate();
    assert.match(statusToken, /^twbs_[A-Za-z0-9_-]{43}$/);

    assert.equal(statusTokens.check(`Bearer ${statusToken}`), true);
    assert.equal(statusTokens.check(`Bearer ${extToken}`), false);
    assert.equal(extTokens.check(`Bearer ${statusToken}`), false);

    for (const file of ['ext-token.json', 'status-token.json']) {
      const text = readFileSync(join(dir, file), 'utf8');
      assert.ok(!text.includes(extToken) && !text.includes(statusToken), file);
      assert.equal(statSync(join(dir, file)).mode & 0o777, 0o600, file);
    }

    statusTokens.revoke();
    assert.equal(status(dir).check(`Bearer ${statusToken}`), false);
    assert.equal(ext(dir).check(`Bearer ${extToken}`), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
