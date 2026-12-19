import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { AgentTokenStore } from './agent-tokens.js';

function withDir(fn: (dir: string) => void): void {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'twb-agent-tokens-')));
  try {
    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("each machine's token names that machine, survives a restart and only its hash is kept", () => {
  withDir((dir) => {
    const store = new AgentTokenStore(dir);
    const devBox = AgentTokenStore.make();
    const mac = AgentTokenStore.make();
    assert.match(devBox, /^twba_[A-Za-z0-9_-]{43}$/);
    assert.notEqual(devBox, mac);
    // A token made but not set opens nothing: the hub sets it once the machine holds it.
    assert.equal(store.hostOf(`Bearer ${devBox}`), null);
    store.set('dev-box', devBox);
    store.set('mac', mac);
    assert.equal(store.hostOf(`Bearer ${devBox}`), 'dev-box');
    assert.equal(store.hostOf(`bearer ${mac}`), 'mac');
    assert.equal(store.has('mac'), true);
    assert.equal(store.has('other'), false);
    for (const bad of [undefined, '', devBox, `Bearer ${devBox}x`, 'Bearer ', `Basic ${devBox}`, `Basic Bearer ${devBox}`, `Bearer ${devBox} extra`]) assert.equal(store.hostOf(bad), null, String(bad));

    const file = readFileSync(join(dir, 'agent-tokens.json'), 'utf8');
    assert.ok(!file.includes(devBox) && !file.includes(mac));
    assert.equal(statSync(join(dir, 'agent-tokens.json')).mode & 0o777, 0o600);
    assert.equal(new AgentTokenStore(dir).hostOf(`Bearer ${mac}`), 'mac');
  });
});

test("a new token replaces the machine's old one, and revoking it closes the machine", () => {
  withDir((dir) => {
    const store = new AgentTokenStore(dir);
    const first = AgentTokenStore.make();
    store.set('dev-box', first);
    const second = AgentTokenStore.make();
    store.set('dev-box', second);
    assert.equal(store.hostOf(`Bearer ${first}`), null);
    assert.equal(store.hostOf(`Bearer ${second}`), 'dev-box');

    store.revoke('dev-box');
    assert.equal(store.hostOf(`Bearer ${second}`), null);
    assert.equal(store.has('dev-box'), false);
    assert.equal(new AgentTokenStore(dir).hostOf(`Bearer ${second}`), null);
  });
});

test('an unreadable file starts with no token', () => {
  withDir((dir) => {
    writeFileSync(join(dir, 'agent-tokens.json'), '{ roto');
    const store = new AgentTokenStore(dir);
    assert.equal(store.has('dev-box'), false);
    // A hash that is not one is dropped too.
    writeFileSync(join(dir, 'agent-tokens.json'), JSON.stringify({ hosts: { 'dev-box': { hash: 'abc' } } }));
    assert.equal(new AgentTokenStore(dir).has('dev-box'), false);
  });
});
