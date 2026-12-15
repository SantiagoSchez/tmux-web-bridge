import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { HubStatus, StatusPane } from '../../shared/types.js';
import { claudeView, CLAWD_FRAMES, clawdView, COLORS, limitsView, machineView, type ClawdMood, type KeyView } from './keys.js';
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

test("the key's colour is its background, and a state icon is drawn", () => {
  const svg = keySvg({ background: COLORS.question, icon: 'question', lines: [{ text: '3', color: COLORS.ink, size: 'large' }] });
  assert.ok(svg.includes(`fill="${COLORS.question}"`));
  assert.ok(svg.includes('data-icon="question"'));
  assert.ok(!keySvg(view('0')).includes('data-icon'));
});

test('the image is an SVG data URL the Stream Deck takes', () => {
  const url = keyImage(view('Inbox 3'));
  assert.ok(url.startsWith('data:image/svg+xml,'));
  assert.equal(decodeURIComponent(url.slice('data:image/svg+xml,'.length)), keySvg(view('Inbox 3')));
});

const clawd = (mood: ClawdMood, frame: number, lines: KeyView['lines'] = []): string => keySvg({ background: COLORS.rest, clawd: { mood, frame }, lines });
const frames = (mood: ClawdMood) => Array.from({ length: CLAWD_FRAMES }, (_, f) => clawd(mood, f));

test("Clawd is drawn in its orange, with its eyes, and each mood's frames differ from one another", () => {
  for (const mood of ['working', 'calling', 'sleeping'] as const) {
    const all = frames(mood);
    assert.equal(new Set(all).size, CLAWD_FRAMES, mood);
    for (const svg of all) {
      assert.ok(svg.includes(`data-clawd="${mood}"`));
      assert.ok(svg.includes('fill="#d97757"'));
      assert.ok(svg.includes('data-part="eyes"'));
    }
  }
  assert.ok(!keySvg(view('0')).includes('data-clawd'));
});

test('the three moods look different, and Clawd sleeps with its eyes closed', () => {
  assert.equal(new Set([clawd('working', 0), clawd('calling', 0), clawd('sleeping', 0)].map((s) => s.replace(/data-clawd="\w+"/, ''))).size, 3);
  assert.ok(clawd('sleeping', 0).includes('data-eyes="closed"'));
  assert.ok(clawd('working', 0).includes('data-eyes="open"'));
});

test("Clawd's title is drawn under it", () => {
  const svg = clawd('sleeping', 0, [{ text: 'Clawd', color: COLORS.text, size: 'small' }]);
  const textY = Number(/<text[^>]* y="(\d+)"/.exec(svg)?.[1]);
  const lowest = Math.max(...[...svg.matchAll(/<rect x="\d+" y="(\d+)" width="\d+" height="(\d+)"/g)].map((m) => Number(m[1]) + Number(m[2])));
  assert.ok(textY > lowest, `${textY} > ${lowest}`);
});

test("the tallest view of each key, every optional line at once, keeps its lines and Clawd inside the key", () => {
  const p: StatusPane = { host: 'dev-box', hostName: 'dev-box', space: 'shop', spaceNum: 1, window: '@1', windowIndex: 1, windowName: 'api', pane: '%1', paneIndex: 0, state: 'question', link: '#/' };
  const status: HubStatus = {
    at: 0,
    machines: [{ id: 'dev-box', name: 'dev-box', status: 'ok', panes: [p], load: { cpu: 37, mem: 75 } }],
    counts: { question: 1, attention: 0, done: 0, busy: 0 },
    tasks: { inbox: 0, doing: 0 },
    accounts: [{ id: 'w', alias: 'work', fiveHour: { pct: 83, resetsAt: 1 }, sevenDay: { pct: 41, resetsAt: 2 } }],
  };
  const ok: PollView = { kind: 'ok', status };
  const views: [string, KeyView][] = [
    ['claude', claudeView(ok, {}, 'Shop')],
    ...Array.from({ length: CLAWD_FRAMES }, (_, f): [string, KeyView] => [`clawd ${f}`, clawdView(ok, 'Clawd', f * 250)]),
    ['machine', machineView(ok, { host: 'dev-box' }, 'Server')],
    ['limits', limitsView(ok, { account: 'w' }, 'Trabajo')],
  ];
  for (const [name, v] of views) {
    const svg = keySvg(v);
    for (const m of svg.matchAll(/<text[^>]* y="(-?\d+)"/g)) assert.ok(Number(m[1]) <= 144 - 8, `${name}: a line at ${m[1]}`);
    for (const m of svg.matchAll(/<rect x="(-?\d+)" y="(-?\d+)" width="(\d+)" height="(\d+)"/g)) {
      const [x, y, w, h] = m.slice(1).map(Number) as [number, number, number, number];
      assert.ok(x >= 0 && y >= 0 && x + w <= 144 && y + h <= 144, `${name}: Clawd outside the key at ${m[0]}`);
    }
  }
});
