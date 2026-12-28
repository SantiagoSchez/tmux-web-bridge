import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { MASCOT_PALETTES } from '../../shared/mascot-palettes.js';
import { MASCOT_FRAMES, MASCOT_STATES, MASCOTS, mascotPose, type MascotState } from '../../shared/mascots.js';
import type { HubStatus, StatusPane } from '../../shared/types.js';
import { agentView, COLORS, limitsView, machineView, tasksView, type KeyView } from './keys.js';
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

test('the tasks key cuts no word of its counts and keeps them inside the key, with one, two or three digits', () => {
  for (const n of [2, 12, 100]) {
    const status: HubStatus = { at: 0, machines: [], counts: { question: 0, attention: 0, done: 0, busy: 0 }, tasks: { inbox: n, doing: n }, accounts: [] };
    const drawn = [...keySvg(tasksView({ kind: 'ok', status })).matchAll(/<text[^>]* font-size="(\d+)"[^>]*>([^<]*)<\/text>/g)].map((m) => ({ size: Number(m[1]), text: m[2]! }));
    assert.deepEqual(drawn.map((d) => d.text), ['Agentes', `En cola ${n}`, `En marcha ${n}`]);
    // A bold sans-serif glyph is a little over half its size wide, and the key leaves 8 px at each side.
    for (const d of drawn) assert.ok(d.text.length * 0.52 * d.size <= 128, `«${d.text}» at ${d.size}`);
  }
});

test("the key's colour is its background, and a badge is drawn at the top left with its count in the key's colour", () => {
  const svg = keySvg({ background: COLORS.question, badge: '3', mascot: { agent: 'claude', state: 'question', frame: 0, palette: 1 }, lines: [{ text: 'api', color: COLORS.ink, size: 'small' }] });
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
const mascot = (agent: string, state: MascotState, frame: number, lines: KeyView['lines'] = []): string => keySvg({ background: BACKGROUND[state], mascot: { agent, state, frame, palette: 1 }, lines });
const frames = (agent: string, state: MascotState, lines: KeyView['lines'] = []) => Array.from({ length: MASCOT_FRAMES }, (_, f) => mascot(agent, state, f, lines));
/** The bubble of a frame: the colour of its box (its biggest rectangle), the other colours (its glyph's), and the mark it says. */
const bubbleOf = (svg: string) => {
  const m = /<g data-part="bubble" data-mark="([^"]+)">(.*?)<\/g>/.exec(svg);
  if (!m) return null;
  const rects = [...m[2]!.matchAll(/<rect x="-?\d+" y="-?\d+" width="(\d+)" height="(\d+)" fill="([^"]+)"\/>/g)].map((r) => ({ area: Number(r[1]) * Number(r[2]), fill: r[3]! }));
  rects.sort((p, q) => q.area - p.area);
  return { mark: m[1], box: rects[0]?.fill, glyph: [...new Set(rects.map((r) => r.fill).filter((f) => f !== rects[0]?.fill))] };
};
/** The fills of a frame's particles. */
const particlesOf = (svg: string): string[] => {
  const m = /<g data-part="particles">(.*?)<\/g>/.exec(svg);
  return m ? [...m[1]!.matchAll(/ fill="([^"]+)"/g)].map((r) => r[1]!) : [];
};

/** Four different images for each pose, but a done mascot, which the panel keeps nearly still: its last frame is its first. */
const DISTINCT: Record<MascotState, number> = { question: 4, attention: 4, done: 3, busy: 4, idle: 4 };

test("every agent's mascot is drawn in each state, in its own body colours, and the frames of a pose differ from one another", () => {
  for (const agent of AGENTS)
    for (const state of MASCOT_STATES) {
      const all = frames(agent, state);
      assert.equal(new Set(all).size, DISTINCT[state], `${agent} ${state}`);
      assert.equal(MASCOT_FRAMES, 4);
      for (const svg of all) {
        assert.ok(svg.includes(`data-mascot="${agent}" data-state="${state}"`));
        assert.ok(svg.includes('data-part="eyes"'));
      }
    }
  assert.ok(mascot('claude', 'busy', 0).includes('fill="#d97757"'));
  assert.ok(!mascot('agy', 'busy', 0).includes('fill="#d97757"'));
  assert.ok(!keySvg(view('0')).includes('data-mascot'));
});

test("a mascot is drawn in its palette: Clawd's body in palette 12 is that palette's, and palette 1 is the original, byte for byte", () => {
  const question = (palette: number): string => keySvg({ background: COLORS.question, mascot: { agent: 'claude', state: 'question', frame: 0, palette }, lines: [] });
  const recoloured = question(12);
  assert.ok(recoloured.includes(`fill="${MASCOT_PALETTES[11]!.claude.body}"`));
  assert.ok(!recoloured.includes('fill="#d97757"'));
  assert.equal(question(1), mascot('claude', 'question', 0));
  assert.ok(question(1).includes('fill="#d97757"'));
});

test('the frames are stepped: the key draws pixels only, with no transform, rotation or scale', () => {
  for (const agent of AGENTS) for (const state of MASCOT_STATES) for (const svg of frames(agent, state)) assert.ok(!/transform|rotate|scale|<animate/.test(svg), `${agent} ${state}`);
});

test("an agent's poses look different from one another, and from the other agent's", () => {
  const strip = (svg: string) => svg.replace(/data-state="\w+"/, '').replace(/data-mascot="\w+"/, '');
  for (const agent of AGENTS) assert.equal(new Set(MASCOT_STATES.map((st) => strip(mascot(agent, st, 0)))).size, MASCOT_STATES.length, agent);
  for (const state of MASCOT_STATES) assert.notEqual(strip(mascot('claude', state, 0)), strip(mascot('agy', state, 0)), state);
});

test("over the colour of a state that waits, the bubble is in the key's ink and its glyph in the state's colour", () => {
  const marks: Record<'question' | 'attention' | 'done', string> = { question: '?', attention: '!', done: '✓' };
  for (const agent of AGENTS)
    for (const state of ['question', 'attention', 'done'] as const)
      for (const svg of frames(agent, state)) {
        const bubble = bubbleOf(svg);
        assert.ok(bubble, `${agent} ${state}`);
        assert.equal(bubble.mark, marks[state]);
        assert.equal(bubble.box, COLORS.ink, `${agent} ${state}: the bubble is in the key's ink`);
        assert.deepEqual(bubble.glyph, [COLORS[state]], `${agent} ${state}: the glyph is in the state's colour`);
      }
});

test("over the resting background, a mascot at work or asleep has no bubble and its marks are in the state's colour: the sparks at the blow, the z that rise", () => {
  for (const agent of AGENTS) {
    for (const state of ['busy', 'idle'] as const) for (const svg of frames(agent, state)) assert.equal(bubbleOf(svg), null, `${agent} ${state}`);
    // The blow is the third frame; the sparks are alternately the state's yellow and a spark's own.
    assert.ok(particlesOf(mascot(agent, 'busy', 2)).includes(COLORS.busy), `${agent}: sparks in the busy colour`);
    assert.ok(particlesOf(mascot(agent, 'busy', 2)).includes(COLORS.spark), `${agent}: sparks of their own colour`);
    assert.deepEqual(particlesOf(mascot(agent, 'busy', 0)), [], `${agent}: no sparks before the blow`);
    for (const svg of frames(agent, 'idle')) assert.ok(particlesOf(svg).length > 0 && particlesOf(svg).every((f) => f === COLORS.idle), `${agent}: the z in the idle colour`);
  }
  // The key draws the panel's dark theme: the `:root` block of web/src/styles.css, whose --yellow is the busy state's and --blue the idle's, and whose --px-spark and --px-drop are those particles'.
  const css = readFileSync(new URL('../../web/src/styles.css', import.meta.url), 'utf8');
  const dark = /^:root \{([^}]*)\}/m.exec(css)?.[1] ?? '';
  const panel = (name: string) => new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`).exec(dark)?.[1];
  assert.equal(COLORS.busy, panel('--yellow'));
  assert.equal(COLORS.idle, panel('--blue'));
  assert.equal(COLORS.spark, panel('--px-spark'));
  assert.equal(COLORS.drop, panel('--px-drop'));
});

test('on the key, whenever an idle mascot shows two z, a clear pixel separates them, corners included, in every frame', () => {
  const PX = 5;
  for (const agent of AGENTS) {
    // A z is the rectangles of one particle, in the order the key paints them.
    const perZ = mascotPose(agent, 'idle').particles[0]!.shapes.length;
    for (let f = 0; f < MASCOT_FRAMES; f++) {
      const group = /<g data-part="particles">(.*?)<\/g>/.exec(mascot(agent, 'idle', f))?.[1] ?? '';
      const rects = [...group.matchAll(/<rect x="(-?\d+)" y="(-?\d+)" width="(\d+)" height="(\d+)"/g)].map((m) => m.slice(1).map(Number) as [number, number, number, number]);
      assert.equal(rects.length % perZ, 0, `${agent} frame ${f}: the rectangles of whole z`);
      // The painted pixels of each z, on the key's pixel grid.
      const zs: Array<Array<[number, number]>> = [];
      for (let i = 0; i < rects.length; i += perZ)
        zs.push(rects.slice(i, i + perZ).flatMap(([x, y, w, h]) => Array.from({ length: (w / PX) * (h / PX) }, (_, k): [number, number] => [x / PX + (k % (w / PX)), y / PX + Math.floor(k / (w / PX))])));
      assert.ok(zs.length >= 1 && zs.length <= 2, `${agent} frame ${f}: ${zs.length} z`);
      if (zs.length === 2)
        for (const [ax, ay] of zs[0]!)
          for (const [bx, by] of zs[1]!) assert.ok(Math.max(Math.abs(ax - bx), Math.abs(ay - by)) >= 2, `${agent} frame ${f}: the z touch at ${ax},${ay} and ${bx},${by}`);
    }
  }
});

test("a mascot over a state's colour paints its other tokens in the key's ink, and over the resting background its limbs in the key's text colour", () => {
  assert.ok(mascot('agy', 'attention', 0).includes(`fill="${COLORS.ink}"`));
  // The arch's little arms are limbs: ink over a colour, the text colour over the rest.
  assert.ok(mascot('agy', 'busy', 0).includes(`fill="${COLORS.text}"`));
  assert.ok(!mascot('agy', 'attention', 0).includes(`fill="${COLORS.text}"`));
  // The shadow under it is a translucent black, never a token.
  for (const svg of frames('claude', 'idle')) assert.ok(!svg.includes('fill="@'), svg);
});

test("the badge's count does not cover the bubble nor the eyes: the key shows them all", () => {
  for (const agent of AGENTS)
    for (const state of ['question', 'attention', 'done'] as const)
      for (let frame = 0; frame < MASCOT_FRAMES; frame++) {
        const svg = keySvg({ background: BACKGROUND[state], badge: '12', mascot: { agent, state, frame, palette: 1 }, lines: [{ text: 'api', color: COLORS.ink, size: 'small' }] });
        const badge = /<circle cx="(\d+)" cy="(\d+)" r="(\d+)"/.exec(svg);
        assert.ok(badge, svg);
        const [cx, cy, r] = badge.slice(1).map(Number) as [number, number, number];
        const covered = ['bubble', 'eyes'].flatMap((part) => [...(new RegExp(`<g data-part="${part}"[^>]*>(.*?)</g>`).exec(svg)?.[1] ?? '').matchAll(/<rect x="(-?\d+)" y="(-?\d+)" width="(\d+)" height="(\d+)"/g)]);
        assert.ok(covered.length > 0, `${agent} ${state}`);
        for (const m of covered) {
          const [x, y, w, h] = m.slice(1).map(Number) as [number, number, number, number];
          // The rectangle's point nearest to the badge's centre is out of the circle.
          const dx = Math.max(x - cx, 0, cx - (x + w));
          const dy = Math.max(y - cy, 0, cy - (y + h));
          assert.ok(Math.hypot(dx, dy) >= r, `${agent} ${state} frame ${frame}: the badge covers ${m[0]}`);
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
  const p: StatusPane = { host: 'dev-box', hostName: 'dev-box', space: 'shop', spaceNum: 1, window: '@1', windowIndex: 1, windowName: 'api', pane: '%1', paneIndex: 0, agent: 'agy', palette: 1, state: 'question', link: '#/' };
  const status: HubStatus = {
    at: 0,
    machines: [{ id: 'dev-box', name: 'dev-box', status: 'ok', panes: [p], load: { cpu: 37, mem: 75 } }],
    counts: { question: 1, attention: 0, done: 0, busy: 0 },
    tasks: { inbox: 0, doing: 0 },
    accounts: [{ id: 'w', alias: 'work', agent: 'claude', fiveHour: { pct: 83, resetsAt: 1 }, sevenDay: { pct: 41, resetsAt: 2 } }],
  };
  const ok: PollView = { kind: 'ok', status };
  const views: [string, KeyView][] = [
    ...Array.from({ length: MASCOT_FRAMES }, (_, f): [string, KeyView] => [`agent ${f}`, agentView(ok, {}, f * (mascotPose('agy', 'question').tempo / MASCOT_FRAMES))]),
    ['machine', machineView(ok, { host: 'dev-box' })],
    ['limits', limitsView(ok, { account: 'w' })],
    ['tasks', tasksView({ kind: 'ok', status: { ...status, tasks: { inbox: 100, doing: 100 } } })],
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
