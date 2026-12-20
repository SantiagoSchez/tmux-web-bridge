import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { MASCOT_FRAMES, MASCOT_STATES, MASCOTS, type MascotState } from '../../shared/mascots.js';
import type { HubStatus, StatusPane } from '../../shared/types.js';
import { agentView, COLORS, FRAME_MS, limitsView, machineView, type KeyView } from './keys.js';
import type { PollView } from './poll.js';
import { fit, keyImage, keySvg } from './svg.js';

const view = (text: string, size: 'small' | 'medium' | 'large' = 'small'): KeyView => ({ background: COLORS.rest, lines: [{ text, color: COLORS.text, size }] });

test("the key's texts are in the SVG, escaped", () => {
  const svg = keySvg(view(`<a&"b"'>`));
  assert.ok(svg.includes('&lt;a&amp;&quot;b&quot;&apos;&gt;'));
  assert.ok(!svg.includes('<a&'));
});

test('a name too long for the key is cut with an ellipsis', () => {
  const name = 'a-very-long-window-name-indeed';
  const svg = keySvg(view(name));
  assert.ok(!svg.includes(name));
  assert.ok(svg.includes(`${fit(name, 'small')}<`));
  assert.ok(fit(name, 'small').endsWith('…'));
  assert.equal(fit('api', 'small'), 'api');
});

test('a larger text fits fewer characters', () => {
  assert.ok(fit('1234567890123', 'large').length < fit('1234567890123', 'small').length);
});

test("the key's colour is its background, and a badge is drawn at the top left with its count in the key's colour", () => {
  const svg = keySvg({ background: COLORS.question, badge: '3', mascot: { agent: 'claude', state: 'question', frame: 0 }, lines: [{ text: 'api', color: COLORS.ink, size: 'small' }] });
  assert.ok(svg.startsWith(`<svg`) && svg.includes(`<rect width="144" height="144" fill="${COLORS.question}"/>`));
  const badge = /<g data-badge="3"><circle cx="(\d+)" cy="(\d+)" r="(\d+)" fill="([^"]+)"[^>]*\/><text[^>]*fill="([^"]+)"[^>]*>3<\/text><\/g>/.exec(svg);
  assert.ok(badge, svg);
  const [cx, cy, r] = badge.slice(1, 4).map(Number) as [number, number, number];
  assert.ok(cx < 72 && cy < 72, `badge at ${cx},${cy}`);
  assert.ok(cx + r <= 144 && cy - r >= 0);
  assert.equal(badge[4], COLORS.ink);
  assert.equal(badge[5], COLORS.question);
  // Drawn last, over the mascot.
  assert.ok(svg.indexOf('data-badge') > svg.indexOf('data-mascot'));
  assert.ok(!keySvg(view('0')).includes('data-badge'));
});

test('the image is an SVG data URL the Stream Deck takes', () => {
  const url = keyImage(view('Inbox 3'));
  assert.ok(url.startsWith('data:image/svg+xml,'));
  assert.equal(decodeURIComponent(url.slice('data:image/svg+xml,'.length)), keySvg(view('Inbox 3')));
});

const AGENTS = Object.keys(MASCOTS);
/** The key's colour behind each state: the state's own while it waits, the resting one while it works or sleeps. */
const BACKGROUND: Record<MascotState, string> = { question: COLORS.question, attention: COLORS.attention, done: COLORS.done, busy: COLORS.rest, idle: COLORS.rest };
const mascot = (agent: string, state: MascotState, frame: number, lines: KeyView['lines'] = []): string => keySvg({ background: BACKGROUND[state], mascot: { agent, state, frame }, lines });
const frames = (agent: string, state: MascotState, lines: KeyView['lines'] = []) => Array.from({ length: MASCOT_FRAMES }, (_, f) => mascot(agent, state, f, lines));
/** What a pose's mark group says: the mark and the colour it is inked with. */
const markOf = (svg: string) => {
  const m = /<g data-part="mark" data-mark="([^"]+)" fill="([^"]+)">/.exec(svg);
  return m ? { mark: m[1], fill: m[2] } : null;
};

test("every agent's mascot is drawn in each state, in its own body colours, and the four frames of a pose differ from one another", () => {
  for (const agent of AGENTS)
    for (const state of MASCOT_STATES) {
      const all = frames(agent, state);
      assert.equal(new Set(all).size, MASCOT_FRAMES, `${agent} ${state}`);
      for (const svg of all) {
        assert.ok(svg.includes(`data-mascot="${agent}" data-state="${state}"`));
        assert.ok(svg.includes('data-part="eyes"'));
      }
    }
  assert.ok(mascot('claude', 'busy', 0).includes('fill="#d97757"'));
  assert.ok(!mascot('agy', 'busy', 0).includes('fill="#d97757"'));
  assert.ok(!keySvg(view('0')).includes('data-mascot'));
});

test("an agent's poses look different from one another, and from the other agent's", () => {
  const strip = (svg: string) => svg.replace(/data-state="\w+"/, '').replace(/data-mascot="\w+"/, '');
  for (const agent of AGENTS) assert.equal(new Set(MASCOT_STATES.map((st) => strip(mascot(agent, st, 0)))).size, MASCOT_STATES.length, agent);
  for (const state of MASCOT_STATES) assert.notEqual(strip(mascot('claude', state, 0)), strip(mascot('agy', state, 0)), state);
});

test("a pose carries its mark: ink over the colour of a state that waits, the state's panel colour over the resting background", () => {
  const marks: Record<MascotState, string> = { question: '?', attention: '!', done: '✓', busy: 'hammer', idle: 'z' };
  const inks: Record<MascotState, string> = { question: COLORS.ink, attention: COLORS.ink, done: COLORS.ink, busy: COLORS.busy, idle: COLORS.idle };
  for (const agent of AGENTS)
    for (const state of MASCOT_STATES)
      for (const svg of frames(agent, state)) assert.deepEqual(markOf(svg), { mark: marks[state], fill: inks[state] }, `${agent} ${state}`);
  // The key draws the panel's dark theme: the `:root` block of web/src/styles.css, whose --yellow is the busy state's and --blue the idle's.
  const css = readFileSync(new URL('../../web/src/styles.css', import.meta.url), 'utf8');
  const dark = /^:root \{([^}]*)\}/m.exec(css)?.[1] ?? '';
  const panel = (name: string) => new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`).exec(dark)?.[1];
  assert.equal(COLORS.busy, panel('--yellow'));
  assert.equal(COLORS.idle, panel('--blue'));
});

test("the badge's count does not cover the mark: the key shows both", () => {
  for (const agent of AGENTS)
    for (const state of ['question', 'attention', 'done'] as const)
      for (let frame = 0; frame < MASCOT_FRAMES; frame++) {
        const svg = keySvg({ background: BACKGROUND[state], badge: '12', mascot: { agent, state, frame }, lines: [{ text: 'api', color: COLORS.ink, size: 'small' }] });
        const badge = /<circle cx="(\d+)" cy="(\d+)" r="(\d+)"/.exec(svg);
        assert.ok(badge, svg);
        const [cx, cy, r] = badge.slice(1).map(Number) as [number, number, number];
        const mark = /<g data-part="mark"[^>]*>(.*?)<\/g>/.exec(svg)?.[1] ?? '';
        for (const m of mark.matchAll(/<rect x="(-?\d+)" y="(-?\d+)" width="(\d+)" height="(\d+)"\/>/g)) {
          const [x, y, w, h] = m.slice(1).map(Number) as [number, number, number, number];
          // The rectangle's point nearest to the badge's centre is out of the circle.
          const dx = Math.max(x - cx, 0, cx - (x + w));
          const dy = Math.max(y - cy, 0, cy - (y + h));
          assert.ok(Math.hypot(dx, dy) >= r, `${agent} ${state} frame ${frame}: the badge covers the mark at ${m[0]}`);
        }
      }
});

test('the window name is drawn under the mascot', () => {
  const svg = mascot('agy', 'attention', 0, [{ text: 'api', color: COLORS.ink, size: 'small' }]);
  const textY = Number(/<text[^>]* y="(\d+)"/.exec(svg)?.[1]);
  const lowest = Math.max(...[...svg.matchAll(/<rect x="\d+" y="(\d+)" width="\d+" height="(\d+)"/g)].map((m) => Number(m[1]) + Number(m[2])));
  assert.ok(textY > lowest, `${textY} > ${lowest}`);
});

test("the tallest view of each key, every optional line at once, keeps its lines and the mascot inside the key", () => {
  const p: StatusPane = { host: 'dev-box', hostName: 'dev-box', space: 'shop', spaceNum: 1, window: '@1', windowIndex: 1, windowName: 'api', pane: '%1', paneIndex: 0, agent: 'agy', state: 'question', link: '#/' };
  const status: HubStatus = {
    at: 0,
    machines: [{ id: 'dev-box', name: 'dev-box', status: 'ok', panes: [p], load: { cpu: 37, mem: 75 } }],
    counts: { question: 1, attention: 0, done: 0, busy: 0 },
    tasks: { inbox: 0, doing: 0 },
    accounts: [{ id: 'w', alias: 'work', fiveHour: { pct: 83, resetsAt: 1 }, sevenDay: { pct: 41, resetsAt: 2 } }],
  };
  const ok: PollView = { kind: 'ok', status };
  const views: [string, KeyView][] = [
    ...Array.from({ length: MASCOT_FRAMES }, (_, f): [string, KeyView] => [`agent ${f}`, agentView(ok, {}, f * FRAME_MS)]),
    ['machine', machineView(ok, { host: 'dev-box' })],
    ['limits', limitsView(ok, { account: 'w' })],
  ];
  for (const [name, v] of views) {
    const svg = keySvg(v);
    for (const m of svg.matchAll(/<circle cx="(\d+)" cy="(\d+)" r="(\d+)"/g)) {
      const [cx, cy, r] = m.slice(1).map(Number) as [number, number, number];
      assert.ok(cx - r >= 0 && cy - r >= 0 && cx + r <= 144 && cy + r <= 144, `${name}: the badge outside the key`);
    }
    for (const m of svg.matchAll(/<text[^>]* y="(-?\d+)"/g)) assert.ok(Number(m[1]) <= 144 - 8, `${name}: a line at ${m[1]}`);
    for (const m of svg.matchAll(/<rect x="(-?\d+)" y="(-?\d+)" width="(\d+)" height="(\d+)"/g)) {
      const [x, y, w, h] = m.slice(1).map(Number) as [number, number, number, number];
      assert.ok(x >= 0 && y >= 0 && x + w <= 144 && y + h <= 144, `${name}: the mascot outside the key at ${m[0]}`);
    }
  }
});
