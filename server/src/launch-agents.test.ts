import assert from 'node:assert/strict';
import { test } from 'node:test';
import { launchAgentKey, proposedAgent, rememberAgent } from '../../shared/launch-agents.js';

const api = { folder: '/home/ana/src/api' };
const shop = { folder: '/home/ana/src', sub: 'shop' };

test("the folder's last agent is proposed first", () => {
  const memory = rememberAgent({}, 'dev-box', api, 'agy');
  assert.equal(proposedAgent(memory, 'claude', 'dev-box', api), 'agy');
});

test("a folder never launched from proposes the machine's last agent", () => {
  const memory = rememberAgent({}, 'dev-box', api, 'agy');
  assert.equal(proposedAgent(memory, 'claude', 'dev-box', shop), 'agy');
  assert.equal(proposedAgent(memory, 'claude', 'dev-box'), 'agy');
});

test('a folder keeps its own agent over the machine\'s last', () => {
  let memory = rememberAgent({}, 'dev-box', api, 'agy');
  memory = rememberAgent(memory, 'dev-box', shop, 'claude');
  assert.equal(proposedAgent(memory, 'claude', 'dev-box', api), 'agy');
  assert.equal(proposedAgent(memory, 'claude', 'dev-box', shop), 'claude');
  assert.equal(proposedAgent(memory, 'claude', 'dev-box'), 'claude');
});

test("with no memory the machine's default agent is proposed, from its command", () => {
  assert.equal(proposedAgent({}, 'claude --model opus', 'dev-box', api), 'claude');
  assert.equal(proposedAgent({}, '/usr/local/bin/agy', 'dev-box', api), 'agy');
});

test('a command that starts no agent proposes Claude Code', () => {
  assert.equal(proposedAgent({}, 'nvim', 'dev-box', api), 'claude');
  assert.equal(proposedAgent({}, '', 'dev-box'), 'claude');
});

test("another machine's memory does not leak", () => {
  const memory = rememberAgent({}, 'dev-box', api, 'agy');
  assert.equal(proposedAgent(memory, 'claude', 'other-box', api), 'claude');
});

test('a remembered value that is no agent is ignored', () => {
  const memory = { [launchAgentKey('dev-box', api)]: 'gemini', 'dev-box': 'agy' } as never;
  assert.equal(proposedAgent(memory, 'claude', 'dev-box', api), 'agy');
  assert.equal(proposedAgent({ 'dev-box': 'gemini' } as never, 'agy', 'dev-box'), 'agy');
});

test('remembering a launch without a folder writes only the machine\'s entry', () => {
  const memory = rememberAgent({}, 'dev-box', undefined, 'agy');
  assert.deepEqual(memory, { 'dev-box': 'agy' });
});

test('remembering does not change the memory it was given', () => {
  const before = {};
  rememberAgent(before, 'dev-box', api, 'agy');
  assert.deepEqual(before, {});
});

test('a folder and its subfolders have keys of their own, apart from the machine\'s', () => {
  assert.notEqual(launchAgentKey('dev-box', api), launchAgentKey('dev-box', shop));
  assert.equal(launchAgentKey('dev-box', api), 'dev-box\t/home/ana/src/api\t');
  assert.equal(launchAgentKey('dev-box'), 'dev-box');
});
