import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { finishedNoticeText } from '../../shared/agent-messages.js';
import { card, childOf, familyWorld, keys, mark, MINUTE, pasted, TYPED_BOX, type Family } from './fixtures/family.js';
import type { FakeMachine } from './fixtures/agent-machine.js';
import type { PaneContext } from './host.js';

const TESTS = { host: 'mac', space: 'api', windowName: 'tests', pane: '%2' };
const API = { host: 'mac', space: 'api', windowName: 'api', pane: '%6' };
const NOTICE = finishedNoticeText([TESTS]);

/** The panes whose finished turn went to the owner, by the notifier's way of pushing it. */
type Owed = string[];

/** The turn of a pane ends, and the notifier asks the family about it. */
async function finish(w: Family, owed: Owed, machine: FakeMachine, pane: string) {
  const ctx = mark(w, machine, pane, 'done');
  const answer = await w.notices.finished(ctx, async (c: PaneContext) => void owed.push(c.pane.id), `✅ ${ctx.window.name}`);
  await w.notices.idle();
  return answer;
}

/** Time goes by, and the notices are looked at. */
async function later(w: Family, ms: number) {
  w.now.t += ms;
  await w.notices.check();
}

const logged = (t: TestContext) => {
  const log = t.mock.method(console, 'log', () => {});
  return () => log.mock.calls.map((c) => String(c.arguments[0])).filter((l) => l.startsWith('[push]'));
};

// ---------------------------------------------------------------- the orchestrator is told (D11)

test("an agent's finished turn is written to the agent that opened it, marked as seen and never pushed", (t) =>
  familyWorld(async (w) => {
    const log = logged(t);
    const owed: Owed = [];
    assert.equal(await finish(w, owed, w.mac, '%2'), 'orchestrator');
    assert.deepEqual(pasted(w, 'dev-box'), [NOTICE]);
    assert.ok(keys(w, 'dev-box').some((c) => c.args.includes('Enter')));
    assert.equal(w.mac.pane('%2').state, 'idle');
    assert.ok(log().some((l) => /tests.*no se envía, se ha avisado al agente que la abrió/.test(l)), log().join('\n'));
    await later(w, 20 * MINUTE);
    assert.deepEqual(owed, []);
    assert.equal(pasted(w, 'dev-box').length, 1);
  })());

test('the agents that finish while the owner writes share one notice, and the text is never touched', familyWorld(async (w) => {
  w.devBox.pane('%3').screen = TYPED_BOX;
  const owed: Owed = [];
  await finish(w, owed, w.mac, '%6');
  await finish(w, owed, w.mac, '%2');
  await later(w, MINUTE);
  assert.deepEqual(keys(w, 'dev-box'), []);
  // Not seen until it is told.
  assert.deepEqual([w.mac.pane('%2').state, w.mac.pane('%6').state], ['done', 'done']);

  w.devBox.pane('%3').screen = undefined;
  await later(w, 2000);
  assert.deepEqual(pasted(w, 'dev-box'), [finishedNoticeText([API, TESTS])]);
  assert.deepEqual([w.mac.pane('%2').state, w.mac.pane('%6').state], ['idle', 'idle']);
}));

test('an orchestrator that is working, its input box empty, is told all the same', familyWorld(async (w) => {
  mark(w, w.devBox, '%3', 'busy');
  await finish(w, [], w.mac, '%2');
  assert.deepEqual(pasted(w, 'dev-box'), [NOTICE]);
}));

test('a child that works again before the notice is written gets none, nor does the owner', familyWorld(async (w) => {
  w.devBox.pane('%3').screen = TYPED_BOX;
  const owed: Owed = [];
  await finish(w, owed, w.mac, '%2');
  mark(w, w.mac, '%2', 'busy');
  w.devBox.pane('%3').screen = undefined;
  await later(w, 2000);
  await later(w, 20 * MINUTE);
  assert.deepEqual([pasted(w, 'dev-box'), owed], [[], []]);
}));

test('a child that asks something before the notice is written leaves it', familyWorld(async (w) => {
  w.devBox.pane('%3').screen = TYPED_BOX;
  await finish(w, [], w.mac, '%2');
  w.notices.onTransition({ ...mark(w, w.mac, '%2', 'question'), from: 'done', to: 'question' });
  w.devBox.pane('%3').screen = undefined;
  await later(w, 2000);
  assert.deepEqual(pasted(w, 'dev-box'), []);
}));

test('a turn is not marked as seen when the notice does not get through', familyWorld(async (w) => {
  // A permission shows up right after the paste: no Enter goes.
  w.devBox.onRun = (args) => {
    if (args[0] === 'paste-buffer') w.devBox.pane('%3').asking = true;
  };
  await finish(w, [], w.mac, '%2');
  assert.equal(w.devBox.pane('%3').asking, true);
  assert.ok(!keys(w, 'dev-box').some((c) => c.args.includes('Enter')));
  assert.equal(w.mac.pane('%2').state, 'done');
}));

test('the owner gets the turn when the input box stays occupied for 10 minutes, once', familyWorld(async (w) => {
  w.devBox.pane('%3').screen = TYPED_BOX;
  const owed: Owed = [];
  await finish(w, owed, w.mac, '%2');
  await later(w, 10 * MINUTE - 1);
  assert.deepEqual(owed, []);
  await later(w, 1);
  assert.deepEqual(owed, ['%2']);
  w.devBox.pane('%3').screen = undefined;
  await later(w, MINUTE);
  assert.deepEqual([owed, pasted(w, 'dev-box')], [['%2'], []]);
}));

test('a turn the owner saw while it waited is still told to the orchestrator, and never pushed', familyWorld(async (w) => {
  w.devBox.pane('%3').screen = TYPED_BOX;
  const owed: Owed = [];
  await finish(w, owed, w.mac, '%2');
  await finish(w, owed, w.mac, '%6');
  mark(w, w.mac, '%2', 'idle');
  await later(w, 2000);
  w.devBox.pane('%3').screen = undefined;
  await later(w, 2000);
  assert.deepEqual(pasted(w, 'dev-box'), [finishedNoticeText([TESTS, API])]);
  assert.deepEqual(owed, []);
}));

test('the owner gets the turn at once when the orchestrator cannot be told: closed, not connected, or with no agent', async () => {
  const gone: ((w: Family) => void)[] = [
    (w) => delete w.devBox.spaces.shop.plan,
    (w) => (w.devBox.status = 'error'),
    (w) => Object.assign(w.devBox.pane('%3'), { command: 'zsh', state: null }),
    (w) => w.tasks.splice(0, 1),
  ];
  for (const close of gone)
    await familyWorld(async (w) => {
      close(w);
      // Null: the notifier goes on and pushes it as any other.
      assert.equal(await finish(w, [], w.mac, '%2'), null);
    })();
});

test('the owner gets a waiting turn as soon as the orchestrator closes, its machine drops or the card is separated', async () => {
  const gone: ((w: Family) => void)[] = [
    (w) => delete w.devBox.spaces.shop.plan,
    (w) => (w.devBox.status = 'error'),
    (w) => delete w.tasks.find((c) => c.id === 'tests')!.parent,
  ];
  for (const close of gone)
    await familyWorld(async (w) => {
      w.devBox.pane('%3').screen = TYPED_BOX;
      const owed: Owed = [];
      await finish(w, owed, w.mac, '%2');
      close(w);
      await later(w, 2000);
      assert.deepEqual([owed, pasted(w, 'dev-box')], [['%2'], []]);
    })();
});

test("an agent the owner opened, and another agent in a child's window, are no one's child", familyWorld(async (w) => {
  assert.equal(await finish(w, [], w.devBox, '%4'), null);
  w.mac.spaces.api.tests.push({ id: '%9' });
  assert.equal(await finish(w, [], w.mac, '%9'), null);
  assert.deepEqual(pasted(w, 'dev-box'), []);
}));

test('the same finished turn asked twice is told once', familyWorld(async (w) => {
  const owed: Owed = [];
  const ctx = mark(w, w.mac, '%2', 'done');
  const owner = async () => void owed.push('%2');
  assert.equal(await w.notices.finished(ctx, owner, 'tests'), 'orchestrator');
  await w.notices.idle();
  w.now.t += 3000;
  // Asked again once the pane is marked as seen.
  assert.equal(await w.notices.finished(w.hosts.get('mac')!.findPane('%2')!, owner, 'tests'), 'orchestrator');
  await w.notices.idle();
  assert.equal(pasted(w, 'dev-box').length, 1);
  assert.deepEqual(owed, []);
}));

test('the next turn of the same agent is told too', familyWorld(async (w) => {
  await finish(w, [], w.mac, '%2');
  w.notices.onTransition({ ...mark(w, w.mac, '%2', 'busy'), from: 'idle', to: 'busy' });
  w.now.t += 3000;
  await finish(w, [], w.mac, '%2');
  assert.equal(pasted(w, 'dev-box').length, 2);
}));

test('a turn that waited for its orchestrator and is dropped leaves one log line with why', async (t) => {
  const log = logged(t);
  const drops: [string, (w: Family) => unknown][] = [
    ['su agente vuelve a trabajar', (w) => w.notices.onTransition({ ...mark(w, w.mac, '%2', 'busy'), from: 'done', to: 'busy' })],
    // Found by the look, with no transition told.
    ['su agente vuelve a trabajar', (w) => mark(w, w.mac, '%2', 'busy')],
    ['su agente pregunta', (w) => mark(w, w.mac, '%2', 'question')],
    ['ya se ha visto', (w) => mark(w, w.mac, '%2', 'idle')],
    ['su ventana se ha cerrado', (w) => delete w.mac.spaces.api!.tests],
    ['su ventana se ha cerrado', (w) => (w.mac.serverPid = 200)],
    ['su máquina ya no está en el panel', (w) => w.hosts.delete('mac')],
  ];
  for (const [why, drop] of drops)
    await familyWorld(async (w) => {
      const before = log().length;
      w.devBox.pane('%3').screen = TYPED_BOX;
      await finish(w, [], w.mac, '%2');
      drop(w);
      await later(w, 2000);
      w.devBox.pane('%3').screen = undefined;
      await later(w, 2000);
      await later(w, 20 * MINUTE);
      assert.deepEqual(log().slice(before), [`[push] ✅ tests: no se envía, ${why}`], why);
    })();
});

test('a waiting turn that another one of its agent replaces leaves its own line', (t) =>
  familyWorld(async (w) => {
    const log = logged(t);
    w.devBox.pane('%3').screen = TYPED_BOX;
    await finish(w, [], w.mac, '%2');
    w.now.t += MINUTE;
    await finish(w, [], w.mac, '%2');
    assert.deepEqual(log(), ['[push] ✅ tests: no se envía, su agente ha terminado otro turno']);
  })());

test('a turn the machine then reports as seen gets no second line from the family: the notifier writes it', (t) =>
  familyWorld(async (w) => {
    const log = logged(t);
    w.devBox.pane('%3').screen = TYPED_BOX;
    await finish(w, [], w.mac, '%2');
    await w.notices.finished(mark(w, w.mac, '%2', 'idle'), null, '✅ tests');
    await later(w, 2000);
    assert.deepEqual(log(), []);
  })());

// ---------------------------------------------------------------- the orchestrator's own turn (D12)

/** Both agents of `plan` work. */
function working(w: Family): void {
  mark(w, w.mac, '%2', 'busy');
  mark(w, w.mac, '%6', 'busy');
}

test("an orchestrator's finished turn is held while its agents work, and sent one minute after the last one stops", (t) =>
  familyWorld(async (w) => {
    const log = logged(t);
    working(w);
    const owed: Owed = [];
    assert.equal(await finish(w, owed, w.devBox, '%3'), 'agents');
    assert.ok(log().some((l) => /plan.*no se envía, los agentes que abrió siguen trabajando/.test(l)), log().join('\n'));
    await later(w, 30 * MINUTE);
    // The card shows it from the start.
    assert.deepEqual([owed, w.devBox.pane('%3').state], [[], 'done']);

    // One asks and the other ends with no turn to tell: neither works.
    mark(w, w.mac, '%2', 'question');
    mark(w, w.mac, '%6', 'idle');
    await later(w, 2000);
    await later(w, MINUTE - 1);
    assert.deepEqual(owed, []);
    await later(w, 1);
    assert.deepEqual(owed, ['%3']);
    await later(w, 10 * MINUTE);
    assert.deepEqual(owed, ['%3']);
  })());

test('an orchestrator woken by the notices of its agents never pushes the turn it held', familyWorld(async (w) => {
  working(w);
  const owed: Owed = [];
  await finish(w, owed, w.devBox, '%3');
  await finish(w, owed, w.mac, '%2');
  await finish(w, owed, w.mac, '%6');
  w.notices.onTransition({ ...mark(w, w.devBox, '%3', 'busy'), from: 'done', to: 'busy' });
  await later(w, 5 * MINUTE);
  assert.deepEqual(owed, []);
  // Nothing works by now: its next turn is the notifier's.
  assert.equal(await finish(w, owed, w.devBox, '%3'), null);
}));

test('a held turn the owner saw is never pushed', familyWorld(async (w) => {
  working(w);
  const owed: Owed = [];
  await finish(w, owed, w.devBox, '%3');
  mark(w, w.devBox, '%3', 'idle');
  await later(w, 2000);
  mark(w, w.mac, '%2', 'idle');
  mark(w, w.mac, '%6', 'idle');
  await later(w, MINUTE);
  await later(w, MINUTE);
  assert.deepEqual(owed, []);
}));

test('an agent opened by one of its agents holds the turn, one still in the queue does not', familyWorld(async (w) => {
  card(w, 'api-tests', w.mac, '%8', childOf('api'));
  card(w, 'queued', w.mac, '%8', { id: 'queued', column: 'inbox', window: undefined, ...childOf('plan') });
  mark(w, w.mac, '%8', 'busy');
  assert.equal(await finish(w, [], w.devBox, '%3'), 'agents');
  mark(w, w.mac, '%8', 'idle');
  w.now.t += MINUTE;
  w.notices.onTransition({ ...mark(w, w.devBox, '%3', 'busy'), from: 'done', to: 'busy' });
  assert.equal(await finish(w, [], w.devBox, '%3'), null);
}));

test('a launch on its way holds the turn: its task launching, or just launched with no state yet', async () => {
  for (const over of [{ column: 'inbox' as const, launching: true, window: undefined }, { doingAt: 1_000_000 }])
    await familyWorld(async (w) => {
      w.tasks.splice(1);
      card(w, 'new', w.mac, '%2', { ...childOf('plan'), ...over });
      mark(w, w.mac, '%2', null);
      assert.equal(await finish(w, [], w.devBox, '%3'), 'agents');
    })();
});

test('a window being opened for a message of the orchestrator holds its turn', familyWorld(async (w) => {
  const ref = { hostName: 'x', space: 'shop', window: '@1', windowName: 'plan', serverPid: 100 };
  w.messages.add({
    at: w.now.t,
    from: { ...ref, host: 'dev-box', window: w.tasks[0].window!.window, pane: '%3' },
    to: { ...ref, host: 'mac', windowName: 'new', window: null, pane: null },
    text: 'hola',
    opens: 'new',
    openedAt: w.now.t,
    status: 'accepted',
  });
  assert.equal(await finish(w, [], w.devBox, '%3'), 'agents');
}));

test('a notice still to be written to the orchestrator holds its turn', familyWorld(async (w) => {
  w.devBox.pane('%3').screen = TYPED_BOX;
  const owed: Owed = [];
  await finish(w, owed, w.mac, '%2');
  assert.equal(await finish(w, owed, w.devBox, '%3'), 'agents');
}));

test('an agent with agents of its own is told to its orchestrator once its family stops', (t) => familyWorld(async (w) => {
  const log = logged(t);
  card(w, 'api-tests', w.mac, '%8', childOf('api'));
  mark(w, w.mac, '%8', 'busy');
  const owed: Owed = [];
  assert.equal(await finish(w, owed, w.mac, '%6'), 'agents');
  await later(w, 20 * MINUTE);
  assert.deepEqual([pasted(w, 'dev-box'), pasted(w, 'mac')], [[], []]);
  mark(w, w.mac, '%8', 'idle');
  await later(w, 2000);
  await later(w, MINUTE);
  assert.deepEqual(pasted(w, 'dev-box'), [finishedNoticeText([API])]);
  assert.deepEqual([owed, w.mac.pane('%6').state], [[], 'idle']);
  // One line for the turn, the one it was held with.
  assert.deepEqual(log(), ['[push] ✅ api: no se envía, los agentes que abrió siguen trabajando']);
})());

test('an agent with agents of its own, seen by the owner, is still told to its orchestrator', familyWorld(async (w) => {
  card(w, 'api-tests', w.mac, '%8', childOf('api'));
  mark(w, w.mac, '%8', 'busy');
  const ctx = mark(w, w.mac, '%6', 'idle');
  assert.equal(await w.notices.finished(ctx, null, 'api'), 'agents');
  mark(w, w.mac, '%8', 'idle');
  await later(w, 2000);
  await later(w, MINUTE);
  await w.notices.idle();
  assert.deepEqual(pasted(w, 'dev-box'), [finishedNoticeText([API])]);
}));

test("an orchestrator nothing wakes is pushed a minute after its agents' windows close", familyWorld(async (w) => {
  working(w);
  const owed: Owed = [];
  await finish(w, owed, w.devBox, '%3');
  delete w.mac.spaces.api.tests;
  delete w.mac.spaces.api.api;
  await later(w, 2000);
  await later(w, MINUTE - 1);
  assert.deepEqual(owed, []);
  await later(w, 1);
  assert.deepEqual(owed, ['%3']);
}));

/** The pane starts another turn. */
function starts(w: Family, machine: FakeMachine, pane: string): void {
  w.notices.onTransition({ ...mark(w, machine, pane, 'busy'), from: 'done', to: 'busy' });
}

// ---------------------------------------------------------------- what waits for the owner's decision

/** A launch the agent of a pane asked for, as the hub keeps it. */
function asked(w: Family, host: string, pane: string, status: 'pending' | 'accepted') {
  const machine = host === 'mac' ? w.mac : w.devBox;
  const { window } = w.hosts.get(host)!.findPane(pane)!;
  return w.launches.add({
    at: w.now.t,
    from: { host, hostName: machine.name, space: 'shop', window: window.id, windowName: window.name, pane, serverPid: 100 },
    host: 'mac',
    hostName: 'Mac',
    folder: 'shop',
    target: { folder: '~/shop' },
    title: 'tests',
    prompt: 'x',
    agent: 'claude',
    status,
  });
}

test("an orchestrator's finished turn is not pushed while a launch it or an agent below it asked for waits for the owner", async (t) => {
  const log = logged(t);
  for (const [host, pane] of [['dev-box', '%3'], ['mac', '%2']] as const)
    await familyWorld(async (w) => {
      // With no agent of its own working, and for `plan` itself with none yet.
      if (host === 'dev-box') w.tasks.splice(1);
      const launch = asked(w, host, pane, 'pending');
      const owed: Owed = [];
      assert.equal(await finish(w, owed, w.devBox, '%3'), 'agents');
      assert.match(log().at(-1)!, /plan.*no se envía, una apertura que pidieron él o sus agentes espera tu decisión$/);
      await later(w, 30 * MINUTE);
      assert.deepEqual(owed, []);
      // Any decision, or its expiry, ends the wait.
      w.launches.update({ ...launch, status: 'expired', endedAt: w.now.t });
      await later(w, 2000);
      await later(w, MINUTE);
      assert.deepEqual(owed, ['%3']);
    })();
});

test('a message that would open a window, waiting for the owner, holds the turn; one to an open agent does not', familyWorld(async (w) => {
  const ref = { hostName: 'x', space: 'shop', windowName: 'plan', serverPid: 100 };
  const from = { ...ref, host: 'dev-box', window: w.tasks[0]!.window!.window, pane: '%3' };
  const open = w.messages.add({ at: w.now.t, from, to: { ...ref, host: 'mac', window: '@9', pane: '%2' }, text: 'hola', status: 'pending' });
  assert.equal(await finish(w, [], w.devBox, '%3'), null);
  starts(w, w.devBox, '%3');
  w.messages.update({ ...open, status: 'rejected', endedAt: w.now.t });
  w.messages.add({ at: w.now.t, from, to: { ...ref, host: 'mac', windowName: 'new', window: null, pane: null }, text: 'hola', opens: 'new', status: 'pending' });
  w.now.t += MINUTE;
  assert.equal(await finish(w, [], w.devBox, '%3'), 'agents');
}));

test('a launch already accepted and waiting in the queue holds no turn', familyWorld(async (w) => {
  asked(w, 'dev-box', '%3', 'accepted');
  assert.equal(await finish(w, [], w.devBox, '%3'), null);
}));
