import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fromAutomation } from '../../shared/agent-messages.js';
import { boardMail, conversations, endKey, endTask, mailHold, plainMessage, stillOpens, writingSince } from '../../shared/board-messages.js';
import type { AgentMessage, AgentRef, BoardTask, HostInfo, MessageSender, PaneInfo, WindowInfo } from '../../shared/types.js';

/** A card of `linux-box` in Doing, on the window `window` of the space `shop`, on the tmux server 100. */
function card(id: string, window: string, windowName = id, over: Partial<BoardTask> = {}): BoardTask {
  return {
    id,
    origin: { kind: 'agent' } as BoardTask['origin'],
    host: 'linux-box',
    target: { folder: '~/shop' },
    prompt: '',
    skipPermissions: false,
    agent: 'claude',
    column: 'doing',
    addedAt: 1,
    warnings: [],
    window: { session: '$1', space: 'shop', window, windowName, pane: window.replace('@', '%'), serverPid: 100 },
    ...over,
  };
}

/** The end of a message at the window `window` of `linux-box`. */
function ref(window: string | null, windowName: string, over: Partial<AgentRef> = {}): AgentRef {
  return { host: 'linux-box', hostName: 'linux-box', space: 'shop', window, windowName, pane: window && window.replace('@', '%'), serverPid: window === null ? null : 100, ...over };
}

const checkout = ref('@1', 'checkout');
const tests = ref('@2', 'tests');
const api = ref('@3', 'api');

function message(id: number, from: MessageSender, to: AgentRef, over: Partial<AgentMessage> = {}): AgentMessage {
  return { id, at: id * 1000, from, to, text: `mensaje ${id}`, status: 'delivered', endedAt: id * 1000 + 500, ...over };
}

test('the card of an end is that of its machine, tmux server and window, whatever its names say', () => {
  const tasks = [card('a', '@1', 'checkout'), card('b', '@2', 'tests'), card('c', '@2', 'tests', { host: 'mac' })];
  assert.equal(endTask(tasks, ref('@2', 'renamed'))?.id, 'b');
  assert.equal(endTask(tasks, ref('@2', 'renamed', { host: 'mac' }))?.id, 'c');
  // A card in «Hechas» keeps its window.
  assert.equal(endTask([card('d', '@1', 'checkout', { column: 'done' })], checkout)?.id, 'd');
});

test('after another tmux server, or with no window, the card of an end is the one with its space and window names', () => {
  const tasks = [card('a', '@1', 'checkout'), card('b', '@2', 'tests'), card('cost', '@3', 'cost\\$usd')];
  // The window @1 of another run of tmux is not that one.
  assert.equal(endTask(tasks, ref('@1', 'tests', { serverPid: 200 }))?.id, 'b');
  assert.equal(endTask(tasks, ref(null, 'checkout'))?.id, 'a');
  assert.equal(endTask(tasks, ref('@9', 'cost$usd', { serverPid: 200 }))?.id, 'cost');
  assert.equal(endTask(tasks, ref(null, 'checkout', { space: 'other' })), undefined);
  assert.equal(endTask(tasks, ref(null, 'checkout', { host: 'mac' })), undefined);
});

test('with two cards of those names an end has none, and one in «Hechas» does not count among them', () => {
  const gone = ref('@9', 'tests', { serverPid: 200 });
  assert.equal(endTask([card('a', '@1', 'tests'), card('b', '@2', 'tests')], gone), undefined);
  assert.equal(endTask([card('a', '@1', 'tests', { column: 'done' }), card('b', '@2', 'tests')], gone)?.id, 'b');
  assert.equal(endTask([card('a', '@1', 'tests', { column: 'done' })], gone), undefined);
  assert.equal(endTask([card('inbox', '@1', 'tests', { column: 'inbox', window: undefined })], gone), undefined);
});

// ---------------------------------------------------------------- another agent of the same name

/** What is kept of an end whose window closed with the windows up to `window` open. */
const closedAt = (window: string) => ({ serverPid: 100, window });

test('the card of a window open beside the one a message names is not of that end', () => {
  const beside = [card('second', '@3', 'tests')];
  const gone = ref('@2', 'tests', { closed: closedAt('@3'), namesake: true });
  assert.equal(endTask(beside, gone), undefined);
  assert.deepEqual([...writingSince(beside, [message(1, gone, checkout, { status: 'pending' })])], []);
  // Twb let go of its ids to open the window again.
  assert.equal(endTask(beside, ref(null, 'tests', { closed: closedAt('@3') })), undefined);
  // Its window is open and has no card.
  assert.equal(endTask(beside, ref('@2', 'tests')), undefined);
});

test('the card of a window opened after an end closed takes its messages, its ids compared as numbers', () => {
  const tasks = [card('beside', '@8', 'tests'), card('later', '@10', 'tests')];
  assert.equal(endTask(tasks, ref('@2', 'tests', { closed: closedAt('@9'), namesake: true }))?.id, 'later');
  assert.equal(endTask(tasks, ref(null, 'tests', { closed: closedAt('@9') }))?.id, 'later');
  // The card left in «Hechas» keeps what it had.
  assert.equal(endTask([card('old', '@2', 'tests', { column: 'done' }), tasks[1]!], ref('@2', 'tests', { closed: closedAt('@9') }))?.id, 'old');
});

test('after tmux starts again, no card is by its names the one of an end whose name another agent had', () => {
  const back = [restored('back', '@7', 'tests')];
  assert.equal(endTask(back, ref('@2', 'tests', { namesake: true })), undefined);
  assert.equal(endTask(back, ref(null, 'tests', { closed: closedAt('@3'), namesake: true })), undefined);
  assert.equal(endTask(back, ref(null, 'tests', { closed: closedAt('@3') }))?.id, 'back');
  // Its card in «Hechas» keeps its messages.
  assert.equal(endTask([card('old', '@2', 'tests', { column: 'done' }), ...back], ref('@2', 'tests', { namesake: true }))?.id, 'old');
});

// ---------------------------------------------------------------- tmux started again

/** The card the board reads for the agent of `window` once tmux starts again: on the server 200. */
function restored(id: string, window: string, windowName: string, over: Partial<BoardTask> = {}): BoardTask {
  const made = card(id, window, windowName);
  return { ...made, window: { ...made.window!, serverPid: 200 }, ...over };
}

test('the card of an agent that comes back with tmux takes its messages from the card left in «Hechas»', () => {
  const tasks = [card('old', '@1', 'checkout', { column: 'done' }), restored('new', '@7', 'checkout')];
  const writing = writingSince(tasks, [message(1, checkout, tests, { status: 'pending' })]);
  assert.deepEqual([...writing], [['new', 1000]]);
});

test('the card of an agent that comes back with tmux takes its messages from a launched task whose window was lost', () => {
  const tasks = [card('old', '@3', 'api', { windowLost: true }), restored('new', '@7', 'api')];
  const writing = writingSince(tasks, [message(1, api, tests, { status: 'pending' })]);
  assert.deepEqual([...writing], [['new', 1000]]);
  // With no window the message was sent to, the lost one is not one of those in use.
  assert.equal(endTask(tasks, ref(null, 'api'))?.id, 'new');
  assert.equal(endTask(tasks.slice(0, 1), ref(null, 'api')), undefined);
});

test('an end keeps the card it had with two in use of its names, or with none', () => {
  const done = card('old', '@1', 'checkout', { column: 'done' });
  assert.equal(endTask([done, restored('a', '@7', 'checkout'), restored('b', '@8', 'checkout')], checkout)?.id, 'old');
  assert.equal(endTask([done, restored('a', '@7', 'checkout', { windowLost: true })], checkout)?.id, 'old');
  assert.equal(endTask([done], checkout)?.id, 'old');
});

test('a window opened with the same names in the same tmux server inherits no message', () => {
  const tasks = [card('old', '@2', 'tests', { column: 'done' }), card('new', '@9', 'tests')];
  assert.equal(endTask(tasks, tests)?.id, 'old');
  assert.equal(endTask([card('lost', '@2', 'tests', { windowLost: true }), tasks[1]!], tests)?.id, 'lost');
});

test('the card of an agent that came back holds what was delivered and said before and after tmux started again', () => {
  const tasks = [card('old', '@2', 'tests', { column: 'done' }), restored('tests', '@8', 'tests'), card('checkout', '@1', 'checkout', { column: 'done' })];
  const after = ref('@8', 'tests', { serverPid: 200 });
  const messages = [message(1, checkout, tests), message(2, checkout, after), message(3, after, checkout)];

  // The board is sent the last one of each of the two windows, and both fall on the new card.
  assert.deepEqual(boardMail(messages.slice(0, 2)).map((m) => [m.id, endTask(tasks, m.to)?.id]), [[1, 'tests'], [2, 'tests']]);
  // The other end is the card it has, in «Hechas» too.
  assert.deepEqual(read(conversations(messages, tasks[1]!, tasks)), [['checkout', 'checkout', ['1', '2', '3 mine']]]);
});

test('each card writes since the oldest message of its agent that waits', () => {
  const tasks = [card('a', '@1', 'checkout'), card('b', '@2', 'tests')];
  const messages = [
    message(1, checkout, tests),
    message(2, checkout, tests, { status: 'accepted' }),
    message(3, checkout, tests, { status: 'pending' }),
    message(4, checkout, api, { status: 'pending' }),
    message(5, api, checkout, { status: 'pending' }),
  ];
  assert.deepEqual([...writingSince(tasks, messages)], [['a', 3000]]);
});

test('the board takes every message accepted or being pasted, and the last one delivered to each receiver', () => {
  const messages = [
    message(1, checkout, tests),
    message(2, checkout, tests),
    message(3, tests, checkout),
    // Delivered later than the one that follows it.
    message(4, checkout, api, { endedAt: 99_000 }),
    message(5, tests, api, { endedAt: 50_000 }),
    message(6, checkout, tests, { status: 'accepted' }),
    message(7, checkout, tests, { status: 'accepted' }),
    message(8, api, tests, { status: 'delivering' }),
    message(9, checkout, ref('@4', 'docs'), { status: 'pending' }),
    message(10, checkout, ref('@5', 'docs'), { status: 'rejected' }),
    message(11, checkout, ref('@6', 'docs'), { status: 'expired' }),
    message(12, checkout, ref('@7', 'docs'), { status: 'failed' }),
  ];
  assert.deepEqual(boardMail(messages).map((m) => [m.id, m.status]), [[2, 'delivered'], [3, 'delivered'], [4, 'delivered'], [6, 'accepted'], [7, 'accepted'], [8, 'delivering']]);
});

test('a message of the board has its ends, its times and what keeps it, and no more', () => {
  const stored = message(2, checkout, ref(null, 'tests'), { status: 'accepted', by: 'team', decidedAt: 2100, endedAt: undefined, replyTo: 1, opens: 'new', waiting: 'No hay sitio', text: '**Listo**' });
  assert.deepEqual(boardMail([stored]), [{ id: 2, at: 2000, decidedAt: 2100, from: checkout, to: ref(null, 'tests'), replyTo: 1, opens: 'new', waiting: 'No hay sitio', status: 'accepted', text: 'Listo' }]);
  // A window that was there after all is not being opened.
  assert.equal(boardMail([message(3, checkout, tests, { status: 'accepted', opens: 'again' })])[0]!.opens, undefined);
  assert.equal(boardMail([message(3, checkout, tests, { status: 'accepted', opens: 'again', openedAt: 3100 })])[0]!.opens, 'again');
});

test('a message of the board is read as plain text: no heading, list, code, emphasis or link marks', () => {
  const written = [
    '## Plan',
    '',
    '- [x] revisa `cart_total(a * b)`',
    '* **importante**: los _totales_ de cart_total y __nunca__ ~~antes~~',
    '1. ***primero***',
    '> una cita',
    '---',
    '```ts',
    '  const a = **b**;',
    '```',
    'Mira [el informe](https://example.com/a_(b)) y ![la captura](shot.png), o <https://example.com/x>.',
    'La ruta https://example.com/__init__.py y 2 \\* 3 * 4',
    '| A | B |',
    '|---|---|',
    '| uno | dos |',
  ].join('\n');
  assert.equal(
    plainMessage(written),
    [
      'Plan',
      'revisa cart_total(a * b)',
      'importante: los totales de cart_total y nunca antes',
      '1. primero',
      'una cita',
      '  const a = **b**;',
      'Mira el informe y la captura, o https://example.com/x.',
      'La ruta https://example.com/__init__.py y 2 * 3 * 4',
      'A · B',
      'uno · dos',
    ].join('\n'),
  );
});

test('a message of the board longer than 400 characters is cut, and says so', () => {
  const sent = (text: string) => boardMail([message(1, checkout, tests, { text })])[0]!;
  assert.deepEqual([sent('a'.repeat(400)).text.length, sent('a'.repeat(400)).cut], [400, undefined]);
  assert.deepEqual([sent('a'.repeat(401)).text, sent('a'.repeat(401)).cut], ['a'.repeat(400), true]);
  // No character is left in halves.
  assert.equal(sent('🙂'.repeat(500)).text, '🙂'.repeat(400));
});

test('only the first 1,600 characters of a message are read for the board, and a longer one is cut', () => {
  const sent = (text: string) => boardMail([message(1, checkout, tests, { text })])[0]!;
  // One line of 8,000 characters of marks left open: the one that closes the first is never reached.
  const open = sent(`**${'_a '.repeat(2665)}fin**`);
  assert.deepEqual([open.text.slice(0, 5), open.text.length, open.cut], ['**_a ', 400, true]);
  // What comes after them does not show, though what is left would fit.
  const after = sent(`hola${'\n'.repeat(1600)}adiós`);
  assert.deepEqual([after.text, after.cut], ['hola', true]);
  // No character is left in halves where the reading stops.
  const astral = sent(`a${'\n'.repeat(1598)}🙂x`);
  assert.deepEqual([astral.text, astral.cut], ['a', true]);
  // One of just that length is read whole.
  const whole = sent(`hola${'\n'.repeat(1591)}adiós`);
  assert.deepEqual([whole.text, whole.cut], ['hola\nadiós', undefined]);
});

const pane = (id: string, over: Partial<PaneInfo> = {}) => ({ id, state: 'idle', inMode: false, ...over }) as PaneInfo;

/** `linux-box` with the window @2 of «tests», its agent in the pane %2. */
function machine(of: Partial<PaneInfo> = {}, over: Partial<HostInfo> = {}): HostInfo {
  const window = { id: '@2', name: 'tests', panes: [pane('%2', of)] } as WindowInfo;
  return { id: 'linux-box', name: 'linux-box', status: 'ok', serverPid: 100, sessions: [{ id: '$1', name: 'shop', num: 1, icon: '', attached: 0, created: 0, windows: [window] }], ...over };
}

test('a message accepted and not delivered says what it waits for, the first of these that keeps it', () => {
  const card2 = card('b', '@2', 'tests');
  const held = { status: 'accepted', to: tests } as const;
  const opening = { ...held, opens: 'new' } as const;
  const asking = { state: 'question', inMode: true } as const;
  assert.equal(mailHold(opening, card2, machine(asking, { status: 'error' })), 'Le llegará cuando linux-box se conecte');
  assert.equal(mailHold(opening, card2, undefined), 'Le llegará cuando linux-box se conecte');
  assert.equal(mailHold(opening, card2, machine(asking)), 'Le llegará cuando le contestes');
  assert.equal(mailHold(held, card2, machine({ state: 'attention' })), 'Le llegará cuando le contestes');
  // The mark that outlived what was asked keeps nothing.
  assert.equal(mailHold(opening, { ...card2, unasked: ['%2'] }, machine(asking)), 'Le llegará cuando salgas del modo copia de su terminal');
  assert.equal(mailHold(opening, card2, machine()), 'Le llegará cuando arranque su agente');
  assert.equal(mailHold({ ...held, waiting: 'linux-box no tiene sitio' }, card2, machine()), 'Le llegará cuando arranque su agente: linux-box no tiene sitio');
  assert.equal(mailHold(held, card2, machine()), 'Le llegará enseguida');
  assert.equal(mailHold({ status: 'delivered', to: tests }, card2, machine(asking)), null);
});

test('what a message waits for is read in its receiver, found by its card after another tmux server', () => {
  const card2 = card('b', '@2', 'tests');
  const restarted = { status: 'accepted', to: ref('@7', 'tests', { serverPid: 50 }) } as const;
  assert.equal(mailHold(restarted, card2, machine({ state: 'question' })), 'Le llegará cuando le contestes');
  // Another agent of the window asks, not the receiver.
  const both = machine();
  both.sessions[0]!.windows[0]!.panes.push(pane('%5', { state: 'question' }));
  assert.equal(mailHold({ status: 'accepted', to: tests }, card2, both), 'Le llegará enseguida');
  assert.equal(mailHold({ status: 'accepted', to: { ...tests, pane: '%5' } }, card2, both), 'Le llegará cuando le contestes');
  // With no window yet there is nobody to look at.
  assert.equal(mailHold({ status: 'accepted', to: ref(null, 'docs'), opens: 'new' }, undefined, machine()), 'Le llegará cuando arranque su agente');
});

test('an accepted message whose window was there after all opens nothing, on its card and in its conversation alike', () => {
  const card2 = card('b', '@2', 'tests');
  // Taken for a window not there, and found on the screen: it has its pane, and twb opened none.
  const found = message(7, checkout, tests, { status: 'accepted', opens: 'again', endedAt: undefined });
  const onCard = mailHold(boardMail([found])[0]!, card2, machine());
  const inConversation = mailHold({ ...found, status: 'accepted', opens: stillOpens(found) }, card2, machine());
  assert.deepEqual([onCard, inConversation], ['Le llegará enseguida', 'Le llegará enseguida']);

  // While twb opens its window, or once it did, it still counts.
  assert.equal(stillOpens({ ...found, openedAt: 7100 }), 'again');
  assert.equal(stillOpens({ ...found, to: ref(null, 'tests') }), 'again');
});

/** The conversations as text: the other end, its card, and each message with its side. */
const nameOf = (end: MessageSender) => (fromAutomation(end) ? `automation ${end.name}` : end.windowName);
const read = (of: ReturnType<typeof conversations>) => of.map((c) => [nameOf(c.end), c.task?.id ?? null, c.messages.map((m) => `${m.message.id}${m.mine ? ' mine' : ''}`)]);

test('the messages of a card are split by the other end, the one with the latest message first', () => {
  const tasks = [card('a', '@1', 'checkout'), card('b', '@2', 'tests'), card('c', '@3', 'api')];
  const docs = ref('@8', 'docs');
  const messages = [
    message(6, tests, checkout, { status: 'pending' }),
    message(1, checkout, tests),
    message(2, api, checkout),
    message(3, docs, checkout),
    // Not of this card.
    message(4, tests, api),
    // The same agent, before tmux started again.
    message(5, ref('@9', 'tests', { serverPid: 50 }), checkout),
    message(7, checkout, docs),
  ];
  assert.deepEqual(read(conversations(messages, tasks[0]!, tasks)), [
    ['docs', null, ['3', '7 mine']],
    ['tests', 'b', ['1 mine', '5', '6']],
    ['api', 'c', ['2']],
  ]);
  // A card that has left the board still reads what it had.
  assert.deepEqual(read(conversations(messages, tasks[0]!, tasks.slice(1))).length, 3);
});

test('two agents of one window have one conversation, what the pane of the card sent at the right', () => {
  const tasks = [card('a', '@1', 'checkout')];
  const second = { ...checkout, pane: '%5' };
  const messages = [message(1, checkout, second), message(2, second, checkout)];
  const [only, ...rest] = conversations(messages, tasks[0]!, tasks);
  assert.equal(rest.length, 0);
  assert.equal(only!.task?.id, 'a');
  assert.deepEqual(only!.messages.map((m) => m.mine), [true, false]);
  // Told the other pane, its side is the right one.
  assert.deepEqual(conversations(messages, tasks[0]!, tasks, '%5')[0]!.messages.map((m) => m.mine), [false, true]);
});

// ---------------------------------------------------------------- the message of an automation

const nightly = { automation: 'a1', name: 'Seguir' };

test('an automation has no card and waits for nobody, and is known by its id', () => {
  const tasks = [card('a', '@1', 'checkout')];
  assert.equal(endTask(tasks, nightly), undefined);
  assert.equal(endKey(tasks, nightly), endKey(tasks, { ...nightly, name: 'Seguir con las pruebas' }));
  assert.notEqual(endKey(tasks, nightly), endKey(tasks, { ...nightly, automation: 'a2' }));
  assert.deepEqual([...writingSince(tasks, [message(1, nightly, checkout, { status: 'pending' })])], []);
});

test('the board takes the message of an automation with its name as the sender', () => {
  const messages = [message(1, nightly, checkout, { by: 'automation', status: 'accepted' }), message(2, nightly, tests, { by: 'automation' })];
  assert.deepEqual(boardMail(messages).map((m) => [m.id, m.status, m.from]), [[1, 'accepted', nightly], [2, 'delivered', nightly]]);
});

test('each automation has its own conversation on the card it writes to, named as its latest message does', () => {
  const tasks = [card('a', '@1', 'checkout'), card('b', '@2', 'tests')];
  const messages = [
    message(1, nightly, checkout),
    message(2, tests, checkout),
    message(3, { automation: 'a2', name: 'Seguir' }, checkout),
    message(4, { ...nightly, name: 'Seguir con las pruebas' }, checkout),
    message(5, nightly, tests),
  ];
  const found = conversations(messages, tasks[0]!, tasks);
  assert.deepEqual(read(found), [
    ['automation Seguir con las pruebas', null, ['1', '4']],
    ['automation Seguir', null, ['3']],
    ['tests', 'b', ['2']],
  ]);
});
