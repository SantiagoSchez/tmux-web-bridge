import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { AgentConversation, AgentMessage, AgentRef, BoardTask, ServerMessage } from '../../shared/types.js';
import { startHub, type TestHub } from './fixtures/hub.js';

// The messages between agents on the board, against a listening hub over a tmux server of the
// test's own: the conversation of a card, what a panel is sent, and where the cards are.

/** The tmux of this machine, if it has one: without it, these tests are skipped. */
function findTmux(): string | null {
  try {
    return execFileSync('/bin/sh', ['-c', 'command -v tmux'], { encoding: 'utf8' }).trim() || null;
  } catch {
    return null;
  }
}

const realTmux = findTmux();
const skip = !realTmux && 'no tmux';

// In /tmp and not in $TMPDIR: a tmux socket path holds about 100 characters.
const dir = realTmux ? mkdtempSync('/tmp/twb-mail-') : '';
const socket = join(dir, 's');
let hub: TestHub;

/** The test's own server: never the developer's, and never their ~/.tmux.conf. */
const tmux = (...args: string[]) =>
  execFileSync(realTmux!, ['-u', '-S', socket, '-f', '/dev/null', ...args], { encoding: 'utf8', env: { PATH: process.env.PATH, HOME: dir, LANG: 'C.UTF-8' } });

/** A message whole, longer than what the board is sent of it. */
const LONG = `## Listo\n\n${'Los tests pasan. '.repeat(40)}`;

/** The cards of «checkout» and «tests», each on a window with an agent at work, and what they wrote. */
function seed(): { tasks: BoardTask[]; messages: AgentMessage[] } {
  tmux('new-session', '-d', '-s', 'keep', 'sleep 1000');
  const serverPid = Number(tmux('display-message', '-p', '#{pid}'));
  const now = Date.now();
  // The panes show nothing of what the hub types in them: only a decision itself may move a card.
  const open = (name: string): { task: BoardTask; ref: AgentRef } => {
    const [session, window, pane] = tmux('new-session', '-d', '-P', '-F', '#{session_id} #{window_id} #{pane_id}', '-s', name, '-n', name, '-x', '200', '-y', '30', 'stty -echo; exec sleep 1000').trim().split(' ') as [string, string, string];
    tmux('set-option', '-p', '-t', pane, '@pane_icon', '🔨');
    tmux('set-option', '-p', '-t', pane, '@agent', 'claude');
    return {
      task: {
        id: name,
        origin: { kind: 'own', title: name },
        host: 'linux-box',
        target: { folder: '~/shop' },
        prompt: 'x',
        skipPermissions: false,
        agent: 'claude',
        column: 'doing',
        addedAt: now - 600_000,
        doingAt: now - 600_000,
        moved: { column: 'working', at: now - 600_000 },
        window: { session, space: name, window, windowName: name, pane, serverPid },
        windowSeen: true,
        warnings: [],
      },
      ref: { host: 'linux-box', hostName: 'linux-box', space: name, window, windowName: name, pane, agent: 'claude', serverPid },
    };
  };
  const checkout = open('checkout');
  const tests = open('tests');
  const message = (id: number, from: AgentRef, to: AgentRef, over: Partial<AgentMessage>): AgentMessage => ({ id, at: now - 100_000 + id * 1000, from, to, text: `mensaje ${id}`, status: 'delivered', endedAt: now - 100_000 + id * 1000, ...over });
  return {
    tasks: [checkout.task, tests.task],
    messages: [
      // Before tmux started again: its window ids are gone, its names are not.
      message(1, { ...tests.ref, window: '@90', pane: '%90', serverPid: serverPid + 1 }, checkout.ref, { text: LONG }),
      message(2, checkout.ref, tests.ref, { status: 'rejected' }),
      // Not of «checkout».
      message(3, tests.ref, { ...tests.ref, window: null, windowName: 'docs', pane: null, serverPid: null }, { status: 'expired' }),
      message(4, checkout.ref, tests.ref, { status: 'pending', endedAt: undefined }),
      message(5, checkout.ref, tests.ref, { status: 'pending', endedAt: undefined }),
      message(6, tests.ref, checkout.ref, { status: 'pending', endedAt: undefined }),
    ],
  };
}

before(async () => {
  if (!realTmux) return;
  const { tasks, messages } = seed();
  const wrapper = join(dir, 'tmux');
  writeFileSync(wrapper, `#!/bin/sh\nexec env -u TMUX -u TMUX_PANE '${realTmux}' -S '${socket}' -f /dev/null "$@"\n`);
  chmodSync(wrapper, 0o755);
  hub = await startHub({ tasks: { limits: {}, paused: true } }, { tmux: wrapper, tasks, files: { 'agent-messages.json': { nextId: 7, messages } } });
});

after(async () => {
  await hub?.stop();
  if (!realTmux) return;
  try {
    tmux('kill-server');
  } catch {}
  rmSync(dir, { recursive: true, force: true });
});

const conversation = (id: string, headers: Record<string, string> = {}) => fetch(`${hub.url}/api/tasks/${id}/messages`, { headers: { origin: hub.url, ...headers } });

test('the conversation of a card is every message with it at one end, whole, the oldest first', { skip }, async () => {
  const res = await conversation('checkout');
  assert.equal(res.status, 200, await res.clone().text());
  const { messages } = (await res.json()) as AgentConversation;
  assert.deepEqual(messages.map((m) => [m.id, m.status]), [[1, 'delivered'], [2, 'rejected'], [4, 'pending'], [5, 'pending'], [6, 'pending']]);
  assert.equal(messages[0]!.text, LONG);
});

test('a card that is not on the board has no conversation: 404', { skip }, async () => {
  const res = await conversation('no-such');
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: 'Esa tarea ya no está en el tablero' });
});

test("the conversation is read from the panel, never with an agent's token or an access token", { skip }, async () => {
  for (const token of [hub.token, hub.agentToken]) {
    const res = await conversation('checkout', { authorization: `Bearer ${token}` });
    assert.equal(res.status, 401);
    assert.deepEqual(await res.json(), { error: 'Solo se puede desde el panel' });
  }
});

async function until(what: () => boolean | Promise<boolean>, message: string): Promise<void> {
  for (let i = 0; i < 100; i++) {
    if (await what()) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  assert.fail(message);
}

const card = async (id: string) => ((await (await fetch(`${hub.url}/api/tasks`)).json()) as BoardTask[]).find((t) => t.id === id)!;
const column = async (id: string) => (await card(id)).moved?.column;

const decide = async (id: number, decision: 'accept' | 'reject') => {
  const res = await fetch(`${hub.url}/api/agent-messages/${id}/decide`, { method: 'POST', headers: { 'content-type': 'application/json', origin: hub.url }, body: JSON.stringify({ decision }) });
  assert.equal(res.status, 200, await res.clone().text());
};

test('a panel is sent the messages of the board before those that wait, and only when they change; a decision moves the sender back', { skip }, async () => {
  const ws = new WebSocket(`${hub.url.replace('http', 'ws')}/ws`, { headers: { origin: hub.url } } as unknown as string[]);
  const got: ServerMessage[] = [];
  ws.addEventListener('message', (e) => got.push(JSON.parse(String(e.data)) as ServerMessage));
  const about = () => got.filter((m) => m.t === 'agentMail' || m.t === 'agentMessages');
  const mail = () => about().map((m) => (m.t === 'agentMail' ? `agentMail ${m.list.map((x) => `${x.id} ${x.status}`).join(', ')}` : `agentMessages ${m.list.map((x) => x.id).join(', ')}`));
  try {
    await until(() => about().length >= 2, 'the panel was not sent the messages');
    assert.deepEqual(mail(), ['agentMail 1 delivered', 'agentMessages 4, 5, 6']);
    await until(async () => (await column('checkout')) === 'needsOwner', 'the card that writes is not waited for');

    got.length = 0;
    await decide(4, 'reject');
    await until(() => mail().includes('agentMessages 5, 6'), 'the decision was not told');
    // Another still waits.
    assert.equal(await column('checkout'), 'needsOwner');

    await decide(5, 'reject');
    const answered = Date.now();
    await until(async () => (await column('checkout')) === 'working', 'the card did not go back to work');
    // From the decision itself, not from the hub's next look at its machines: the board is told
    // before the decision is answered, and the card keeps the time its change was first seen.
    const late = (await card('checkout')).moved!.at - answered;
    assert.ok(late <= 0, `the card moved ${late} ms after the decision was answered, not with it`);
    // The store changed, but not what the board shows.
    assert.deepEqual(mail().filter((line) => line.startsWith('agentMail ')), []);

    got.length = 0;
    await decide(6, 'accept');
    await until(() => mail().includes('agentMessages '), 'the decision was not told');
    const told = mail();
    const sent = told.indexOf('agentMail 1 delivered, 6 accepted');
    assert.ok(sent >= 0 && sent < told.indexOf('agentMessages '), told.join(' | '));
  } finally {
    ws.close();
  }
});
