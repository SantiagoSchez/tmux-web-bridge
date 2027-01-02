import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import webpush from 'web-push';
import type { HostInfo, HostStatus, PaneInfo, PaneState, PushClose, PushPayload } from '../../shared/types.js';
import type { Config, HostConfig } from './config.js';
import { ConnectionRegistry } from './connections.js';
import { FIELDS, HostMonitor, type PaneContext, type PaneTransition } from './host.js';
import { BoardError } from './board.js';
import { finishedNoticeText } from '../../shared/agent-messages.js';
import { card, familyWorld, mark, MINUTE, pasted, TYPED_BOX, type Family } from './fixtures/family.js';
import { PERMISSION, type FakeMachine } from './fixtures/agent-machine.js';
import { lowPane } from './fixtures/low-pane.js';
import { Notifier, respondToChoice } from './notifications.js';
import { TallWindows } from './tall-window.js';
import { paneResolved } from './pane-notice.js';
import { type NoticeAbout, PushService, type QuietReason } from './push.js';
import { countingDown } from './fixtures/countdown.js';
import { capture, plainScreen } from './fixtures/screen.js';

const MAC = 'https://push.example/mac';
const PHONE = 'https://fcm.googleapis.com/fcm/send/phone';

/** A machine with one Claude pane (%1 in window @1) whose tmux answers every call with `screen` (nothing by default). */
function fakeHost(pane: Partial<PaneInfo> = {}, screen = '', status: HostStatus = 'ok'): HostMonitor {
  const host = {
    id: 'mac',
    name: 'Mac',
    snapshot: { status },
    refresh: async () => {},
    permissionAsked: () => {},
    // As tmux does: the styles of a screen come only with `-e`.
    exec: { run: async (args: string[]) => (args.includes('-e') ? screen : screen.replace(/\x1b\[[0-9;:]*m/g, '')) },
    findPane: (paneId: string): PaneContext | null =>
      paneId === '%1'
        ? ({ host, session: { id: '$1', name: 'twb' }, window: { id: '@1', name: 'claude' }, pane: { id: '%1', state: 'done', agent: 'claude', ...pane } } as unknown as PaneContext)
        : null,
  };
  return host as unknown as HostMonitor;
}

/** The push service as the notifier sees it, holding nothing back: records what it is given to send. */
function fakePush() {
  const sent: { payload: PushPayload; about?: NoticeAbout }[] = [];
  const push = {
    held: () => null,
    send: async (payload: PushPayload, options?: { about?: NoticeAbout }) => {
      sent.push({ payload, about: options?.about });
      return 1;
    },
  };
  return { push: push as unknown as PushService, sent };
}

/** The hub's reading of the Mac for its push service: connected, its pane %1 waiting on ✅. */
const macReading = () => ({ id: 'mac', name: 'Mac', status: 'ok', sessions: [{ id: '$1', windows: [{ id: '@1', panes: [{ id: '%1', state: 'done' }] }] }] }) as unknown as HostInfo;

/** The hub's own push service over `conns`, with the Mac and the phone subscribed; the push services (the network boundary) record who is sent to. */
function realPush(t: TestContext, conns: ConnectionRegistry, quiet: () => QuietReason | null = () => null) {
  const dir = mkdtempSync(join(tmpdir(), 'twb-notify-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const to: string[] = [];
  t.mock.method(webpush, 'sendNotification', async (sub: { endpoint: string }) => {
    to.push(sub.endpoint);
    return { statusCode: 201, body: '', headers: {} };
  });
  const push = new PushService({ dataDir: dir, vapidSubject: 'mailto:twb@example.com' } as Config, quiet, conns, macReading);
  for (const endpoint of [MAC, PHONE]) push.subscribe({ endpoint, keys: { p256dh: 'p', auth: 'a' } }, {});
  return { push, to };
}

/** The app open at the Mac, where you are working, on screen or hidden. */
function atTheMac(conns: ConnectionRegistry, visible: boolean) {
  const mac = conns.add({});
  // The name Tailscale gives it, asked only for a connection with an address.
  mac.device = 'mac';
  conns.update(mac.id, { visible, present: true });
  conns.setPushEndpoint(mac.id, MAC);
  return mac;
}

function notifier(conns: ConnectionRegistry, push: PushService, host = fakeHost()): Notifier {
  return new Notifier({ fallbackDelayMs: 4000 } as Config, new Map([['mac', host]]), push, conns, new TallWindows());
}

const done = { host: 'mac', pane: '%1', state: 'done' as const, title: '✅ claude [twb]', message: 'Listo' };

test('a pane finishing while twb is on screen at the device you are using notifies nobody, and /api/notify says so', async (t) => {
  const conns = new ConnectionRegistry();
  atTheMac(conns, true);
  const { push, to } = realPush(t, conns);

  assert.deepEqual(await notifier(conns, push).onScriptNotify(done), { pushed: false, reason: 'present' });
  assert.deepEqual(to, []);
});

test('a pane icon turning ✅ with no notice from its kit also goes only to the device you are at', async (t) => {
  const conns = new ConnectionRegistry();
  atTheMac(conns, false);
  const { push, to } = realPush(t, conns);
  const host = fakeHost();
  const n = new Notifier({ fallbackDelayMs: 0 } as Config, new Map([['mac', host]]), push, conns, new TallWindows());

  const ctx = host.findPane('%1');
  assert.ok(ctx);
  n.onTransition({ ...ctx, from: 'busy', to: 'done' });
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(to, [MAC]);
});

const QUESTION = { host: 'mac', pane: '%1', state: 'question' as const, title: '🙋 claude [twb]', message: 'Pregunta' };

for (const [what, reason, why] of [
  ['coming back to the app', 'present', 'tienes twb a la vista en mac'],
  ['muting', 'muted', 'las notificaciones están silenciadas'],
] as const) {
  test(`${what} while the menu is read holds the notice back, and /api/notify says why`, async (t) => {
    const conns = new ConnectionRegistry();
    const mac = atTheMac(conns, false);
    let quiet: QuietReason | null = null;
    const { push, to } = realPush(t, conns, () => quiet);
    const host = fakeHost({ state: 'question' }, plainScreen('2.1.337-question-single').join('\n'));
    const read = host.exec.run.bind(host.exec);
    host.exec.run = async (args: string[]) => {
      if (reason === 'present') conns.update(mac.id, { visible: true });
      else quiet = 'muted';
      return read(args);
    };

    let result: unknown;
    const lines = await pushLog(t, async () => (result = await notifier(conns, push, host).onScriptNotify(QUESTION)));

    assert.deepEqual(result, { pushed: false, reason });
    assert.deepEqual(to, []);
    assert.deepEqual(lines, [`[push] 🙋 claude [twb]: no se envía, ${why}`]);
  });
}

test('a notice held back costs no reading of the pane, by either way it arrives', async (t) => {
  const conns = new ConnectionRegistry();
  atTheMac(conns, true);
  const { push } = realPush(t, conns);
  t.mock.method(console, 'log', () => {});
  let reads = 0;
  const host = fakeHost({ state: 'done' });
  host.exec.run = async () => (reads++, '');

  const n = new Notifier({ fallbackDelayMs: 0 } as Config, new Map([['mac', host]]), push, conns, new TallWindows());
  const ctx = host.findPane('%1');
  assert.ok(ctx);
  n.onTransition({ ...ctx, from: 'busy', to: 'done' });
  await new Promise((r) => setTimeout(r, 20));
  await n.onScriptNotify(QUESTION);

  assert.equal(reads, 0);
});

/** The `[push]` lines the hub writes while `run` runs: the log is the only trace of a notice held back. */
async function pushLog(t: TestContext, run: () => Promise<unknown>): Promise<string[]> {
  const log = t.mock.method(console, 'log', () => {});
  await run();
  return log.mock.calls.map((c) => String(c.arguments[0])).filter((l) => l.startsWith('[push]'));
}

test('a notice the machine reports as seen is not pushed and says so in the log', async (t) => {
  const { push, sent } = fakePush();
  const n = notifier(new ConnectionRegistry(), push);

  const lines = await pushLog(t, () => n.onScriptNotify({ ...done, viewed: true, title: '', message: '' }));
  assert.equal(sent.length, 0);
  assert.deepEqual(lines, ['[push] ✅ claude [twb]: no se envía, ya lo has visto en la terminal']);
});

test('a notice for a pane open in a visible web tab is not pushed and says so in the log', async (t) => {
  const conns = new ConnectionRegistry();
  const phone = conns.add({});
  conns.update(phone.id, { visible: true, view: { host: 'mac', window: '@1', pane: '%1' } });
  const { push, sent } = fakePush();
  const n = notifier(conns, push);

  const lines = await pushLog(t, () => n.onScriptNotify(done));
  assert.equal(sent.length, 0);
  assert.deepEqual(lines, ['[push] ✅ claude [twb]: no se envía, lo tienes abierto en la web']);
});

test('a notice seen at the terminal for a pane the hub does not know names its machine in the log', async (t) => {
  const { push, sent } = fakePush();
  const n = notifier(new ConnectionRegistry(), push);

  const lines = await pushLog(t, () => n.onScriptNotify({ ...done, pane: '%9', viewed: true, title: '', message: '' }));
  assert.equal(sent.length, 0);
  assert.deepEqual(lines, ['[push] ✅ Mac: no se envía, ya lo has visto en la terminal']);
});

test('a notice from a machine the panel does not have is not pushed and says so in the log', async (t) => {
  const { push, sent } = fakePush();
  const n = notifier(new ConnectionRegistry(), push);

  const lines = await pushLog(t, () => n.onScriptNotify({ ...done, host: 'portatil-viejo' }));
  assert.equal(sent.length, 0);
  assert.deepEqual(lines, ['[push] ✅ portatil-viejo: no se envía, la máquina portatil-viejo no está en el panel']);
});

test('a notice inside the quiet schedule is not pushed and says so in the log', async (t) => {
  const conns = new ConnectionRegistry();
  const { push, to } = realPush(t, conns, () => 'quiet hours');
  const n = notifier(conns, push);

  let result: unknown;
  const lines = await pushLog(t, async () => (result = await n.onScriptNotify(done)));
  assert.deepEqual(result, { pushed: false, reason: 'quiet hours' });
  assert.deepEqual(to, []);
  assert.deepEqual(lines, ['[push] ✅ claude [twb]: no se envía, es horario de descanso']);
});

test('the same notice outside the quiet schedule is pushed', async (t) => {
  const conns = new ConnectionRegistry();
  const { push, to } = realPush(t, conns);

  assert.deepEqual(await notifier(conns, push).onScriptNotify(done), { pushed: true });
  assert.deepEqual(to, [MAC, PHONE]);
});

test('a pane icon turning ✅ inside the quiet schedule pushes nothing', async (t) => {
  const conns = new ConnectionRegistry();
  const { push, to } = realPush(t, conns, () => 'quiet hours');
  const host = fakeHost();
  const n = new Notifier({ fallbackDelayMs: 0 } as Config, new Map([['mac', host]]), push, conns, new TallWindows());

  const ctx = host.findPane('%1');
  assert.ok(ctx);
  const lines = await pushLog(t, async () => {
    n.onTransition({ ...ctx, from: 'busy', to: 'done' });
    await new Promise((r) => setTimeout(r, 20));
  });
  assert.deepEqual(to, []);
  assert.deepEqual(lines, ['[push] ✅ claude [twb]: no se envía, es horario de descanso']);
});

test('a notice while muted is not pushed and says so in the log', async (t) => {
  const conns = new ConnectionRegistry();
  const { push, to } = realPush(t, conns, () => 'muted');
  const n = notifier(conns, push);

  let result: unknown;
  const lines = await pushLog(t, async () => (result = await n.onScriptNotify(done)));
  assert.deepEqual(result, { pushed: false, reason: 'muted' });
  assert.deepEqual(to, []);
  assert.deepEqual(lines, ['[push] ✅ claude [twb]: no se envía, las notificaciones están silenciadas']);
});

test("a question's push carries the answer buttons of the menu its agent draws; a pane no agent ran in gets none", async () => {
  const menu = plainScreen('2.1.337-question-single').join('\n');
  const question = { host: 'mac', pane: '%1', state: 'question' as const, title: '🙋 claude [twb]', message: 'Pregunta' };
  const buttons = async (pane: Partial<PaneInfo>) => {
    const { push, sent } = fakePush();
    const n = new Notifier({ fallbackDelayMs: 4000 } as Config, new Map([['mac', fakeHost(pane, menu)]]), push, new ConnectionRegistry(), new TallWindows());
    await n.onScriptNotify(question);
    return sent.map((s) => s.payload.actions?.map((a) => a.action) ?? []);
  };
  assert.deepEqual(await buttons({ state: 'question' }), [['choice:1', 'choice:5']]);
  assert.deepEqual(await buttons({ state: 'question', agent: null, agentMark: 'claude' }), [['choice:1', 'choice:5']]);
  assert.deepEqual(await buttons({ state: 'question', agent: null }), [[]]);
});

type Agent = 'claude' | 'agy' | 'copilot';

/** The `[push]` of an `agent` pane in `state` that shows `screen`: its answer buttons and the menu they type into. */
async function agentPush(agent: Agent, screen: string, state: 'question' | 'attention') {
  const { push, sent } = fakePush();
  const n = new Notifier({ fallbackDelayMs: 4000 } as Config, new Map([['mac', fakeHost({ state, agent, agentMark: agent }, screen)]]), push, new ConnectionRegistry(), new TallWindows());
  await n.onScriptNotify({ host: 'mac', pane: '%1', state, title: `🙋 ${agent} [twb]`, message: '' });
  return sent[0].payload;
}

const agyPush = (screen: string, state: 'question' | 'attention') => agentPush('agy', screen, state);

test("an agy question's push offers its options as buttons, without the write-in row a number cannot answer", async () => {
  const payload = await agyPush(plainScreen('question', 'agy').join('\n'), 'question');
  assert.deepEqual(
    payload.actions?.map((a) => [a.action, a.title]),
    [['choice:1', '1. Red'], ['choice:2', '2. Blue']],
  );
  assert.equal(payload.respond?.pane, '%1');
  assert.ok(payload.respond?.fingerprint);
});

test("an agy permission's push offers the first and the last of its four options, as for Claude Code", async () => {
  const payload = await agyPush(plainScreen('permission', 'agy').join('\n'), 'attention');
  assert.deepEqual(payload.actions?.map((a) => a.action), ['choice:1', 'choice:4']);
  assert.equal(payload.body, 'Run this command?');
});

test('a button types its number into the pane only while the same menu is on screen', async () => {
  const menu = plainScreen('question', 'agy').join('\n');
  const fingerprint = (await agyPush(menu, 'question')).respond!.fingerprint;
  const run = async (screen: string, key: string, fp: string) => {
    const typed: string[][] = [];
    const host = { findPane: () => ({ pane: { id: '%1', state: 'question', agent: 'agy', agentMark: 'agy' } }), exec: { run: async (args: string[]) => (args[0] === 'capture-pane' ? screen : args[0] === 'display-message' ? '' : (typed.push(args), '')) } };
    const ok = await respondToChoice(host as unknown as HostMonitor, '%1', key, fp, new TallWindows());
    return { ok, typed };
  };
  assert.deepEqual(await run(menu, '2', fingerprint), { ok: true, typed: [['send-keys', '-t', '%1', '2']] });
  // The owner answered in the terminal: the pane shows something else now.
  assert.deepEqual(await run(plainScreen('empty', 'agy').join('\n'), '2', fingerprint), { ok: false, typed: [] });
  // Another menu, with other options.
  assert.deepEqual(await run(plainScreen('permission', 'agy').join('\n'), '2', fingerprint), { ok: false, typed: [] });
  // The row no number answers.
  assert.deepEqual(await run(menu, '3', fingerprint), { ok: false, typed: [] });
  assert.deepEqual(await run(menu, '2', 'stale'), { ok: false, typed: [] });
});

/** A button of an `agent` notice pressed while the pane shows `screen`: what the hub answers and what it types. */
async function press(agent: Agent, screen: string, key: string, fingerprint: string, typed: string[][] = []) {
  const host = { findPane: () => ({ pane: { id: '%1', state: 'question', agent, agentMark: agent } }), exec: { run: async (args: string[]) => (args[0] === 'capture-pane' ? screen : args[0] === 'display-message' ? '' : (typed.push(args), '')) } };
  const ok = await respondToChoice(host as unknown as HostMonitor, '%1', key, fingerprint, new TallWindows());
  return { ok, typed };
}

const pressCopilot = (screen: string, key: string, fingerprint: string) => press('copilot', screen, key, fingerprint);

const copilotScreen = (name: string) => plainScreen(name, 'copilot').join('\n');

test("a Copilot CLI question is answered from its notice with the arrows and Enter, from the option under the cursor", async () => {
  const menu = copilotScreen('question');
  const payload = await agentPush('copilot', menu, 'question');
  assert.deepEqual(
    payload.actions?.map((a) => [a.action, a.title]),
    [['choice:1', '1. rojo'], ['choice:3', '3. azul']],
  );
  const { fingerprint } = payload.respond!;
  assert.deepEqual(await pressCopilot(menu, '3', fingerprint), { ok: true, typed: [['send-keys', '-t', '%1', 'Down', 'Down', 'Enter']] });
  assert.deepEqual(await pressCopilot(menu, '1', fingerprint), { ok: true, typed: [['send-keys', '-t', '%1', 'Enter']] });
  // The owner moved the cursor in the terminal: the same question, answered from where it is now.
  assert.deepEqual(await pressCopilot(copilotScreen('question-second'), '1', fingerprint), { ok: true, typed: [['send-keys', '-t', '%1', 'Up', 'Enter']] });
});

test('a numbered list above a Copilot CLI question is neither offered on its notice nor typed', async () => {
  // The captured question, with a message of the owner that lists two steps above it, and two options.
  const menu = copilotScreen('question')
    .replace(/❯ Usa tu herramienta.*$/m, '❯ 1. lee el código')
    .replace(/^ {3}solo responde OK\..*$/m, '   2. pregúntame el color')
    .replace(/^ {3}azul.*\n/m, '');
  const payload = await agentPush('copilot', menu, 'question');
  assert.deepEqual(
    payload.actions?.map((a) => [a.action, a.title]),
    [['choice:1', '1. rojo'], ['choice:2', '2. verde']],
  );
  assert.equal(payload.body, '¿Qué color prefieres?');
  assert.deepEqual(await pressCopilot(menu, '2', payload.respond!.fingerprint), { ok: true, typed: [['send-keys', '-t', '%1', 'Down', 'Enter']] });
});

test('the only button of a Copilot CLI question with one option of its own presses Enter', async () => {
  // The captured question, with «verde» and «azul» gone, under a message of the owner that lists two steps.
  const menu = copilotScreen('question')
    .replace(/❯ Usa tu herramienta.*$/m, '❯ 1. lee el código')
    .replace(/^ {3}solo responde OK\..*$/m, '   2. pregúntame el color')
    .replace(/^ {3}(verde|azul).*\n/gm, '');
  const payload = await agentPush('copilot', menu, 'question');
  assert.deepEqual(
    payload.actions?.map((a) => [a.action, a.title]),
    [['choice:1', '1. rojo']],
  );
  assert.deepEqual(await pressCopilot(menu, '1', payload.respond!.fingerprint), { ok: true, typed: [['send-keys', '-t', '%1', 'Enter']] });
});

test("the button of a Copilot CLI option listed after one that starts with «Other» presses the arrows of its place on screen", async () => {
  const menu = copilotScreen('question-other');
  const payload = await agentPush('copilot', menu, 'question');
  assert.deepEqual(
    payload.actions?.map((a) => [a.action, a.title]),
    [['choice:1', '1. Mantener la cookie'], ['choice:3', '3. Usar un token']],
  );
  assert.deepEqual(await pressCopilot(menu, '3', payload.respond!.fingerprint), { ok: true, typed: [['send-keys', '-t', '%1', 'Down', 'Down', 'Enter']] });
});

test('the notice of a Copilot CLI question in a narrow pane carries the whole question and offers its wrapped options', async () => {
  const menu = copilotScreen('question-narrow');
  const payload = await agentPush('copilot', menu, 'question');
  assert.equal(payload.body, '¿Cómo guardo la sesión del usuario entre visitas a la tienda?');
  assert.deepEqual(
    payload.actions?.map((a) => [a.action, a.title]),
    [['choice:1', '1. Mantener la cookie de sesión actual y'], ['choice:3', '3. Other framework con su propia gestión']],
  );
  assert.deepEqual(await pressCopilot(menu, '3', payload.respond!.fingerprint), { ok: true, typed: [['send-keys', '-t', '%1', 'Down', 'Down', 'Enter']] });
});

test('a Copilot CLI permission is answered by typing its number', async () => {
  const menu = copilotScreen('permission');
  const payload = await agentPush('copilot', menu, 'attention');
  assert.deepEqual(payload.actions?.map((a) => a.action), ['choice:1', 'choice:3']);
  assert.deepEqual(await pressCopilot(menu, '1', payload.respond!.fingerprint), { ok: true, typed: [['send-keys', '-t', '%1', '1']] });
});

test('a stale button of a Copilot CLI question sends no key to the pane', async () => {
  const { fingerprint } = (await agentPush('copilot', copilotScreen('question'), 'question')).respond!;
  // The owner answered in the terminal: Copilot CLI went on, or asks for something else now.
  assert.deepEqual(await pressCopilot(copilotScreen('done-after-question'), '1', fingerprint), { ok: false, typed: [] });
  assert.deepEqual(await pressCopilot(copilotScreen('permission'), '1', fingerprint), { ok: false, typed: [] });
});

const REFUSED = { ok: false, typed: [] };
const TYPED_1 = { ok: true, typed: [['send-keys', '-t', '%1', '1']] };

const claudeScreen = (name: string) => plainScreen(name).join('\n');
const agyScreen = (name: string) => plainScreen(name, 'agy').join('\n');

/** `screen` with `from` replaced, which it must hold: an edit that changes nothing would prove nothing. */
function edited(screen: string, from: string | RegExp, to: string): string {
  const next = screen.replace(from, to);
  assert.notEqual(next, screen, `${from} is not on the screen`);
  return next;
}

/**
 * Button 1 of the notice sent while the pane showed `noticed`, pressed while it shows `now`. The same
 * button answers `noticed` itself, so a refusal is about what differs.
 */
async function pressLater(agent: Agent, noticed: string, now: string) {
  const { fingerprint } = (await agentPush(agent, noticed, 'attention')).respond!;
  assert.equal((await press(agent, noticed, '1', fingerprint)).ok, true);
  return press(agent, now, '1', fingerprint);
}

/** The row of the command in the box of the captured Claude Code permission, one space in. */
const CLAUDE_COMMAND = /^ touch \/tmp\/my-app\/uno\.txt/m;

test('the button of a permission types nothing on the next one, which asks the same about another command', async () => {
  const first = claudeScreen('2.1.357-permission-first');
  assert.deepEqual(await pressLater('claude', first, claudeScreen('2.1.357-permission-second')), REFUSED);
  assert.deepEqual(await pressLater('claude', first, edited(first, CLAUDE_COMMAND, ' rm -rf /tmp/my-app')), REFUSED);
});

test("an agy or Copilot CLI button sends no key to a permission that differs in its command, file, folder or title", async () => {
  const cases: [Agent, string, string | RegExp, string][] = [
    ['agy', agyScreen('permission'), /^ {3}rm junk\.txt/m, '   rm -r src'],
    ['copilot', copilotScreen('permission'), /(1 \+\s+)hola/, '$1adiós'],
    // Above the inner rule of Copilot CLI's box.
    ['copilot', copilotScreen('permission'), '│ Create file', '│ Delete file'],
    // Inside the box nested in the trust question's.
    ['copilot', copilotScreen('trust'), '│ /tmp/cplab-repo', '│ /tmp/cplab-home'],
  ];
  for (const [agent, screen, from, to] of cases) assert.deepEqual(await pressLater(agent, screen, edited(screen, from, to)), REFUSED, `${agent}: ${to}`);
});

test('a permission to run a command that differs only in its spaces is another one', async () => {
  const first = claudeScreen('2.1.357-permission-first');
  const running = (command: string) => edited(first, CLAUDE_COMMAND, ` ${command}`);
  assert.deepEqual(await pressLater('claude', running('rm -r build/tmp'), running('rm -r build /tmp')), REFUSED);
});

test('a command that draws a line of its own does not hide what is above that line', async () => {
  const line = '─'.repeat(40);
  const claude = claudeScreen('2.1.357-permission-first');
  const drawn = (dir: string) => edited(claude, CLAUDE_COMMAND, ` rm -r ${dir}\n ${line}\n echo done`);
  assert.deepEqual(await pressLater('claude', drawn('one'), drawn('two')), REFUSED);
  const agy = agyScreen('permission');
  const asked = (dir: string) => edited(agy, /^ {3}rm junk\.txt/m, `   rm -r ${dir}\n   ${line}\n   echo done`);
  assert.deepEqual(await pressLater('agy', asked('one'), asked('two')), REFUSED);
});

test('menus whose options differ only past their first 90 characters, or in a description, are two menus', async () => {
  const start = `Yes, and always allow commands that start with ${'npm run test -- --reporter=dot '.repeat(2)}`;
  assert.ok(start.length > 90);
  const claude = claudeScreen('2.1.357-permission-first');
  const allowing = (end: string) => edited(claude, 'Yes, and always allow access to /tmp/my-app from this project', start + end);
  assert.deepEqual(await pressLater('claude', allowing('server'), allowing('web')), REFUSED);

  const question = copilotScreen('question');
  const offering = (end: string) => edited(question, /^ ❯ rojo/m, ` ❯ ${start}${end}`);
  assert.deepEqual(await pressLater('copilot', offering('server'), offering('web')), REFUSED);

  const described = claudeScreen('2.1.337-question-single');
  assert.deepEqual(await pressLater('claude', described, edited(described, /^ {5}Tranquilo como el mar\./m, '     Tranquilo como el cielo.')), REFUSED);
});

test('the button of a box too low for its pane is refused on other rows or another number of hidden lines', async () => {
  const cut = claudeScreen('2.1.354-low-pane-permission');
  assert.deepEqual(await pressLater('claude', cut, edited(cut, '↑ 79 more lines', '↑ 80 more lines')), REFUSED);
  assert.deepEqual(await pressLater('claude', cut, edited(cut, 'A café on the corner', 'A bakery on the corner')), REFUSED);
});

test("a permission's button works while the seconds count and rows are added above its box", async () => {
  const later = edited(
    claudeScreen('2.1.357-permission-first-later'),
    /⎿ {2}\$ touch \/tmp\/my-app\/uno\.txt *\n/,
    // A line of the conversation as long as a box's rule, above the box's own.
    `$&\n${'─'.repeat(40)}\n  Running… (19s)\n`,
  );
  assert.deepEqual(await pressLater('claude', claudeScreen('2.1.357-permission-first'), later), TYPED_1);

  const agy = agyScreen('permission');
  assert.deepEqual(await pressLater('agy', agy, edited(agy, /ctrl\+o to expand/, '12s')), TYPED_1);
  const copilot = copilotScreen('permission');
  assert.deepEqual(await pressLater('copilot', copilot, edited(copilot, /awaiting approval/, 'awaiting approval · 12s')), TYPED_1);
});

test("a permission's button works after the time Claude Code counts down in it went by, and on no other permission", async () => {
  const first = claudeScreen('2.1.357-permission-first');
  const noticed = countingDown(first, '1:00');
  // The shorter time wraps the sentence elsewhere.
  for (const later of [countingDown(first, '0:40'), countingDown(first, '0:40', 61)]) assert.deepEqual(await pressLater('claude', noticed, later), TYPED_1);
  assert.deepEqual(await pressLater('claude', noticed, countingDown(claudeScreen('2.1.357-permission-second'), '0:40')), REFUSED);
});

test("a permission's button works with the cursor moved to another option", async () => {
  const cases: [Agent, string, [string, string], [string, string]][] = [
    ['claude', claudeScreen('2.1.357-permission-first'), [' ❯ 1. Yes', '   1. Yes'], ['   4. No', ' ❯ 4. No']],
    ['agy', agyScreen('permission'), ['> 1. Yes', '  1. Yes'], ['  4. No', '> 4. No']],
    // Not its «No», which takes a note: with the cursor there a number is typed into it (answers.test.ts).
    ['copilot', copilotScreen('permission'), ['│ ❯ 1. Yes', '│   1. Yes'], ['│   2. Yes', '│ ❯ 2. Yes']],
  ];
  for (const [agent, screen, off, on] of cases) assert.deepEqual(await pressLater(agent, screen, edited(edited(screen, ...off), ...on)), TYPED_1, `${agent}: ${on[1]}`);
});

test("a Copilot CLI question's button works with the cursor moved to an option that starts with the cursor's sign", async () => {
  for (const sign of ['>', '❯']) {
    // The captured question with two options, «5 GB» under the cursor and «> 10 GB», which takes no number.
    const two = edited(edited(copilotScreen('question'), /^ ❯ rojo/m, ' ❯ 5 GB'), /^ {3}azul.*\n/m, '');
    const menu = edited(two, /^ {3}verde/m, `   ${sign} 10 GB`);
    const moved = edited(edited(menu, ' ❯ 5 GB', '   5 GB'), `   ${sign} 10 GB`, ` ❯ ${sign} 10 GB`);
    assert.deepEqual(await pressLater('copilot', menu, moved), { ok: true, typed: [['send-keys', '-t', '%1', 'Up', 'Enter']] }, sign);
  }
});

test('a question or a command that draws a line from the first column, up to the width of its pane, does not hide what is above it', async () => {
  const question = claudeScreen('2.1.337-question-single');
  const agy = agyScreen('permission');
  // The box's rule is as long as the pane, the longest of each screen.
  const paneRule = (screen: string) => [...screen.matchAll(/^─+/gm)].map((m) => m[0]).sort((a, b) => b.length - a.length)[0]!;
  for (const line of ['─'.repeat(40), paneRule(question)]) {
    const asked = (topic: string) => edited(question, /^¿Cuál es tu color favorito\?/m, `Voy a pintar ${topic}.\n${line}\n¿Cuál es tu color favorito?`);
    assert.deepEqual(await pressLater('claude', asked('la cocina'), asked('el salón')), REFUSED, `claude ${line.length}`);
  }
  for (const line of ['─'.repeat(40), paneRule(agy)]) {
    const running = (dir: string) => edited(agy, /^ {3}rm junk\.txt/m, `   rm -r ${dir}\n${line}\n   echo done`);
    assert.deepEqual(await pressLater('agy', running('one'), running('two')), REFUSED, `agy ${line.length}`);
  }
});

test('a line with a longer row under it is no box\'s top: all the screen counts', async () => {
  // The captured question with its box's rule scrolled off, and a short line in its text.
  const scrolled = edited(claudeScreen('2.1.337-question-single'), /^─{10,} *\n/m, '');
  const asked = (topic: string) => edited(scrolled, /^¿Cuál es tu color favorito\?/m, `Voy a pintar ${topic}.\n${'─'.repeat(40)}\n¿Cuál es tu color favorito?`);
  assert.deepEqual(await pressLater('claude', asked('la cocina'), asked('el salón')), REFUSED);
});

test('a box cut by the pane counts from the top of the screen, whatever line its visible rows draw', async () => {
  const cut = edited(claudeScreen('2.1.354-low-pane-permission'), '  39 39. A café', `${'─'.repeat(45)}\n  39 39. A café`);
  assert.deepEqual(await pressLater('claude', cut, edited(cut, 'Winter storms', 'Spring storms')), REFUSED);
});

test("a row's length is that of its characters, without its blanks at the end: neither puts it over the box's rule", async () => {
  // 80 characters that take 160 UTF-16 units, and a row padded past the pane, under a rule of 140.
  const agy = edited(edited(agyScreen('permission'), /^ {3}rm junk\.txt/m, `   echo ${'🙂'.repeat(80)}`), '  4. No, cancel', `  4. No, cancel${' '.repeat(200)}`);
  assert.deepEqual(await pressLater('agy', agy, edited(agy, /ctrl\+o to expand/, '12s')), TYPED_1);
});

test("a row that holds more than a line is no box's top", async () => {
  // The captured permission with every rule scrolled off, and in its command a titled line wider than the rows under it.
  const scrolled = edited(agyScreen('permission'), /^─{10,} *\n/gm, '');
  const running = (dir: string) => edited(scrolled, /^ {3}rm junk\.txt/m, `   rm -r ${dir}\n────────── ${'x'.repeat(100)}\n   echo done`);
  assert.deepEqual(await pressLater('agy', running('one'), running('two')), REFUSED);
});

/**
 * The captured agy permission in a pane of `width` columns: composed, not captured, as no capture shows
 * agy that narrow. The box's rule is as long as the pane, longer rows go on indented under themselves,
 * and the rule above the owner's message takes the rows of `turn`.
 */
function narrowAgy(width: number, turn: string[]): string {
  const rest = width - 5;
  const [turnRule, ...rows] = agyScreen('permission').split('\n');
  assert.equal(turnRule!.trimEnd(), '─'.repeat(60));
  const narrowed = rows.flatMap((row) => {
    const text = row.trimEnd();
    if (/^─+$/.test(text)) return ['─'.repeat(width)];
    const more = text.slice(width).match(new RegExp(`.{1,${rest}}`, 'g')) ?? [];
    return [text.slice(0, width), ...more.map((part) => `     ${part}`)];
  });
  return [...turn, ...narrowed].join('\n');
}

/** The rule above the owner's message as agy draws it (60, a wrapped row joined by `capture-pane -J`), at the pane's width, and cut in two. */
const turnRules = (width: number) => [['─'.repeat(60)], ['─'.repeat(width)], ['─'.repeat(width), '─'.repeat(60 - width)].filter(Boolean)];

test("an agy permission's button works in a narrow pane while the conversation above its box changes", async () => {
  // At 55 columns, what is cut off the rule of 60 is shorter than a rule.
  for (const width of [60, 55, 45]) {
    for (const turn of turnRules(width)) {
      const agy = narrowAgy(width, turn);
      assert.deepEqual(await pressLater('agy', agy, edited(agy, /ctrl\+o to expand/, '12s')), TYPED_1, `${width}: ${turn.map((r) => r.length).join('+')}`);
    }
  }
});

test('a line in the text of a command does not hide what is above it in a narrow pane, even over a row starting with «> »', async () => {
  for (const width of [60, 45]) {
    for (const next of ['   echo done', '> echo done']) {
      const agy = narrowAgy(width, ['─'.repeat(60)]);
      const running = (dir: string) => edited(agy, /^ {3}rm junk\.txt/m, `   rm -r ${dir}\n${'─'.repeat(width)}\n${next}`);
      assert.deepEqual(await pressLater('agy', running('one'), running('two')), REFUSED, `${width}: ${next}`);
    }
  }
});

// ---------------------------------------------------------------- what a notice depends on

/** The notice the hub records for the pane %1 of the Mac while it waits in `state`. */
const waits = (state: PaneState, serverPid: number | null = null): NoticeAbout => ({ kind: 'pane', host: 'mac', serverPid, pane: '%1', state });
/** A pane with no agent to read a menu from: its notice goes out at once. */
const plain = (state: PaneState): Partial<PaneInfo> => ({ state, agent: undefined, command: 'zsh' });

async function aboutOf(host: HostMonitor, state: 'question' | 'attention' | 'done'): Promise<NoticeAbout | undefined> {
  const { push, sent } = fakePush();
  await notifier(new ConnectionRegistry(), push, host).onScriptNotify({ ...done, state });
  assert.equal(sent.length, 1);
  return sent[0].about;
}

test("a window's notice carries its pane and the state it is about", async () => {
  for (const state of ['question', 'attention', 'done'] as const) {
    assert.deepEqual(await aboutOf(fakeHost(plain(state)), state), waits(state), state);
  }
});

test("a window's notice keeps the pid of the machine's tmux server", async () => {
  const host = fakeHost(plain('question'));
  Object.assign(host.snapshot, { serverPid: 4321 });

  assert.deepEqual(await aboutOf(host, 'question'), waits('question', 4321));
});

test('the notice of a finished turn whose pane already shows 🤖 waits on that mark', async () => {
  assert.deepEqual(await aboutOf(fakeHost(plain('idle')), 'done'), waits('idle'));
});

test('a finished turn on a machine that cannot be read waits on ✅, whatever the old reading showed', async () => {
  assert.deepEqual(await aboutOf(fakeHost(plain('idle'), '', 'error'), 'done'), waits('done'));
});

test('a question answered while its notice was prepared is recorded as a question, to be closed at once', async () => {
  assert.deepEqual(await aboutOf(fakeHost(plain('busy')), 'question'), waits('question'));
});

test('the notice of a pane the hub cannot find never closes on its own', async () => {
  const { push, sent } = fakePush();
  await notifier(new ConnectionRegistry(), push).onScriptNotify({ ...done, pane: '%9' });
  assert.deepEqual(sent.map((s) => s.about), [undefined]);
});

test('the notice of a mark no kit reported carries its pane too', async () => {
  const { push, sent } = fakePush();
  const host = fakeHost(plain('done'));
  const n = new Notifier({ fallbackDelayMs: 0 } as Config, new Map([['mac', host]]), push, new ConnectionRegistry(), new TallWindows());
  const ctx = host.findPane('%1');
  assert.ok(ctx);
  n.onTransition({ ...ctx, from: 'busy', to: 'done' });
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(sent.map((s) => s.about), [waits('done')]);
});

// ---------------------------------------------------------------- a permission whose pane already shows 🔨

test('only a permission request tells the machine, of a pane the panel has it for', async () => {
  const told: string[] = [];
  const host = Object.assign(fakeHost(), { permissionAsked: (pane: string) => void told.push(pane) });
  const { push } = fakePush();
  const n = notifier(new ConnectionRegistry(), push, host);

  await n.onScriptNotify(done);
  await n.onScriptNotify({ ...done, state: 'question', pane: '%2' });
  await n.onScriptNotify({ ...done, state: 'attention', pane: '%3', host: 'gone' });
  await n.onScriptNotify({ ...done, state: 'attention' });

  assert.deepEqual(told, ['%1']);
});

/**
 * A hub with its real monitor, notifier and push service, wired as index.ts does: tmux has one Claude
 * pane marked 🔨, whose screen is the test's to change (null: it cannot be read), and the Web Push
 * requests are recorded instead of sent, to a browser of Google's push service, the one that gets
 * closing pushes. `restart` starts another hub over the same data and the same tmux.
 */
function hubs(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), 'twb-notify-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const sent: (PushPayload | PushClose)[] = [];
  t.mock.method(webpush, 'sendNotification', async (_sub: unknown, body: string) => {
    sent.push(JSON.parse(body) as PushPayload);
    return { statusCode: 201, body: '', headers: {} };
  });
  t.mock.method(console, 'log', () => {});
  /** The screen of each capture to come, the last one for all those after. */
  const tmux: { screens: (string | null)[] } = { screens: [claudeScreen('2.1.337-after-turn')] };

  const start = () => {
    const machine: HostConfig = { id: 'mac', name: 'Mac', local: true, sshOptions: [], tmux: 'false', socketArgs: [] };
    const host = new HostMonitor(machine, { pollIntervalMs: 60_000 } as Config);
    host.stop();
    const values: Partial<Record<(typeof FIELDS)[number], string>> = {
      session_id: '$1', session_name: 'twb', window_id: '@1', window_name: 'claude',
      pane_id: '%1', pane_current_command: 'claude', '@pane_icon': '🔨', pid: '100',
    };
    t.mock.method(host.exec, 'runFormat', async () => FIELDS.map((f) => values[f] ?? '').join('\x1f'));
    t.mock.method(host.exec, 'run', async (args: string[]) => {
      if (args[0] !== 'capture-pane') return '';
      const screen = tmux.screens.length > 1 ? tmux.screens.shift()! : tmux.screens[0]!;
      if (screen === null) throw new Error('ssh: connection closed');
      return screen;
    });

    const conns = new ConnectionRegistry();
    const push = new PushService({ dataDir: dir, vapidSubject: 'mailto:twb@example.com' } as Config, () => null, conns, () => host.snapshot, 15_000, 5);
    push.subscribe({ endpoint: PHONE, keys: { p256dh: 'p', auth: 'a' } }, {});
    host.noticedPanes = (serverPid) => push.askingPanes(host.id, serverPid);
    host.on('change', (info: HostInfo) => push.settle((a) => a.kind === 'pane' && a.host === info.id && paneResolved(a, info)));
    const n = new Notifier({ fallbackDelayMs: 0 } as Config, new Map([['mac', host]]), push, conns, new TallWindows());
    host.on('transition', (transition: PaneTransition) => n.onTransition(transition));
    return { host, n, push, pane: () => host.findPane('%1')!.pane.state };
  };
  return { start, sent, tmux };
}

/** A hub that has read the pane while it worked, so it is published 🔨. */
async function hubAtWork(t: TestContext) {
  const { start, sent, tmux } = hubs(t);
  const hub = start();
  await hub.host.refresh();
  return { ...hub, restart: start, sent, tmux };
}

const asks = { host: 'mac', pane: '%1', state: 'attention' as const, message: 'Claude needs your permission' };

test('a permission whose pane already shows 🔨, with its menu up, is recorded open and pushed once', async (t) => {
  const { host, n, push, sent, tmux, pane } = await hubAtWork(t);
  assert.equal(pane(), 'busy');
  tmux.screens = [claudeScreen('2.1.357-permission-first')];

  assert.deepEqual(await n.onScriptNotify(asks), { pushed: true });
  await host.refresh();
  // Past the wait of the notice a transition would have left.
  await delay(30);

  assert.equal(pane(), 'attention');
  assert.equal(push.openNotices().open.length, 1);
  assert.equal(sent.length, 1);
});

test('one the owner saw in the terminal pushes nothing, and the pane reads 💬', async (t) => {
  const { host, n, sent, tmux, pane } = await hubAtWork(t);
  tmux.screens = [claudeScreen('2.1.357-permission-first')];

  assert.deepEqual(await n.onScriptNotify({ ...asks, viewed: true }), { pushed: false, reason: 'viewed' });
  await host.refresh();
  await delay(30);

  assert.equal(pane(), 'attention');
  assert.deepEqual(sent, []);
});

test('after a restart whose first look at the screen fails or shows it half drawn, the open notice stays and nothing is pushed', async (t) => {
  const menu = claudeScreen('2.1.357-permission-first');
  for (const [name, first] of [['the capture fails', null], ['the screen is half drawn', claudeScreen('2.1.337-after-turn')]] as const) {
    await t.test(name, async (t) => {
      const { n, push, restart, sent, tmux } = await hubAtWork(t);
      tmux.screens = [menu];
      await n.onScriptNotify(asks);
      const open = push.openNotices().open;
      assert.equal(open.length, 1);

      tmux.screens = [first, menu];
      const again = restart();
      await again.host.refresh();
      await again.host.refresh();
      // Past the wait of a closing push, and of the notice a transition would have left.
      await delay(30);

      assert.equal(again.pane(), 'attention');
      assert.deepEqual(again.push.openNotices().open, open);
      assert.equal(sent.length, 1);
    });
  }
});

/** A button of a menu the pane still shows that cannot answer it: the hub says why, and types nothing. */
async function assertRefusedSaying(error: string, agent: Agent, screen: string, key: string, fingerprint: string) {
  const typed: string[][] = [];
  await assert.rejects(press(agent, screen, key, fingerprint, typed), { message: error, status: 409 });
  assert.deepEqual(typed, []);
}

test('a button types nothing into an Antigravity question with its field open: the number would be written there', async () => {
  const menu = agyScreen('question-free-open');
  const { fingerprint } = (await agyPush(menu, 'question')).respond!;
  await assertRefusedSaying('El campo de respuesta está abierto en el agente: contesta allí', 'agy', menu, '1', fingerprint);
});

/** The captured Copilot CLI permission to run a command, without its second option: «1. Yes» and «2. No», with the cursor on «No». */
const copilotYesOrNo = () => edited(edited(copilotScreen('permission-command-on-no'), /^│ {3}2\. Yes, and don't.*\n/m, ''), '3. No, and tell', '2. No, and tell');
const onYes = (screen: string) => edited(edited(screen, '❯ 2. No', '  2. No'), '  1. Yes', '❯ 1. Yes');

test("a Copilot CLI permission is refused from its notice with the number of «No», and Enter once the screen shows the cursor on it", async () => {
  const onNo = copilotYesOrNo();
  let screen = onYes(onNo);
  const { fingerprint } = (await agentPush('copilot', screen, 'attention')).respond!;
  const typed: string[] = [];
  const run = async (args: string[]) => {
    if (args[0] === 'capture-pane') return screen;
    if (args[0] === 'display-message') return '';
    typed.push(args.slice(3).join(' '));
    // As Copilot CLI does with that number: it only takes the cursor there.
    if (args[3] === '2') screen = onNo;
    return '';
  };
  const host = { findPane: () => ({ pane: { id: '%1', state: 'attention', agent: 'copilot', agentMark: 'copilot' } }), exec: { run } };
  assert.equal(await respondToChoice(host as unknown as HostMonitor, '%1', '2', fingerprint, new TallWindows()), true);
  assert.deepEqual(typed, ['2', 'Enter']);
});

test('a button of «No» sends no note the owner left half written there', async () => {
  const written = copilotScreen('permission-command-no-typed');
  const { fingerprint } = (await agentPush('copilot', copilotScreen('permission-command-on-no'), 'attention')).respond!;
  await assertRefusedSaying('Hay algo escrito en el campo de respuesta del agente', 'copilot', written, '3', fingerprint);
});

test('a button on a Claude Code question with the cursor on its field takes it off before the number', async () => {
  let screen = claudeScreen('2.1.358-question-single-free-open');
  const menu = claudeScreen('2.1.358-question-single');
  const { fingerprint } = (await agentPush('claude', screen, 'question')).respond!;
  const typed: string[] = [];
  const run = async (args: string[]) => {
    if (args[0] === 'capture-pane') return screen;
    if (args[0] === 'display-message') return '';
    typed.push(args.slice(3).join(' '));
    if (args[3] === 'Up') screen = menu;
    return '';
  };
  const host = { findPane: () => ({ pane: { id: '%1', state: 'question', agent: 'claude', agentMark: 'claude' } }), exec: { run } };
  assert.equal(await respondToChoice(host as unknown as HostMonitor, '%1', '2', fingerprint, new TallWindows()), true);
  assert.deepEqual(typed, ['Up', '2']);
});

test("a Claude Code question's notice offers no button for the row to write in", async () => {
  const payload = await agentPush('claude', claudeScreen('2.1.358-question-single'), 'question');
  assert.deepEqual(payload.actions?.map((a) => a.title), ['1. PostgreSQL', '2. SQLite']);
});

test('a Claude Code question its pane shows only some options of offers no buttons', async () => {
  // Two of five in sight, as in a low pane.
  const cut = edited(claudeScreen('2.1.354-low-pane-question'), /^ +\+4 more options/m, '    2. Rewrite it from scratch\n\n  +3 more options');
  const payload = await agentPush('claude', cut, 'question');
  assert.equal(payload.actions, undefined);
  assert.equal(payload.respond, undefined);
  // The same two, once they are all there is above the row to write in.
  const whole = edited(cut, /^ +\+3 more options/m, '    3. Type something.');
  assert.equal((await agentPush('claude', whole, 'question')).actions?.length, 2);
});

for (const [agent, screen, question] of [
  // In Claude Code and Antigravity a digit would only tick its box.
  ['claude', claudeScreen('2.1.337-question-multi-checked'), '¿Qué frutas te gustan?'],
  ['claude', claudeScreen('2.1.358-question-dark-multiple-40'), 'Which extras?'],
  ['agy', agyScreen('question-multi-checked'), 'Question 2/2: ¿Qué frutas te gustan?'],
  // In Copilot CLI, Enter would send it with what is ticked.
  ['copilot', copilotScreen('question-multi-checked'), 'Cuéntame'],
] as const) {
  test(`the notice of a ${agent} question with several answers carries «${question}» and no buttons`, async () => {
    const { actions, respond, body } = await agentPush(agent, screen, 'question');
    assert.deepEqual({ actions, respond, body }, { actions: undefined, respond: undefined, body: question });
  });
}

test("a question's notice offers its wrapped options whole, and its button answers that menu", async () => {
  const screen = capture('2.1.358-question-light-second-40');
  const payload = await agentPush('claude', screen, 'question');
  assert.deepEqual(
    payload.actions?.map((a) => a.title),
    ['1. Keep the current layout and only move', '2. Rewrite packages/storefront/src/compo'],
  );
  // The button's reading of the pane is the notice's: the same menu.
  const host = fakeHost({ state: 'question', agent: 'claude', agentMark: 'claude' }, screen);
  const typed: string[][] = [];
  const read = host.exec.run;
  host.exec.run = (args: string[]) => (args[0] === 'capture-pane' ? read(args) : args[0] === 'display-message' ? Promise.resolve('') : (typed.push(args), Promise.resolve('')));
  assert.equal(await respondToChoice(host, '%1', '1', payload.respond!.fingerprint, new TallWindows()), true);
  assert.deepEqual(typed, [['send-keys', '-t', '%1', '1']]);
});

/** The machine of a `lowPane` whose Claude asks a question of four long options. */
function lowHost() {
  const { pane, exec } = lowPane(capture('2.1.358-question-tall-15'), capture('2.1.358-question-tall-200'));
  const host = fakeHost({ state: 'question', agent: 'claude', agentMark: 'claude' });
  return { pane, host: Object.assign(host, { exec }) };
}

test('a question too tall for its pane has answer buttons for all of it, and a button answers it with the window tall', async () => {
  const { pane, host } = lowHost();
  const windows = new TallWindows();
  const { push, sent } = fakePush();
  const n = new Notifier({ fallbackDelayMs: 4000 } as Config, new Map([['mac', host]]), push, new ConnectionRegistry(), windows);
  await n.onScriptNotify({ host: 'mac', pane: '%1', state: 'question', title: '🙋', message: '' });
  const { payload } = sent[0]!;
  assert.deepEqual(payload.actions?.map((a) => a.title), ['1. Por precio, de menor a mayor (Recomme', '4. Como está ahora']);
  assert.deepEqual([pane.resizes, pane.rows], [['200', '15'], 15]);

  assert.equal(await respondToChoice(host, '%1', '4', payload.respond!.fingerprint, windows), true);
  assert.deepEqual(pane.typed, ['4 at 200']);
  assert.deepEqual(pane.rows, 15);
});

test('a question too tall for a pane a terminal shows has no answer buttons, and one pressed late says where to answer', async () => {
  const { pane, host } = lowHost();
  pane.clients = 1;
  const { push, sent } = fakePush();
  const n = new Notifier({ fallbackDelayMs: 4000 } as Config, new Map([['mac', host]]), push, new ConnectionRegistry(), new TallWindows());
  await n.onScriptNotify({ host: 'mac', pane: '%1', state: 'question', title: '🙋', message: '' });
  assert.deepEqual([sent[0]!.payload.actions, pane.resizes], [undefined, []]);
  await assert.rejects(
    respondToChoice(host, '%1', '1', 'x', new TallWindows()),
    (err: Error) => err instanceof BoardError && err.message === 'La pregunta no cabe en la pantalla del agente, abierto en una terminal: contéstala allí',
  );
  assert.deepEqual(pane.typed, []);
});

// ---------------------------------------------------------------- agents opened by other agents (D11, D12)

const TESTS = { host: 'mac', space: 'api', windowName: 'tests', pane: '%2' };
const NOTICE = finishedNoticeText([TESTS]);

/** The kit's notice of a mark it has just set. */
async function kitSays(w: Family, machine: FakeMachine, pane: string, state: 'done' | 'question' | 'attention' = 'done', viewed?: boolean) {
  mark(w, machine, pane, state);
  const answer = await w.notifier.onScriptNotify({ host: machine.id, pane, state, message: 'Listo', viewed });
  await w.notices.idle();
  return answer;
}

/** The hub reads the mark in a pane, and no script reports it in time. */
async function hubReads(w: Family, machine: FakeMachine, pane: string, state: 'done' | 'question' = 'done') {
  const ctx = mark(w, machine, pane, state);
  const t = { ...ctx, from: 'busy' as const, to: state };
  w.notices.onTransition(t);
  w.notifier.onTransition(t);
  await delay(1);
  await new Promise(setImmediate);
  await w.notices.idle();
}

async function later(w: Family, ms: number) {
  w.now.t += ms;
  await w.notices.check();
}

const pushedTitles = (w: Family) => w.pushes.map((p) => p.title);

test("the kit's notice of an agent's finished turn tells the agent that opened it, and the log says so", async (t) => {
  await familyWorld(async (w) => {
    let answer: unknown;
    const log = await pushLog(t, async () => {
      answer = await kitSays(w, w.mac, '%2');
    });
    assert.deepEqual(answer, { pushed: false, reason: 'orchestrator' });
    assert.deepEqual(pasted(w, 'dev-box'), [NOTICE]);
    assert.deepEqual(w.pushes, []);
    assert.deepEqual(log, ['[push] ✅ tests [api] · Mac: no se envía, se ha avisado al agente que la abrió']);
  })();
});

test('a finished turn that only the reading of the pane sees tells the orchestrator too', familyWorld(async (w) => {
  await hubReads(w, w.mac, '%2');
  assert.deepEqual(pasted(w, 'dev-box'), [NOTICE]);
  assert.deepEqual(w.pushes, []);
}));

test('one turn reported by both ways, in either order, tells the orchestrator once and the owner never', async () => {
  await familyWorld(async (w) => {
    await kitSays(w, w.mac, '%2');
    await hubReads(w, w.mac, '%2');
    assert.deepEqual([pasted(w, 'dev-box'), w.pushes], [[NOTICE], []]);
  })();
  await familyWorld(async (w) => {
    await hubReads(w, w.mac, '%2');
    assert.deepEqual(await kitSays(w, w.mac, '%2'), { pushed: false, reason: 'orchestrator' });
    assert.deepEqual([pasted(w, 'dev-box'), w.pushes], [[NOTICE], []]);
  })();
});

test('one turn of an orchestrator that cannot be told, reported by both ways while it waits, is pushed once', familyWorld(async (w) => {
  w.devBox.pane('%3').screen = TYPED_BOX;
  await hubReads(w, w.mac, '%2');
  await kitSays(w, w.mac, '%2');
  await later(w, 10 * MINUTE);
  await later(w, MINUTE);
  // With the kit's words, not the lines of the screen.
  assert.deepEqual(w.pushes.map((p) => [p.title, p.body]), [['✅ tests [api] · Mac', 'Listo']]);
}));

test('the owner gets the push as always when the orchestrator is closed or its machine is not connected', async () => {
  for (const gone of [(w: Family) => delete w.devBox.spaces.shop.plan, (w: Family) => (w.devBox.status = 'error')])
    for (const path of [kitSays, hubReads])
      await familyWorld(async (w) => {
        gone(w);
        await path(w, w.mac, '%2');
        assert.deepEqual(pushedTitles(w), ['✅ tests [api] · Mac']);
      })();
});

test('muted, the orchestrator is still told; what goes back to the owner stays muted', async (t) => {
  await familyWorld(async (w) => {
    w.quiet = 'muted';
    await kitSays(w, w.mac, '%2');
    assert.deepEqual(pasted(w, 'dev-box'), [NOTICE]);
    w.devBox.pane('%3').screen = TYPED_BOX;
    await kitSays(w, w.mac, '%6');
    const log = await pushLog(t, () => later(w, 10 * MINUTE));
    assert.deepEqual(w.pushes, []);
    assert.ok(log.some((l) => /api.*no se envía, las notificaciones están silenciadas/.test(l)), log.join('\n'));
  })();
});

test('a finished turn the owner saw at the terminal is still told to the orchestrator', familyWorld(async (w) => {
  assert.deepEqual(await kitSays(w, w.mac, '%2', 'done', true), { pushed: false, reason: 'viewed' });
  assert.deepEqual(pasted(w, 'dev-box'), [NOTICE]);
  assert.deepEqual(w.pushes, []);
}));

test('a question, a permission and a failure of an agent reach the owner as always, and no notice goes to the orchestrator', async () => {
  for (const state of ['question', 'attention'] as const)
    await familyWorld(async (w) => {
      // With the menu on screen, the push does not wait for it.
      w.mac.pane('%2').screen = PERMISSION;
      assert.deepEqual(await kitSays(w, w.mac, '%2', state), { pushed: true });
      assert.equal(w.pushes.length, 1);
      assert.deepEqual(pasted(w, 'dev-box'), []);
    })();
  await familyWorld(async (w) => {
    w.mac.pane('%2').screen = PERMISSION;
    await hubReads(w, w.mac, '%2', 'question');
    assert.equal(w.pushes.length, 1);
    assert.deepEqual(pasted(w, 'dev-box'), []);
  })();
});

test("an orchestrator's push waits for its agents, is said in the log and leaves a minute after they stop", async (t) => {
  for (const path of [kitSays, hubReads])
    await familyWorld(async (w) => {
      mark(w, w.mac, '%2', 'busy');
      mark(w, w.mac, '%6', 'busy');
      const log = await pushLog(t, async () => void (await path(w, w.devBox, '%3')));
      assert.deepEqual(w.pushes, []);
      assert.deepEqual(log, ['[push] ✅ plan [shop] · Dev box: no se envía, los agentes que abrió siguen trabajando']);
      mark(w, w.mac, '%2', 'idle');
      mark(w, w.mac, '%6', 'idle');
      await later(w, 2000);
      await later(w, MINUTE);
      assert.deepEqual(pushedTitles(w), ['✅ plan [shop] · Dev box']);
    })();
});

test('a held push is not sent if you have the pane open in the web by then', familyWorld(async (w) => {
  mark(w, w.mac, '%2', 'busy');
  await kitSays(w, w.devBox, '%3');
  const tab = w.conns.add({});
  w.conns.update(tab.id, { visible: true, view: { host: 'dev-box', window: w.devBox.snapshot.sessions[0].windows[0].id, pane: '%3' } });
  mark(w, w.mac, '%2', 'idle');
  await later(w, 2000);
  await later(w, MINUTE);
  assert.deepEqual(w.pushes, []);
}));

test('an agent nobody opened and that opened none pushes as always', familyWorld(async (w) => {
  card(w, 'docs', w.devBox, '%4');
  assert.deepEqual(await kitSays(w, w.devBox, '%4'), { pushed: true });
  assert.deepEqual(pushedTitles(w), ['✅ docs [shop] · Dev box']);
}));
