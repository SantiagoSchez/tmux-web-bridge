import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import type { AgentMessage, AgentRef } from '../../shared/types.js';
import { AgentMessageStore, AgentRuleStore } from './agent-store.js';

const DAY = 86_400_000;

function withDir(fn: (dir: string) => void): void {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'twb-agent-store-')));
  try {
    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const ref = (host: string, space: string, pane: string): AgentRef => ({ host, hostName: host, space, window: '@1', windowName: 'w', pane, serverPid: 1 });
const draft = (over: Partial<AgentMessage> = {}): Omit<AgentMessage, 'id'> => ({ at: 1000, from: ref('dev-box', 'shop', '%3'), to: ref('mac', 'api', '%2'), text: 'hola', status: 'pending', ...over });

test('messages get growing ids, are saved on every change and come back after a restart', () => {
  withDir((dir) => {
    let changes = 0;
    const store = new AgentMessageStore(dir, () => 1000);
    store.on('change', () => changes++);
    const a = store.add(draft());
    const b = store.add(draft({ text: 'otro' }));
    assert.equal(b.id, a.id + 1);
    store.update({ ...a, status: 'accepted', by: 'owner', decidedAt: 1001 });
    assert.equal(changes, 3);
    assert.equal(store.get(a.id)?.status, 'accepted');

    const again = new AgentMessageStore(dir, () => 1000);
    assert.deepEqual(again.list, store.list);
    // Ids keep growing after a restart, also once older messages are pruned.
    assert.equal(again.add(draft()).id, b.id + 1);
  });
});

test('ids never come back, even once every message was pruned', () => {
  withDir((dir) => {
    let now = 0;
    const store = new AgentMessageStore(dir, () => now);
    const first = store.add(draft({ at: 0, status: 'rejected', endedAt: 0 }));
    now = 8 * DAY;
    store.update({ ...first, text: 'poda' });
    assert.deepEqual(store.list, []);
    assert.equal(new AgentMessageStore(dir, () => now).add(draft({ at: now })).id, first.id + 1);
  });
});

test('an ended message leaves after 7 days, on load and on the next change', () => {
  withDir((dir) => {
    let now = 0;
    const store = new AgentMessageStore(dir, () => now);
    const old = store.add(draft({ at: 0, status: 'rejected', endedAt: 0 }));
    const waiting = store.add(draft({ at: 0 }));
    now = 7 * DAY;
    store.add(draft({ at: now }));
    assert.equal(store.get(old.id), undefined);
    assert.ok(store.get(waiting.id));
    assert.equal(new AgentMessageStore(dir, () => now).get(old.id), undefined);
  });
});

test('a message or a notice found being pasted after a restart counts as delivered, never pasted again', () => {
  withDir((dir) => {
    const store = new AgentMessageStore(dir, () => 5000);
    const pasting = store.add(draft({ status: 'delivering', by: 'owner', decidedAt: 1000 }));
    const notice = store.add(draft({ status: 'rejected', decidedAt: 1000, endedAt: 1000, notice: 'delivering' }));
    const again = new AgentMessageStore(dir, () => 9000);
    assert.equal(again.get(pasting.id)?.status, 'delivered');
    assert.equal(again.get(pasting.id)?.endedAt, 9000);
    assert.equal(again.get(notice.id)?.notice, 'delivered');
  });
});

test('a message to a window that is not open is kept, without a pane, until twb opens it', () => {
  withDir((dir) => {
    const store = new AgentMessageStore(dir, () => 5000);
    const to = { ...ref('mac', 'blog', '%2'), window: null, pane: null };
    const waiting = store.add(draft({ to, opens: 'new' }));
    const opening = store.add(draft({ to, opens: 'again', status: 'accepted', by: 'rule', decidedAt: 1000, openedAt: 4000 }));
    const again = new AgentMessageStore(dir, () => 6000);
    assert.deepEqual(again.get(waiting.id), waiting);
    assert.deepEqual(again.get(opening.id), opening);
  });
});

test('an unreadable messages file starts empty', () => {
  withDir((dir) => {
    writeFileSync(join(dir, 'agent-messages.json'), 'no');
    assert.deepEqual(new AgentMessageStore(dir).list, []);
  });
});

test('a rule is saved once per pair of spaces, in either order, and revoked by its id', () => {
  withDir((dir) => {
    let changes = 0;
    const rules = new AgentRuleStore(dir, () => 7);
    rules.on('change', () => changes++);
    const shop = { host: 'dev-box', space: 'shop' };
    const api = { host: 'mac', space: 'api' };
    const r = rules.add(shop, api);
    assert.deepEqual(r, { id: r.id, a: shop, b: api, createdAt: 7 });
    assert.equal(rules.add(api, shop).id, r.id);
    assert.equal(rules.list.length, 1);
    assert.equal(changes, 1);
    assert.deepEqual(new AgentRuleStore(dir).list, [r]);
    assert.ok(readFileSync(join(dir, 'agent-rules.json'), 'utf8').includes('shop'));

    assert.equal(rules.revoke('nope'), false);
    assert.equal(rules.revoke(r.id), true);
    assert.equal(changes, 2);
    assert.deepEqual(new AgentRuleStore(dir).list, []);
  });
});
