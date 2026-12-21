import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { HubStatus, StatusMachine, StatusPane } from '../../shared/types.js';
import { accountChoices, folderChoices, limitsAccountChoices, machineChoices, spaceChoices } from './choices.js';
import { ALL_ACCOUNTS } from './keys.js';
import type { PluginStatus } from './poll.js';

function pane(host: string, space: string): StatusPane {
  return { host, hostName: host, space, spaceNum: 1, window: '@1', windowIndex: 1, windowName: 'w', pane: '%1', paneIndex: 0, agent: 'claude', palette: 1, state: 'busy', link: '#/' };
}
const machine = (id: string, name: string, panes: StatusPane[] = []): StatusMachine => ({ id, name, status: 'ok', panes });
const status: HubStatus = {
  at: 0,
  machines: [machine('dev-box', 'Dev box', [pane('dev-box', 'shop'), pane('dev-box', 'blog'), pane('dev-box', 'shop')]), machine('mac', 'Mac', [pane('mac', 'shop'), pane('mac', 'notes')])],
  counts: { question: 0, attention: 0, done: 0, busy: 0 },
  tasks: { inbox: 0, doing: 0 },
  accounts: [
    { id: 'p', alias: 'personal', agent: 'claude' },
    { id: 'w', alias: 'work', agent: 'claude' },
  ],
};

test('the machine list offers the hub machines, by name', () => {
  assert.deepEqual(machineChoices(status, undefined), [
    { label: 'Dev box', value: 'dev-box' },
    { label: 'Mac', value: 'mac' },
  ]);
});

test('a saved machine the hub no longer has is kept, marked', () => {
  assert.deepEqual(machineChoices(status, 'old-box').at(-1), { label: 'old-box (no está)', value: 'old-box' });
  assert.equal(machineChoices(status, 'mac').length, 2);
});

test("the space list offers each space name once, only the chosen machine's when there is one", () => {
  assert.deepEqual(
    spaceChoices(status, undefined, undefined).map((c) => c.value),
    ['blog', 'notes', 'shop'],
  );
  assert.deepEqual(
    spaceChoices(status, 'mac', undefined).map((c) => c.value),
    ['notes', 'shop'],
  );
  assert.deepEqual(spaceChoices(status, 'mac', 'blog').at(-1), { label: 'blog (no está)', value: 'blog' });
});

test('the account list offers the accounts by alias, and keeps a saved one that is gone', () => {
  assert.deepEqual(
    accountChoices(status, 'gone').map((c) => c.label),
    ['personal', 'work', 'gone (no está)'],
  );
});

test('without a status yet, only the saved choice is offered, unmarked', () => {
  assert.deepEqual(machineChoices(undefined, 'mac'), [{ label: 'mac', value: 'mac' }]);
  assert.deepEqual(accountChoices(undefined, undefined), []);
});

test('the limits key offers «Todas» first, then the accounts, and «Todas» saved is not marked as gone', () => {
  assert.deepEqual(limitsAccountChoices(status, ALL_ACCOUNTS), [
    { label: 'Todas', value: ALL_ACCOUNTS },
    { label: 'personal', value: 'p' },
    { label: 'work', value: 'w' },
  ]);
  assert.deepEqual(limitsAccountChoices(status, 'gone').at(-1), { label: 'gone (no está)', value: 'gone' });
});

test('the limits key marks a Gemini account «(Gemini)», and an account that names no agent has no mark', () => {
  const mixed: HubStatus = { ...status, accounts: [{ id: 'w', alias: 'work', agent: 'claude' }, { id: 'agy:0123456789abcdef', alias: 'personal', agent: 'agy' }] };
  assert.deepEqual(
    limitsAccountChoices(mixed, undefined).map((c) => c.label),
    ['Todas', 'work', 'personal (Gemini)'],
  );
  assert.deepEqual(limitsAccountChoices(mixed, 'agy:gone').at(-1), { label: 'agy:gone (no está)', value: 'agy:gone' });
  const older: PluginStatus = { ...status, accounts: [{ id: 'w', alias: 'work' }] };
  assert.deepEqual(limitsAccountChoices(older, undefined), [
    { label: 'Todas', value: ALL_ACCOUNTS },
    { label: 'work', value: 'w' },
  ]);
});

test("the folder list offers the chosen machine's folders, marking those with subfolders, and keeps a saved one that is gone", () => {
  const st: HubStatus = { ...status, machines: [{ ...machine('dev-box', 'Dev box'), folders: [{ name: 'shop', path: '~/shop' }, { name: 'work', path: '~/work', subfolders: true }] }, machine('mac', 'Mac')] };
  assert.deepEqual(folderChoices(st, 'dev-box', undefined), [
    { label: 'shop', value: '~/shop' },
    { label: 'work (subcarpetas)', value: '~/work/*' },
  ]);
  assert.deepEqual(folderChoices(st, 'dev-box', '~/old').at(-1), { label: '~/old (no está)', value: '~/old' });
  assert.deepEqual(folderChoices(st, 'mac', undefined), []);
  assert.deepEqual(folderChoices(st, undefined, undefined), []);
});

test('a path added on its own and with subfolders is offered twice, with a value each', () => {
  const st: HubStatus = { ...status, machines: [{ ...machine('dev-box', 'Dev box'), folders: [{ name: 'work', path: '~/work' }, { name: 'work', path: '~/work', subfolders: true }] }] };
  assert.deepEqual(folderChoices(st, 'dev-box', '~/work/*'), [
    { label: 'work', value: '~/work' },
    { label: 'work (subcarpetas)', value: '~/work/*' },
  ]);
});
