import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { paneKey } from '../../shared/board.js';
import type { BoardTask, TaskColumn, TaskQuestion, TaskQuestionsResponse } from '../../shared/types.js';
import { shq } from './exec.js';
import { NOTIFY_TOKEN, startHub, type TestHub } from './fixtures/hub.js';

// The routes of the board that read a task's question, answer it and write to its agent, against
// a listening hub over a tmux server of the test's own, whose panes run fixtures/fake-claude.mjs.

/** The tmux of this machine, if it has one: without it, these tests are skipped. */
function findTmux(): string | null {
  try {
    return execFileSync('/bin/sh', ['-c', 'command -v tmux'], { encoding: 'utf8' }).trim() || null;
  } catch {
    return null;
  }
}

const realTmux = findTmux();
/** The questions of fake-claude's `pages`. */
const PAGES = [
  { header: 'Base', text: '¿Qué base de datos?', options: ['PostgreSQL', 'SQLite'], multiple: false },
  { header: 'Frutas', text: '¿Qué frutas te gustan?', options: ['Manzana', 'Plátano', 'Fresa'], multiple: true },
  { header: 'Sitio', text: '¿Dónde se aloja?', options: ['Nube', 'Local'], multiple: false },
];
/** Questions as the kit publishes them: one line of JSON in ASCII. */
const published = (questions: unknown[]) =>
  JSON.stringify({ at: 1767225600, questions }).replace(/[^\x00-\x7e]/g, (c) => `${String.fromCharCode(92)}u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
const skip = !realTmux && 'no tmux';
const AGENT = fileURLToPath(new URL('./fixtures/fake-claude.mjs', import.meta.url));

interface Pane {
  mode: 'single' | 'multi' | 'box' | 'low' | 'pages';
  /** The height of its window, when not 30 rows. */
  rows?: number;
  /** The kit's state icon. */
  icon: string;
  /** The draft of its box, or how long its field takes to show a paste. */
  extra?: string;
  column?: TaskColumn;
  /** The agent its process is named after, when not Claude Code. */
  agent?: 'copilot';
  /** Its task was launched on a tmux server the machine no longer runs. */
  restarted?: boolean;
  /** No task: the agent the owner opened by hand, which the hub gives a session. */
  own?: boolean;
  /** Its window has a second pane beside it, with another agent: at work at its box, unless `beside` says otherwise. */
  split?: boolean;
  beside?: { mode: Pane['mode']; icon: string };
}

const PANES = {
  option: { mode: 'single', icon: '🙋' },
  free: { mode: 'single', icon: '🙋' },
  // Several questions at once, which the kit publishes in the pane's option.
  paged: { mode: 'pages', icon: '🙋' },
  halfway: { mode: 'pages', icon: '🙋' },
  taken: { mode: 'pages', icon: '🙋', extra: '1500' },
  wordy: { mode: 'pages', icon: '🙋' },
  several: { mode: 'multi', icon: '🙋' },
  changed: { mode: 'single', icon: '🙋' },
  slow: { mode: 'single', icon: '🙋', extra: '1500' },
  working: { mode: 'box', icon: '🔨' },
  idle: { mode: 'box', icon: '🤖' },
  draft: { mode: 'box', icon: '🤖', extra: 'revisa el' },
  copying: { mode: 'box', icon: '🤖' },
  done: { mode: 'box', icon: '✅', column: 'done' },
  boxless: { mode: 'single', icon: '🤖' },
  restarted: { mode: 'single', icon: '🙋', restarted: true },
  scrolled: { mode: 'single', icon: '🙋' },
  // As after a refused permission: still marked, its box drawn and no menu.
  refused: { mode: 'box', icon: '💬' },
  // Marked by a test after the hub's only poll.
  marked: { mode: 'box', icon: '🤖' },
  bang: { mode: 'box', icon: '🤖', agent: 'copilot' },
  // As a phone's keyboard leaves a window: too low for its question.
  low: { mode: 'low', icon: '🙋', rows: 15 },
  own: { mode: 'single', icon: '🙋', own: true, split: true },
  two: { mode: 'single', icon: '🙋', split: true, beside: { mode: 'single', icon: '🙋' } },
  both: { mode: 'single', icon: '🙋', own: true, split: true, beside: { mode: 'single', icon: '🙋' } },
  // Its second agent's permission was refused: still marked, its box drawn and no menu.
  mixed: { mode: 'single', icon: '🙋', own: true, split: true, beside: { mode: 'box', icon: '💬' } },
} satisfies Record<string, Pane>;
type Name = keyof typeof PANES;

// In /tmp and not in $TMPDIR: a tmux socket path holds about 100 characters.
const dir = realTmux ? mkdtempSync('/tmp/twb-replies-') : '';
const socket = join(dir, 's');
/** Every call the hub makes to tmux. */
const calls = join(dir, 'calls');
let hub: TestHub;
const paneIds = {} as Record<Name, string>;
/** The other panes of the split windows: their agent's, and their shell's. */
const asides = {} as Record<'own' | 'two' | 'both' | 'mixed', string>;
let shell = '';
/** The ids the hub gave the sessions, by the name of their window's tmux session. */
const sessions: Record<string, string> = {};

/** The test's own server: never the developer's, and never their ~/.tmux.conf. */
const tmux = (...args: string[]) =>
  execFileSync(realTmux!, ['-u', '-S', socket, '-f', '/dev/null', ...args], { encoding: 'utf8', env: { PATH: process.env.PATH, HOME: dir, LANG: 'C.UTF-8' } });
const results = (name: Name) => join(dir, `${name}.jsonl`);
const asideResults = (name: Name) => join(dir, `${name}-aside.jsonl`);
/** What the questions route says of an agent of a task, or of the session the hub wrote for its window. */
const key = (name: Name, pane: string = paneIds[name]) => paneKey(sessions[name] ?? name, pane);
const asideKey = (name: keyof typeof asides) => key(name, asides[name]);
/** What the pane's program was given. */
const given = (name: Name): unknown[] =>
  existsSync(results(name))
    ? readFileSync(results(name), 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line) as unknown)
    : [];
const screen = (name: Name) => tmux('capture-pane', '-p', '-J', '-t', paneIds[name]);
const hubCalls = () => readFileSync(calls, 'utf8').split('\n').filter(Boolean);
const typed = () => hubCalls().filter((line) => /\b(send-keys|load-buffer|paste-buffer)\b/.test(line));
/** The readings of a pane's screen, not the looks that wait for it to be drawn. */
const captures = (name: Name) => hubCalls().filter((line) => line.includes('capture-pane -p -e -J') && line.endsWith(`-t ${paneIds[name]}`)).length;
/** The heights the hub asked the window of a pane to have. */
const resizes = (name: Name) => {
  const window = tmux('display-message', '-p', '-t', paneIds[name], '#{window_id}').trim();
  return [...hubCalls().join('\n').matchAll(/resize-window -t (@\d+) -y (\d+)/g)].filter((m) => m[1] === window).map((m) => Number(m[2]));
};
const size = (name: Name) => tmux('display-message', '-p', '-t', paneIds[name], '#{window_width}x#{window_height}').trim();

async function until(what: () => boolean | Promise<boolean>, message: string): Promise<void> {
  for (let i = 0; i < 100; i++) {
    if (await what()) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  assert.fail(message);
}

before(async () => {
  if (!realTmux) return;
  const tasks: BoardTask[] = [];
  const agent = (pane: Pane, mode: string, file: string) => [process.execPath, `--title=${pane.agent ?? 'claude'}`, AGENT, mode, file, pane.extra ?? ''].map(shq).join(' ');
  for (const [name, pane] of Object.entries(PANES) as [Name, Pane][]) {
    const command = agent(pane, pane.mode, results(name));
    const [id, window] = tmux('new-session', '-d', '-P', '-F', '#{pane_id} #{window_id}', '-s', name, '-x', pane.split ? '220' : '100', '-y', String(pane.rows ?? 30), command).trim().split(' ') as [string, string];
    // Its size is the one a client left it, not one the owner fixed.
    tmux('set-option', '-wu', '-t', id, 'window-size');
    paneIds[name] = id;
    tmux('set-option', '-p', '-t', id, '@pane_icon', pane.icon);
    if (pane.mode === 'pages') tmux('set-option', '-p', '-t', id, '@agent_questions', published(PAGES));
    // Another question's list, left in the pane: it is not what its screen shows.
    if (name === 'changed') tmux('set-option', '-p', '-t', id, '@agent_questions', published([{ ...PAGES[0], text: '¿Qué motor?' }, PAGES[2]]));
    if (pane.split) {
      const split = name as keyof typeof asides;
      const beside = pane.beside ?? { mode: 'box', icon: '🤖' };
      asides[split] = tmux('split-window', '-d', '-h', '-l', '110', '-P', '-F', '#{pane_id}', '-t', id, agent(pane, beside.mode, asideResults(name))).trim();
      tmux('set-option', '-p', '-t', asides[split], '@pane_icon', beside.icon);
      if (split === 'own') shell = tmux('split-window', '-d', '-v', '-l', '5', '-P', '-F', '#{pane_id}', '-t', asides.own, 'sleep 1000').trim();
    }
    if (pane.own) continue;
    const serverPid = Number(tmux('display-message', '-p', '#{pid}'));
    tasks.push({
      id: name,
      origin: { kind: 'own', title: name },
      host: 'linux-box',
      target: { folder: '~/shop' },
      prompt: name,
      skipPermissions: false,
      agent: pane.agent ?? 'claude',
      column: pane.column ?? 'doing',
      addedAt: 1,
      doingAt: 2,
      ...(pane.column === 'done' ? { doneAt: Date.now() } : {}),
      window: { session: name, space: name, window, windowName: name, pane: id, serverPid: pane.restarted ? serverPid + 1 : serverPid },
      windowSeen: true,
      warnings: [],
      // As the hub left it when its mark had outlived what was asked: it asks again under the same one.
      ...(name === 'changed' ? { unasked: [id] } : {}),
    });
  }
  for (const name of Object.keys(PANES) as Name[]) await until(() => /auto mode on|esc to cancel/.test(screen(name)), `${name} never drew its screen`);
  for (const id of Object.values(asides)) await until(() => /auto mode on|esc to cancel/.test(tmux('capture-pane', '-p', '-J', '-t', id)), `${id} never drew its screen`);
  tmux('copy-mode', '-t', paneIds.copying);
  const wrapper = join(dir, 'tmux');
  writeFileSync(wrapper, `#!/bin/sh\nunset TMUX TMUX_PANE\necho "$*" >> ${calls}\nexec ${realTmux} -S ${socket} -f /dev/null "$@"\n`, { mode: 0o755 });
  writeFileSync(calls, '');
  // One poll, at the start: what the hub captures afterwards is the routes' own.
  hub = await startHub({ tasks: { limits: {}, paused: true } }, { tmux: wrapper, tasks, pollIntervalMs: 600_000 });
  // Until the hub has its reading, which gives those windows their sessions' tasks: the routes answer
  // from the last one. A poll may come late or cut short, so each look asks for another: a turn
  // marked as seen makes one, and changes nothing where no turn has finished.
  await until(async () => {
    await request('/api/tasks/idle/seen', {});
    for (const task of (await request('/api/tasks')).body as BoardTask[]) if (task.origin.kind === 'session') sessions[task.window!.space] = task.id;
    return ['own', 'restarted', 'both', 'mixed'].every((name) => sessions[name]);
  }, 'the hub never read its machine');
  writeFileSync(calls, '');
});

after(async () => {
  await hub?.stop();
  if (!realTmux) return;
  try {
    tmux('kill-server');
  } catch {
    // Already gone.
  }
  rmSync(dir, { recursive: true, force: true });
});

/** As the panel sends them: from the hub's own origin. */
async function request(path: string, body?: unknown, headers: Record<string, string> = {}): Promise<{ status: number; body: unknown }> {
  const res = await fetch(`${hub.url}${path}`, {
    ...(body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }),
    headers: { ...(body === undefined ? {} : { 'content-type': 'application/json' }), origin: hub.url, ...headers },
  });
  return { status: res.status, body: await res.json() };
}
/** A body as the panel sends it, with the pane it shows: the task's own, unless the body names one. */
const withPane = (id: string, body: object) => ({ pane: paneIds[id as Name] ?? paneIds.idle, ...body });
const answer = (id: string, body: object) => request(`/api/tasks/${id}/answer`, withPane(id, body));
const message = (id: string, body: object) => request(`/api/tasks/${id}/message`, withPane(id, body));
const answerAll = (id: string, body: object) => request(`/api/tasks/${id}/answers`, withPane(id, body));
/** A key the owner presses in the window. */
const press = (name: Name, key: string) => tmux('send-keys', '-t', paneIds[name], key);
/** The same for a session, whose pane is one of its window's. */
const toSession = (to: 'answer' | 'message', name: string, pane: string, body: object) => request(`/api/tasks/${sessions[name]}/${to}`, { pane, ...body });
const read = async () => (await request('/api/tasks/questions')).body as TaskQuestionsResponse;
const questions = async () => (await read()).questions;
/**
 * The questions as two devices that ask together get them. Both requests go in one write, so the hub
 * has them at once however loaded the machine is: two fetches can land further apart than a reading is kept.
 */
async function together(): Promise<[TaskQuestionsResponse, TaskQuestionsResponse]> {
  const { hostname, port, host } = new URL(hub.url);
  const ask = (connection: string) => `GET /api/tasks/questions HTTP/1.1\r\nHost: ${host}\r\nOrigin: ${hub.url}\r\nConnection: ${connection}\r\n\r\n`;
  const socket = connect(Number(port), hostname);
  socket.write(ask('keep-alive') + ask('close'));
  const chunks: Buffer[] = [];
  for await (const chunk of socket) chunks.push(chunk as Buffer);
  let rest = Buffer.concat(chunks);
  const next = () => {
    const start = rest.indexOf('\r\n\r\n') + 4;
    const head = rest.subarray(0, start).toString();
    assert.match(head, /^HTTP\/1\.1 200 /);
    const end = start + Number(/content-length: (\d+)/i.exec(head)![1]);
    const body = rest.subarray(start, end).toString();
    rest = rest.subarray(end);
    return JSON.parse(body) as TaskQuestionsResponse;
  };
  return [next(), next()];
}
/** The panes (paneKey) whose mark asks nothing any more, as the board's tasks say. */
const unasked = async () => ((await request('/api/tasks')).body as BoardTask[]).flatMap((t) => (t.unasked ?? []).map((pane) => paneKey(t.id, pane)));
/** The question the card of a task shows. */
async function question(name: Name): Promise<TaskQuestion> {
  const found = (await questions())[key(name)];
  assert.ok(found, `no question for ${name}`);
  return found;
}

test('the questions of the tasks that wait are read, one capture for the devices that ask together, and no other pane', { skip }, async () => {
  writeFileSync(calls, '');
  const [first, second] = (await together()).map((r) => r.questions) as [TaskQuestionsResponse['questions'], TaskQuestionsResponse['questions']];
  // `own`, `both` and `mixed` have no task and `restarted` one of another server: their windows have a
  // session, whose every agent that waits is read. A launched task's window is read in its own pane only.
  const tasks: Name[] = ['changed', 'free', 'halfway', 'low', 'option', 'paged', 'scrolled', 'several', 'slow', 'taken', 'two', 'wordy'];
  const written: Name[] = ['own', 'restarted', 'both', 'mixed'];
  assert.deepEqual(Object.keys(first).sort(), [...tasks, ...written].map((name) => key(name)).concat(asideKey('both')).sort());
  assert.deepEqual(second, first);
  assert.deepEqual(
    { ...first[key('option')], fingerprint: '' },
    { fingerprint: '', pane: paneIds.option, kind: 'question', text: '¿Qué base de datos?', options: [{ key: '1', label: 'PostgreSQL' }, { key: '2', label: 'SQLite' }], multiple: false, freeText: true },
  );
  assert.deepEqual(first[key('several')]?.options.map((o) => o.checked), [false, true, false]);
  // One reading for both: the pane as it is, once more right before the resize, and with its window tall.
  assert.deepEqual([captures('option'), resizes('option')], [3, [200, 30]]);
  assert.deepEqual([captures('working'), captures('idle'), captures('draft'), captures('done')], [0, 0, 0, 0]);
});

test('several questions asked at once are read as pages, with one capture of their pane and nothing typed', { skip }, async () => {
  writeFileSync(calls, '');
  const found = await questions();
  const { pages, ...asked } = found[key('paged')]!;
  assert.deepEqual([asked.kind, asked.text], ['question', '¿Qué base de datos?']);
  assert.deepEqual({ ...pages!, fingerprint: '' }, {
    fingerprint: '',
    at: 0,
    pages: PAGES.map(({ options, ...page }) => ({ ...page, options: options.map((label, i) => ({ key: String(i + 1), label })), freeText: true })),
  });
  // The list of a pane that shows another question gives nothing.
  assert.equal(found[key('changed')]?.pages, undefined);
  assert.deepEqual(typed(), []);
});

test('the pages are answered together from whichever the window shows, those answered there left as they are', { skip }, async () => {
  const fingerprint = (await question('paged')).pages!.fingerprint;
  // The owner answers the last question in the window, which leaves it on the step that confirms them.
  press('paged', 'Right');
  press('paged', 'Right');
  press('paged', '1');
  await until(() => screen('paged').includes('Submit answers'), 'the step that confirms them never showed');
  const sent = await answerAll('paged', { fingerprint, answers: [{ options: ['2'] }, { options: ['1', '3'], text: 'y kiwi' }, null] });
  assert.deepEqual(sent, { status: 200, body: { ok: true } });
  await until(() => given('paged').length > 0, 'the answers never arrived');
  assert.deepEqual(given('paged'), [{ answers: [['SQLite'], ['Manzana', 'Fresa', 'y kiwi'], ['Nube']] }]);
});

test('a page with no answer stops them all with its number, nothing is confirmed, and they can be sent again', { skip }, async () => {
  const fingerprint = (await question('halfway')).pages!.fingerprint;
  const answers = [{ options: ['1'] }, null, { options: ['2'] }];
  const stopped = await answerAll('halfway', { fingerprint, answers });
  const error = 'La pregunta 2 no tiene respuesta. Contéstala, o pulsa «Enviar» otra vez para enviarla así';
  assert.deepEqual(stopped, { status: 409, body: { error, page: 1, unanswered: true } });
  assert.deepEqual(given('halfway'), []);
  const again = await answerAll('halfway', { fingerprint, answers: [answers[0], { unanswered: 'keep' }, answers[2]] });
  assert.deepEqual(again, { status: 200, body: { ok: true } });
  await until(() => given('halfway').length > 0, 'the answers never arrived');
  assert.deepEqual(given('halfway'), [{ answers: [['PostgreSQL'], [], ['Local']] }]);
});

test('a text its field shows only the end of is sent again after a stop', { skip }, async () => {
  const fingerprint = (await question('wordy')).pages!.fingerprint;
  const text = `${'una base que aguante los informes; '.repeat(4)}y sus copias`;
  const stopped = await answerAll('wordy', { fingerprint, answers: [{ text }, null, { options: ['2'] }] });
  assert.equal(stopped.status, 409);
  // Refused for what the window has written: the card is not told it may send that page without an answer.
  const other = await answerAll('wordy', { fingerprint, answers: [{ text: 'Otra' }, { options: ['1'] }, { options: ['2'] }] });
  assert.deepEqual(other, { status: 409, body: { error: 'Hay algo escrito en el campo de respuesta del agente', page: 0 } });
  const again = await answerAll('wordy', { fingerprint, answers: [{ text }, { options: ['1'] }, { options: ['2'] }] });
  assert.deepEqual(again, { status: 200, body: { ok: true } });
  await until(() => given('wordy').length > 0, 'the answers never arrived');
  assert.deepEqual(given('wordy'), [{ answers: [[text], ['Manzana'], ['Local']] }]);
});

test('the pane is locked while its pages are answered, and a wrong request types nothing', { skip }, async () => {
  const fingerprint = (await question('taken')).pages!.fingerprint;
  writeFileSync(calls, '');
  const answers = [{ text: 'MariaDB' }, { options: ['1'] }, { options: ['1'] }];
  for (const [body, status] of [
    [{ fingerprint, answers: answers.slice(0, 2) }, 400],
    [{ fingerprint, answers: [...answers.slice(0, 2), { options: ['9'] }] }, 400],
    [{ fingerprint, answers: [...answers.slice(0, 2), { options: ['1', '2'] }] }, 400],
    [{ fingerprint, answers: [...answers.slice(0, 2), {}] }, 400],
    [{ fingerprint, answers: [...answers.slice(0, 2), { options: 'x' }] }, 400],
    [{ fingerprint, answers: [...answers.slice(0, 2), 'Nube'] }, 400],
    [{ fingerprint, answers: [...answers.slice(0, 2), { unanswered: 'no' }] }, 400],
    [{ fingerprint, answers: [...answers.slice(0, 2), { unanswered: 'keep', options: ['1'] }] }, 400],
    [{ fingerprint, answers: [{ unanswered: 'keep' }, { unanswered: 'clear' }, { unanswered: 'keep' }] }, 400],
    [{ fingerprint }, 400],
    [{ answers }, 400],
    [{ fingerprint: 'otra', answers }, 409],
  ] as const) {
    assert.equal((await answerAll('taken', body)).status, status, JSON.stringify(body));
  }
  assert.equal((await request('/api/tasks/taken/answers', withPane('taken', { fingerprint, answers }), { authorization: `Bearer ${hub.token}` })).status, 401);
  assert.deepEqual(typed(), []);

  // Its field takes a while to show what is pasted: the second request finds it being typed into.
  const first = answerAll('taken', { fingerprint, answers });
  await until(() => typed().length > 0, 'the first request never typed');
  assert.deepEqual(await answerAll('taken', { fingerprint, answers }), { status: 409, body: { error: 'Ya se está enviando algo a ese agente' } });
  assert.deepEqual(await first, { status: 200, body: { ok: true } });
  await until(() => given('taken').length > 0, 'the answers never arrived');
  assert.deepEqual(given('taken'), [{ answers: [['MariaDB'], ['Manzana'], ['Nube']] }]);
});

test('an access token and an agent token are refused on every route, and nothing is typed', { skip }, async () => {
  const { fingerprint } = await question('option');
  writeFileSync(calls, '');
  for (const token of [hub.token, hub.agentToken]) {
    const headers = { authorization: `Bearer ${token}` };
    assert.equal((await request('/api/tasks/questions', undefined, headers)).status, 401);
    assert.equal((await request('/api/tasks/option/answer', { fingerprint, options: ['2'] }, headers)).status, 401);
    assert.equal((await request('/api/tasks/idle/message', { text: 'hola' }, headers)).status, 401);
  }
  assert.deepEqual(typed(), []);
});

test('an option, a free answer and several answers with a text reach the agent', { skip }, async () => {
  const option = await answer('option', { fingerprint: (await question('option')).fingerprint, options: ['2'] });
  assert.deepEqual(option, { status: 200, body: { ok: true } });
  await until(() => given('option').length > 0, 'the option never arrived');
  assert.deepEqual(given('option'), [{ option: 'SQLite' }]);

  const free = await answer('free', { fingerprint: (await question('free')).fingerprint, text: '  MariaDB 3, como en producción\ny con réplica  ' });
  assert.deepEqual(free, { status: 200, body: { ok: true } });
  await until(() => given('free').length > 0, 'the free answer never arrived');
  assert.deepEqual(given('free'), [{ text: 'MariaDB 3, como en producción\ny con réplica' }]);

  const several = await answer('several', { fingerprint: (await question('several')).fingerprint, options: ['1', '3'], text: 'y kiwi' });
  assert.deepEqual(several, { status: 200, body: { ok: true } });
  await until(() => given('several').length > 0, 'the answers never arrived');
  assert.deepEqual(given('several'), [{ options: ['Manzana', 'Fresa'], text: 'y kiwi' }]);
});

test('a question too tall for its pane is read whole and answered, and its window has its size again', { skip }, async () => {
  const asked = await question('low');
  assert.deepEqual(asked.options.map((o) => o.label), ['PostgreSQL', 'SQLite']);
  assert.equal(size('low'), '100x15');
  // That it is not made tall again while its screen is the same is tested in answers.test.ts, on a
  // clock of its own: here a look that comes late takes the reading anew, as one nobody watched.

  assert.deepEqual(await answer('low', { fingerprint: asked.fingerprint, options: ['2'] }), { status: 200, body: { ok: true } });
  await until(() => given('low').length > 0, 'the option never arrived');
  assert.deepEqual(given('low'), [{ option: 'SQLite' }]);
  assert.equal(size('low'), '100x15');
});

test('an answer to a question the pane no longer shows types nothing', { skip }, async () => {
  writeFileSync(calls, '');
  const res = await answer('changed', { fingerprint: 'otra', options: ['1'] });
  assert.deepEqual(res, { status: 409, body: { error: 'La pregunta ya no está' } });
  assert.deepEqual(typed(), []);
});

test('an answer with a body of another shape, for no task or for one in Done is refused', { skip }, async () => {
  writeFileSync(calls, '');
  for (const body of [{}, { fingerprint: 1, options: ['1'] }, { fingerprint: 'x', options: '1' }, { fingerprint: 'x', options: [1] }, { fingerprint: 'x', text: 5 }])
    assert.deepEqual(await answer('changed', body), { status: 400, body: { error: 'petición inválida' } }, JSON.stringify(body));
  assert.deepEqual(await answer('changed', { fingerprint: 'x', text: 'a'.repeat(10_001) }), { status: 400, body: { error: 'El texto no puede pasar de 10.000 caracteres' } });
  assert.deepEqual(await answer('nada', { fingerprint: 'x', options: ['1'] }), { status: 404, body: { error: 'Esa tarea ya no está en el tablero' } });
  assert.deepEqual(await answer('done', { fingerprint: 'x', options: ['1'] }), { status: 409, body: { error: 'La tarea no está en marcha' } });
  assert.deepEqual(typed(), []);
});

test('a pane scrolled back in copy mode gets no answer, from the board or from a notification button', { skip }, async () => {
  const { fingerprint } = await question('scrolled');
  // After the hub's only poll: it has to look at the pane again to know.
  tmux('copy-mode', '-t', paneIds.scrolled);
  writeFileSync(calls, '');
  const error = 'El agente está en modo copia: no puede recibirlo ahora';
  assert.deepEqual(await request('/api/respond', { host: 'linux-box', pane: paneIds.scrolled, key: '2', fingerprint }), { status: 409, body: { ok: false, error } });
  assert.deepEqual(await answer('scrolled', { fingerprint, options: ['2'] }), { status: 409, body: { error } });
  assert.deepEqual(typed(), []);
});

test('the question of a session says its pane and is answered there, and a text reaches another agent of its window', { skip }, async () => {
  const asked = (await questions())[key('own')];
  assert.equal(asked?.pane, paneIds.own);
  assert.deepEqual(await toSession('answer', 'own', paneIds.own, { fingerprint: asked!.fingerprint, options: ['2'] }), { status: 200, body: { ok: true } });
  await until(() => given('own').length > 0, 'the option never arrived');
  assert.deepEqual(given('own'), [{ option: 'SQLite' }]);
  assert.deepEqual(await toSession('message', 'own', asides.own, { text: 'revisa el README' }), { status: 200, body: { ok: true } });
  const aside = asideResults('own');
  await until(() => existsSync(aside), 'the text never arrived');
  assert.deepEqual(JSON.parse(readFileSync(aside, 'utf8')), { sent: 'revisa el README' });
});

test("both agents of a session's window are asked, and each is answered in its own pane", { skip }, async () => {
  const read = await questions();
  const beside = read[asideKey('both')];
  assert.equal(beside?.pane, asides.both);
  assert.equal(read[key('both')]?.pane, paneIds.both);
  assert.deepEqual(await toSession('answer', 'both', asides.both, { fingerprint: beside!.fingerprint, options: ['2'] }), { status: 200, body: { ok: true } });
  await until(() => existsSync(asideResults('both')), 'the option never arrived');
  assert.deepEqual(JSON.parse(readFileSync(asideResults('both'), 'utf8')), { option: 'SQLite' });
  assert.deepEqual(given('both'), []);
});

test('an agent beside the one that asks whose mark asks nothing is told apart by its pane', { skip }, async () => {
  const found = await settled(asideKey('mixed'));
  assert.equal(found.questions[key('mixed')]?.pane, paneIds.mixed);
  assert.equal(found.questions[asideKey('mixed')], null);
  assert.ok((await unasked()).includes(asideKey('mixed')));
  assert.ok(!(await unasked()).includes(key('mixed')));
});

test('a pane of another window, with no agent or that is not the launched task\'s is refused, and nothing is typed', { skip }, async () => {
  writeFileSync(calls, '');
  const gone = { status: 409, body: { error: 'El agente de la tarea ya no está en ese panel' } };
  for (const pane of [paneIds.idle, shell, '%999']) {
    assert.deepEqual(await toSession('message', 'own', pane, { text: 'hola' }), gone, pane);
    assert.deepEqual(await toSession('answer', 'own', pane, { fingerprint: 'x', options: ['1'] }), gone, pane);
  }
  assert.deepEqual(await message('idle', { pane: paneIds.working, text: 'hola' }), gone);
  assert.deepEqual(await message('two', { pane: asides.two, text: 'hola' }), gone);
  assert.deepEqual(await answer('two', { pane: asides.two, fingerprint: 'x', options: ['1'] }), gone);
  const bad = { status: 400, body: { error: 'petición inválida' } };
  for (const pane of [undefined, 1, '1', '%1; kill-server', '']) {
    assert.deepEqual(await message('idle', { pane, text: 'hola' }), bad, String(pane));
    assert.deepEqual(await answer('idle', { pane, fingerprint: 'x', options: ['1'] }), bad, String(pane));
  }
  assert.deepEqual(typed(), []);
});

test('the task-done notice an older kit still sends changes nothing, and a malformed one is refused', { skip }, async () => {
  const before = (await request('/api/tasks')).body;
  const kit = { authorization: `Bearer ${NOTIFY_TOKEN}` };
  const notice = (body: object) => request('/api/notify', { state: 'task-done', ...body }, kit);
  // The pane of a launched task in Doing, and the one of a session.
  for (const pane of [paneIds.idle, paneIds.own]) assert.deepEqual(await notice({ host: 'linux-box', pane }), { status: 200, body: { done: false } }, pane);
  const refused = { status: 400, body: { error: 'faltan host o pane' } };
  for (const bad of [{ pane: paneIds.idle }, { host: 'linux-box' }, { host: 'linux-box', pane: '1' }]) assert.deepEqual(await notice(bad), refused, JSON.stringify(bad));
  assert.deepEqual((await request('/api/tasks')).body, before);
});

test('after its tmux server was replaced, nothing is typed in the pane that has the same id', { skip }, async () => {
  writeFileSync(calls, '');
  const gone = { status: 409, body: { error: 'El agente de la tarea ya no está' } };
  assert.deepEqual(await answer('restarted', { fingerprint: 'x', options: ['1'] }), gone);
  assert.deepEqual(await message('restarted', { text: 'hola' }), gone);
  assert.deepEqual(typed(), []);
});

test('while an answer is being typed, its window takes no other answer, notification button or text', { skip }, async () => {
  const { fingerprint } = await question('slow');
  writeFileSync(calls, '');
  const first = answer('slow', { fingerprint, text: 'MariaDB' });
  await until(() => typed().some((line) => line.includes('paste-buffer')), 'the first answer never pasted');
  const busy = 'Ya se está enviando algo a ese agente';
  assert.deepEqual(await answer('slow', { fingerprint, options: ['1'] }), { status: 409, body: { error: busy } });
  assert.deepEqual(await message('slow', { text: 'hola' }), { status: 409, body: { error: busy } });
  assert.deepEqual(await request('/api/respond', { host: 'linux-box', pane: paneIds.slow, key: '1', fingerprint }), {
    status: 409,
    body: { ok: false, error: 'ya se está enviando algo a ese agente' },
  });
  assert.deepEqual(await first, { status: 200, body: { ok: true } });
  await until(() => given('slow').length > 0, 'the answer never arrived');
  assert.deepEqual(given('slow'), [{ text: 'MariaDB' }]);
});

test('a text reaches an empty box as written, whether its agent works or waits', { skip }, async () => {
  for (const name of ['idle', 'working'] as const) {
    assert.deepEqual(await message(name, { text: 'Usa pnpm, no npm\ny súbelo' }), { status: 200, body: { ok: true } });
    await until(() => given(name).length > 0, `the text never reached ${name}`);
    assert.deepEqual(given(name), [{ sent: 'Usa pnpm, no npm\ny súbelo' }]);
  }
});

test('a text is not typed over a draft, in copy mode, on a question, out of Doing or past 10,000 characters', { skip }, async () => {
  writeFileSync(calls, '');
  const refused = async (id: string, body: object, status: number, error: string) => assert.deepEqual(await message(id, body), { status, body: { error } }, id);
  await refused('draft', { text: 'hola' }, 409, 'Hay algo escrito en su cuadro de texto');
  await refused('copying', { text: 'hola' }, 409, 'El agente está en modo copia: no puede recibirlo ahora');
  await refused('changed', { text: 'hola' }, 409, 'Su agente está preguntando: contesta primero');
  await refused('done', { text: 'hola' }, 409, 'La tarea no está en marcha');
  await refused('nada', { text: 'hola' }, 404, 'Esa tarea ya no está en el tablero');
  await refused('idle', { text: 'a'.repeat(10_001) }, 400, 'El texto no puede pasar de 10.000 caracteres');
  await refused('idle', { text: '  \n ' }, 400, 'petición inválida');
  await refused('idle', {}, 400, 'petición inválida');
  await refused('boxless', { text: 'hola' }, 409, 'No se ve su cuadro de texto: no puede recibirlo ahora');
  assert.deepEqual(typed(), []);
  assert.match(screen('draft'), /❯ revisa el/);
});

const ASKING = 'Su agente está preguntando: contesta primero';
/** The first read in which a pane's screen, with no menu, has been so long enough. */
async function settled(of: string): Promise<TaskQuestionsResponse> {
  for (let i = 0; i < 100; i++) {
    const found = await read();
    if (of in found.questions) return found;
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.fail(`${of} was never read`);
}

test('a read of the questions tells the board which agents ask nothing any more and which do again, and their cards change column', { skip }, async () => {
  const columns = async () => Object.fromEntries(((await request('/api/tasks')).body as BoardTask[]).map((t) => [t.id, t.moved?.column]));
  await settled(key('refused'));
  let found = await columns();
  for (let i = 0; i < 50 && (found.refused !== 'working' || found.changed !== 'needsOwner'); i++) {
    await new Promise((r) => setTimeout(r, 100));
    found = await columns();
  }
  assert.equal(found.refused, 'working');
  assert.equal(found.changed, 'needsOwner');
});

test('after a refused permission the pane, still marked, takes a text, and its task is named apart', { skip }, async () => {
  const { questions } = await settled(key('refused'));
  // `mixed` has one too, beside its question.
  assert.deepEqual((await unasked()).filter((of) => of !== asideKey('mixed')), [key('refused')]);
  assert.equal(questions[key('refused')], null);
  // Which panes ask nothing travels with the tasks alone.
  assert.deepEqual(Object.keys(await read()), ['questions']);
  // Past the time a reading is kept: the two devices that ask now share one. Until a read says it of the
  // pane: one that comes too long after the last takes it for one nobody watches, and starts over.
  await until(async () => {
    await new Promise((r) => setTimeout(r, 1600));
    writeFileSync(calls, '');
    return (await together()).every((found) => key('refused') in found.questions);
  }, 'the pane was never read again as asking nothing');
  // The capture of the question and the two looks that tell nothing is asked, besides the two of
  // each time its window is made tall to try the reading again: that may fall here or not.
  assert.equal(captures('refused') - resizes('refused').length, 3);
  assert.deepEqual(await message('refused', { text: 'hazlo sin borrar nada' }), { status: 200, body: { ok: true } });
  await until(() => given('refused').length > 0, 'the text never arrived');
  assert.deepEqual(given('refused'), [{ sent: 'hazlo sin borrar nada' }]);
});

test('a pane just marked as asking takes no text yet: its menu may not be drawn', { skip }, async () => {
  tmux('set-option', '-p', '-t', paneIds.marked, '@pane_icon', '💬');
  writeFileSync(calls, '');
  assert.deepEqual(await message('marked', { text: 'hola' }), { status: 409, body: { error: ASKING } });
  const before = await read();
  assert.ok(!(key('marked') in before.questions), 'not read yet');
  assert.ok(!(await unasked()).includes(key('marked')));
  assert.deepEqual(typed(), []);
  const after = await settled(key('marked'));
  assert.equal(after.questions[key('marked')], null);
  assert.ok((await unasked()).includes(key('marked')));
});

test('Copilot CLI is given no text that starts with «!», which it would run', { skip }, async () => {
  writeFileSync(calls, '');
  const error = 'Copilot CLI ejecutaría este texto como una orden: no lo empieces por «!»';
  for (const text of ['!rm notas.txt es lo que sobra', '  \n!ls']) assert.deepEqual(await message('bang', { text }), { status: 409, body: { error } }, text);
  assert.deepEqual(typed(), []);
  assert.deepEqual(given('bang'), []);
});
