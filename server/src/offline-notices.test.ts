import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import type { HostInfo, HostStatus } from '../../shared/types.js';
import { ClosedNotices } from './offline-notices.js';

const machine = (id: string, status: HostStatus): HostInfo => ({ id, name: id, status, sessions: [] });

/** A data dir of its own, and the notices kept there; `open` again is the hub restarting. */
function hub(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), 'twb-notices-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return { file: join(dir, 'offline-notices.json'), open: () => new ClosedNotices(dir) };
}

test('a notice is closed only while its machine is in error', (t) => {
  const { open } = hub(t);
  const notices = open();
  assert.equal(notices.has('mac'), false);
  assert.equal(notices.close(machine('mac', 'ok')), false);
  assert.equal(notices.close(machine('mac', 'connecting')), false);
  assert.equal(notices.has('mac'), false);
  assert.equal(notices.close(machine('mac', 'error')), true);
  assert.equal(notices.has('mac'), true);
  assert.equal(notices.close(machine('mac', 'error')), false);
  assert.equal(open().has('mac'), true);
});

test('a closed notice stays closed while the machine is not reached, also across a hub restart', (t) => {
  const { open } = hub(t);
  open().close(machine('mac', 'error'));
  const notices = open();
  assert.equal(notices.see(machine('mac', 'connecting')), false);
  assert.equal(notices.see(machine('mac', 'error')), false);
  assert.equal(notices.has('mac'), true);
  assert.equal(open().has('mac'), true);
});

test('a machine that connects takes its closed notice out, so the next loss shows it again', (t) => {
  const { open } = hub(t);
  const notices = open();
  notices.close(machine('mac', 'error'));
  assert.equal(notices.see(machine('mac', 'ok')), true);
  assert.equal(notices.has('mac'), false);
  assert.equal(notices.see(machine('mac', 'ok')), false);
  assert.equal(notices.see(machine('mac', 'error')), false);
  assert.equal(notices.has('mac'), false);
  assert.equal(open().has('mac'), false);
});

test('a machine removed takes its closed notice with it', (t) => {
  const { open } = hub(t);
  const notices = open();
  notices.close(machine('mac', 'error'));
  notices.forget('mac');
  assert.equal(notices.has('mac'), false);
  assert.equal(open().has('mac'), false);
});

test("one machine's notice leaves the others' as they are", (t) => {
  const { open } = hub(t);
  const notices = open();
  notices.close(machine('mac', 'error'));
  notices.close(machine('dev-box', 'error'));
  assert.equal(notices.has('linux-box'), false);
  notices.see(machine('linux-box', 'ok'));
  notices.see(machine('mac', 'ok'));
  assert.equal(open().has('dev-box'), true);
  notices.forget('linux-box');
  assert.equal(open().has('dev-box'), true);
  assert.equal(open().has('mac'), false);
});

test('a file that cannot be read starts with no notice closed', (t) => {
  for (const saved of ['{ not json', 'null', '{"closed":"mac"}', '{"closed":[null,3]}']) {
    const { file, open } = hub(t);
    writeFileSync(file, saved);
    const notices = open();
    assert.equal(notices.has('mac'), false, saved);
    notices.close(machine('mac', 'error'));
    assert.equal(open().has('mac'), true, saved);
  }
});

test('a notice that cannot be written stays closed in memory, and the next change writes it all', (t) => {
  const { file, open } = hub(t);
  const notices = open();
  // A directory where the temporary file goes: no write succeeds until it is removed.
  mkdirSync(`${file}.tmp`);
  const warn = t.mock.method(console, 'warn', () => {});
  assert.equal(notices.close(machine('mac', 'error')), true);
  assert.equal(notices.has('mac'), true);
  assert.equal(warn.mock.callCount(), 1);
  assert.match(String(warn.mock.calls[0].arguments[0]), /^\[offline-notices\] no se pudo guardar .*offline-notices\.json: /);
  rmdirSync(`${file}.tmp`);
  notices.close(machine('dev-box', 'error'));
  assert.equal(open().has('mac'), true);
  assert.equal(open().has('dev-box'), true);
});
