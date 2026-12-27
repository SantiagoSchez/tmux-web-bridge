import assert from 'node:assert/strict';
import { after, before, describe, test, type TestContext } from 'node:test';
import type { PreviewsResponse } from '../../shared/types.js';
import { startHub, type TestHub } from './fixtures/hub.js';
import { lowPane } from './fixtures/low-pane.js';
import type { HostMonitor } from './host.js';
import { PreviewCache } from './preview.js';
import { TallWindows } from './tall-window.js';

// The screens of the panes: every one for the windows grid, or one for the detail of a task.

/** A machine whose tmux answers each pane's capture with the text of `screens`, and notes which panes it was asked for. */
function machine(screens: Record<string, string>, windows = new TallWindows()) {
  const asked: string[][] = [];
  const state = { status: 'ok', fails: false, meanwhile: async () => {} };
  const panes = () => Object.keys(screens).map((id, i) => ({ id, active: i === 0 }));
  const host = {
    id: 'linux-box',
    get snapshot() {
      return { status: state.status, sessions: [{ windows: [{ zoomed: false, panes: panes() }] }] };
    },
    findPane: (id: string) => (id in screens ? { pane: { id } } : null),
    exec: {
      async run(args: string[]) {
        const captured = args.flatMap((a, i) => (a === 'capture-pane' ? [args[args.indexOf('-t', i) + 1]] : []));
        asked.push(captured);
        if (state.fails) throw new Error("can't find pane");
        const mark = args.find((a) => a.startsWith('twb-preview-'))!.split(' ')[0];
        await state.meanwhile();
        return captured.map((id) => `${mark} ${id} 0 0 80 24 80 24\n${screens[id]}\n`).join('');
      },
    },
  };
  return { asked, state, cache: new PreviewCache(new Map([['linux-box', host as unknown as HostMonitor]]), windows) };
}

const ONE = { host: 'linux-box', pane: '%2' };
const clock = (t: TestContext) => t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });

test('the screen of one pane captures that pane only', async () => {
  const { cache, asked } = machine({ '%1': 'uno', '%2': 'dos' });
  const got = await cache.get(0, ONE);
  assert.deepEqual(asked, [['%2']]);
  assert.deepEqual(got.alive, ['linux-box:%2']);
  assert.deepEqual(got.panes, { 'linux-box:%2': { left: 0, top: 0, width: 80, height: 24, cols: 80, rows: 24, text: 'dos' } });
});

test('the screen of one pane comes down again only when it changed', async (t) => {
  clock(t);
  const screens = { '%2': 'dos' };
  const { cache } = machine(screens);
  const first = await cache.get(0, ONE);
  t.mock.timers.tick(2000);
  const same = await cache.get(first.rev, ONE);
  assert.deepEqual(same.panes, {});
  assert.deepEqual(same.alive, ['linux-box:%2']);
  screens['%2'] = 'dos y medio';
  t.mock.timers.tick(2000);
  const changed = await cache.get(same.rev, ONE);
  assert.equal(changed.panes['linux-box:%2']?.text, 'dos y medio');
});

test('devices that ask for the same pane at once, or right after, share one capture', async (t) => {
  clock(t);
  const { cache, asked } = machine({ '%2': 'dos' });
  await Promise.all([cache.get(0, ONE), cache.get(0, ONE)]);
  t.mock.timers.tick(1000);
  await cache.get(0, ONE);
  assert.equal(asked.length, 1);
  t.mock.timers.tick(1000);
  await cache.get(0, ONE);
  assert.equal(asked.length, 2);
});

test('one pane and the grid keep their captures apart', async () => {
  const { cache, asked } = machine({ '%1': 'uno', '%2': 'dos' });
  await cache.get(0);
  const one = await cache.get(0, ONE);
  assert.deepEqual(asked, [['%1', '%2'], ['%2']]);
  assert.deepEqual(one.alive, ['linux-box:%2']);
  const all = await cache.get(0);
  assert.deepEqual(all.alive.sort(), ['linux-box:%1', 'linux-box:%2']);
});

test('a pane that is gone, or whose machine does not answer or is unknown, has no screen and asks tmux nothing', async (t) => {
  clock(t);
  const screens: Record<string, string> = { '%2': 'dos' };
  const { cache, asked, state } = machine(screens);
  const first = await cache.get(0, ONE);
  const gone = { panes: {}, alive: [] };
  const answer = async (only: { host: string; pane: string }) => {
    const { panes, alive } = await cache.get(first.rev, only);
    return { panes, alive };
  };
  t.mock.timers.tick(2000);
  state.status = 'error';
  assert.deepEqual(await answer(ONE), gone);
  state.status = 'ok';
  delete screens['%2'];
  assert.deepEqual(await answer(ONE), gone);
  assert.deepEqual(await answer({ host: 'mac', pane: '%2' }), gone);
  assert.equal(asked.length, 1);
});

test('a capture that fails keeps the screen it had', async (t) => {
  clock(t);
  const { cache, state } = machine({ '%2': 'dos' });
  await cache.get(0, ONE);
  state.fails = true;
  t.mock.timers.tick(2000);
  assert.equal((await cache.get(0, ONE)).panes['linux-box:%2']?.text, 'dos');
});

/** What makes the window of `%1` tall to read its question, and puts it back. */
const tallFor = (windows: TallWindows, use: () => Promise<unknown>) => windows.hold('linux-box', lowPane('bajo', 'alto').exec, '%1', use);
const FIRST = { host: 'linux-box', pane: '%1' };

test('a pane whose window is tall to read its question keeps the screen it had, in the grid and alone', async (t) => {
  clock(t);
  const screens = { '%1': 'uno', '%2': 'dos' };
  const windows = new TallWindows();
  const { cache, asked } = machine(screens, windows);
  const grid = await cache.get(0);
  const alone = await cache.get(0, FIRST);
  await tallFor(windows, async () => {
    screens['%1'] = 'uno, en alto';
    screens['%2'] = 'dos y medio';
    t.mock.timers.tick(2000);
    const now = await cache.get(grid.rev);
    assert.deepEqual(Object.keys(now.panes), ['linux-box:%2']);
    assert.deepEqual(now.alive.sort(), ['linux-box:%1', 'linux-box:%2']);
    const one = await cache.get(alone.rev, FIRST);
    assert.deepEqual([one.panes, one.alive], [{}, ['linux-box:%1']]);
    assert.equal((await cache.get(0, FIRST)).panes['linux-box:%1']?.text, 'uno');
  });
  // Not one capture of the pane while its window was tall.
  assert.deepEqual(asked.slice(2), [['%2']]);
  // A moment after it is put back, its screen is read again.
  screens['%1'] = 'uno, otra vez';
  t.mock.timers.tick(2000);
  assert.equal((await cache.get(grid.rev)).panes['linux-box:%1']?.text, 'uno, otra vez');
});

test('a screen captured while the window of its pane was made tall is not taken', async (t) => {
  clock(t);
  const screens = { '%1': 'uno' };
  const windows = new TallWindows();
  const { cache, state } = machine(screens, windows);
  await cache.get(0);
  await cache.get(0, FIRST);
  screens['%1'] = 'uno, en alto';
  state.meanwhile = async () => void (await tallFor(windows, async () => {}));
  t.mock.timers.tick(2000);
  assert.equal((await cache.get(0)).panes['linux-box:%1']?.text, 'uno');
  assert.equal((await cache.get(0, FIRST)).panes['linux-box:%1']?.text, 'uno');
});

describe('GET /api/previews, on a listening hub', () => {
  let hub: TestHub;
  before(async () => {
    hub = await startHub();
  });
  after(() => hub?.stop());

  const ask = (query: string) => fetch(`${hub.url}/api/previews${query}`);

  test('a pane is asked for by its machine and pane id, and one badly written is refused', async () => {
    const gone = await ask(`?since=0&pane=${encodeURIComponent('linux-box:%2')}`);
    assert.equal(gone.status, 200);
    assert.deepEqual(((await gone.json()) as PreviewsResponse).alive, []);
    for (const pane of ['', 'linux-box', '%252', 'linux-box:2', 'linux-box:%252;', ':%252', 'linux-box:%252&pane=linux-box:%253']) {
      const res = await ask(`?pane=${pane}`);
      assert.equal(res.status, 400, pane);
      assert.deepEqual(await res.json(), { error: 'Panel no válido' });
    }
  });

  test('without a pane it answers every screen, as for the grid', async () => {
    const res = await ask('?since=0');
    assert.equal(res.status, 200);
    const body = (await res.json()) as PreviewsResponse;
    assert.deepEqual([body.panes, body.alive], [{}, []]);
    assert.equal(typeof body.rev, 'number');
  });
});
