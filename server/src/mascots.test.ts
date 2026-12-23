import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { transform } from 'lightningcss';
import { MASCOT_PALETTES, PALETTE_COUNT } from '../../shared/mascot-palettes.js';
import { MASCOT_FRAMES, MASCOT_GRID, MASCOT_STATES, MASCOTS, bubbleOffsetAt, mascotLabel, mascotPose, mascotRestPose, particleAt, particlePath, type MascotFrame, type MascotPose, type MascotState, type MotionKey, type Particle, type ParticleKind } from '../../shared/mascots.js';

const agents = Object.keys(MASCOTS);
const poses = (agent: string): [MascotState, MascotPose][] => MASCOT_STATES.map((s) => [s, mascotPose(agent, s)]);

type Box = { x: number; y: number; w: number; h: number };
/** The grid cells some rectangles fill. */
const cellsOf = (rects: readonly Box[]): Set<string> => new Set(rects.flatMap(({ x, y, w, h }) => Array.from({ length: w * h }, (_, i) => `${x + (i % w)},${y + Math.floor(i / w)}`)));

/** What a frame draws without its colours or its marks, as the cells each layer fills: what a grey-scale capture still tells apart. */
function silhouette(f: MascotFrame): string {
  return JSON.stringify({ body: [...cellsOf(f.body)].sort(), eyes: [...cellsOf(f.eyes)].sort() });
}

test('every mascot has a pose for each of the five states, of four frames, a body and eyes each, and a tempo of its own', () => {
  assert.ok(agents.includes('claude') && agents.includes('agy'), agents.join());
  assert.equal(MASCOT_FRAMES, 4);
  for (const agent of agents) {
    assert.deepEqual(Object.keys(MASCOTS[agent]!.poses).sort(), [...MASCOT_STATES].sort(), agent);
    for (const [state, pose] of poses(agent)) {
      assert.equal(pose.frames.length, MASCOT_FRAMES, `${agent} ${state}`);
      for (const f of pose.frames) {
        assert.ok(f.body.length > 0, `${agent} ${state} has a body`);
        assert.ok(f.eyes.length > 0, `${agent} ${state} has eyes`);
      }
    }
  }
});

test('attention is the quickest state, done and idle the slowest by several times, and question and busy lie in between', () => {
  for (const agent of agents) {
    const tempo = (s: MascotState) => mascotPose(agent, s).tempo;
    for (const s of ['question', 'busy', 'done', 'idle'] as const) assert.ok(tempo('attention') < tempo(s), `${agent}: attention is quicker than ${s}`);
    for (const slow of ['done', 'idle'] as const) {
      for (const middle of ['question', 'busy'] as const) assert.ok(tempo(middle) < tempo(slow), `${agent}: ${middle} is quicker than ${slow}`);
      assert.ok(tempo(slow) >= 4 * tempo('attention'), `${agent}: ${slow} is several times slower than attention`);
    }
  }
});

test('the states ask with a ?, call with a !, finish with a check, sleep with a z and work with a hammer', () => {
  const marks = Object.fromEntries(MASCOT_STATES.map((s) => [s, agents.map((a) => mascotPose(a, s).mark)]));
  assert.deepEqual(marks, {
    question: agents.map(() => '?'),
    attention: agents.map(() => '!'),
    done: agents.map(() => '✓'),
    busy: agents.map(() => 'hammer'),
    idle: agents.map(() => 'z'),
  });
});

test('only the states that wait for the owner carry a bubble of the state colour, with their glyph in ink: a 9 by 9 box and its tail', () => {
  for (const agent of agents)
    for (const [state, pose] of poses(agent)) {
      if (!['question', 'attention', 'done'].includes(state)) {
        assert.equal(pose.bubble, null, `${agent} ${state}: no bubble`);
        continue;
      }
      const bubble = pose.bubble;
      assert.ok(bubble, `${agent} ${state}`);
      assert.equal(bubble.glyph, pose.mark);
      assert.deepEqual([...new Set(bubble.shapes.map((r) => r.fill))].sort(), ['@ink', '@state']);
      const state_ = cellsOf(bubble.shapes.filter((r) => r.fill === '@state'));
      const xs = [...state_].map((c) => Number(c.split(',')[0]));
      const ys = [...state_].map((c) => Number(c.split(',')[1]));
      assert.equal(Math.max(...xs) - Math.min(...xs) + 1, 9, `${agent} ${state}: 9 wide`);
      // 9 rows of box, then the tail's two cells below it.
      assert.equal(Math.max(...ys) - Math.min(...ys) + 1, 11, `${agent} ${state}: 9 rows and a tail`);
      assert.ok(bubble.shapes.some((r) => r.fill === '@ink'), `${agent} ${state}: a glyph`);
    }
});

test('every rectangle of a body, eyes and bubble is inside the 20 by 20 grid', () => {
  assert.equal(MASCOT_GRID, 20);
  for (const agent of agents)
    for (const [state, pose] of poses(agent)) {
      const rects = [...pose.frames.flatMap((f) => [...f.body, ...f.eyes]), ...(pose.bubble?.shapes ?? [])];
      for (const r of rects) {
        const where = `${agent} ${state}: ${JSON.stringify(r)}`;
        assert.ok(Number.isInteger(r.x) && Number.isInteger(r.y) && r.w > 0 && r.h > 0, where);
        assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= MASCOT_GRID && r.y + r.h <= MASCOT_GRID, where);
      }
    }
});

/**
 * The side tree's number badge (`.win-num` in styles.css) floats over the mascot's top-left corner, which no glyph or
 * eye may be under. From the CSS, with one digit, the badge's minimum 14px square, 7px from the button's top and left
 * edges (34px mascot in a 56px row) or 5px (27.2px mascot in a 38px row); the mascot starts 12px from the left edge and
 * is centred in its row. A grid cell is under the badge when its centre is.
 */
const BADGE = { width: 14, height: 14, mascotLeft: 12, trees: [{ inset: 7, side: 34, row: 56 }, { inset: 5, side: 27.2, row: 38 }] };
const underBadge = BADGE.trees.map(({ inset, side, row }) => {
  const unit = side / MASCOT_GRID;
  const right = inset + BADGE.width - BADGE.mascotLeft;
  const bottom = inset + BADGE.height - (row - side) / 2;
  return { columns: Math.ceil(right / unit - 0.5 - 1e-9), rows: Math.ceil(bottom / unit - 0.5 - 1e-9) };
});
const CORNER = { columns: Math.max(...underBadge.map((c) => c.columns)), rows: Math.max(...underBadge.map((c) => c.rows)) };

test(`no glyph and no eye of any mascot, in any pose or frame, is in the top-left ${CORNER.columns} columns and ${CORNER.rows} rows the tree's number badge covers`, () => {
  assert.deepEqual(CORNER, { columns: 5, rows: 10 });
  const free = (r: Box) => r.x >= CORNER.columns || r.y >= CORNER.rows;
  for (const agent of agents)
    for (const [state, pose] of poses(agent)) {
      for (const [i, f] of pose.frames.entries()) for (const r of f.eyes) assert.ok(free(r), `${agent} ${state} frame ${i}: an eye at ${JSON.stringify(r)} is under the badge`);
      for (const r of pose.bubble?.shapes ?? []) assert.ok(free(r), `${agent} ${state}: the bubble at ${JSON.stringify(r)} is under the badge`);
    }
});

test("a bubble stays clear of even a three-digit badge (20px wide) and of the mascot's eyes at its rest position", () => {
  for (const agent of agents)
    for (const state of ['question', 'attention', 'done'] as const) {
      const pose = mascotPose(agent, state);
      assert.ok(pose.bubble!.shapes.every((r) => r.x >= 10), `${agent} ${state}`);
    }
});

test('the five poses of one agent have a silhouette of their own, whatever the frame a still page shows, with no mark and no colour', () => {
  for (const agent of agents) {
    const all = poses(agent);
    for (const [a, pa] of all)
      for (const [b, pb] of all) {
        if (a >= b) continue;
        assert.notEqual(silhouette(pa.frames[pa.still]!), silhouette(pb.frames[pb.still]!), `${agent}: ${a} and ${b} look alike in the still frame`);
        for (let f = 0; f < MASCOT_FRAMES; f++) assert.notEqual(silhouette(pa.frames[f]!), silhouette(pb.frames[f]!), `${agent}: ${a} and ${b} look alike in frame ${f}`);
      }
  }
});

test('a mascot at rest lies flat, and every other pose is taller than that', () => {
  /** The rows between a pose's highest and lowest body cell, its shadow left out. */
  const height = (f: MascotFrame): number => {
    const ys = [...cellsOf(f.body.filter((r) => r.fill !== '@shadow'))].map((c) => Number(c.split(',')[1]));
    return Math.max(...ys) - Math.min(...ys) + 1;
  };
  for (const agent of agents) {
    const tallest = (s: MascotState) => Math.max(...mascotPose(agent, s).frames.map(height));
    assert.ok(tallest('idle') <= 6, `${agent} idle: ${tallest('idle')} rows`);
    for (const s of ['question', 'attention', 'done', 'busy'] as const) assert.ok(tallest(s) >= 8, `${agent} ${s}: ${tallest(s)} rows`);
  }
});

test('the frames of a pose move: question, attention and busy are four different drawings, a done mascot holds still at its last frame and a sleeping one breathes in two', () => {
  const expected: Record<MascotState, number> = { question: 4, attention: 4, busy: 4, done: 3, idle: 2 };
  for (const agent of agents)
    for (const [state, pose] of poses(agent)) assert.equal(new Set(pose.frames.map(silhouette)).size, expected[state], `${agent} ${state}`);
});

test('a busy mascot hammers an anvil with its hammer, in every frame', () => {
  for (const agent of agents)
    for (const [i, f] of mascotPose(agent, 'busy').frames.entries()) {
      const fills = new Set(f.body.map((r) => r.fill));
      assert.ok(fills.has('#b5bfe2') && fills.has('#737994'), `${agent} frame ${i}: the anvil`);
      assert.ok(fills.has('#c6d0f5') && fills.has('#c08552'), `${agent} frame ${i}: the hammer's head and handle`);
    }
});

test('a busy mascot throws sparks at the blow, which is the third frame: none before it, some after it, none when it rises again', () => {
  const at = (agent: string, t: number) => mascotPose(agent, 'busy').particles.filter((p) => particleAt(p, t).o > 0.3).length;
  for (const agent of agents) {
    const sparks = mascotPose(agent, 'busy').particles;
    assert.ok(sparks.length >= 6, `${agent}: ${sparks.length} particles`);
    assert.equal(at(agent, 0.125), 0, `${agent}: sparks before the blow`);
    assert.ok(at(agent, 0.6) >= 6, `${agent}: sparks at the blow`);
    assert.equal(at(agent, 0.875), 0, `${agent}: sparks after it`);
  }
});

test('the particles belong to the pose: z that rise while it sleeps, confetti when it is done, speed lines and sweat when it calls, a ? that floats when it asks', () => {
  const kinds = (agent: string, s: MascotState) => [...new Set(mascotPose(agent, s).particles.map((p) => p.kind))].sort();
  for (const agent of agents) {
    assert.deepEqual(kinds(agent, 'idle'), ['zee'], agent);
    assert.deepEqual(kinds(agent, 'done'), ['confetti'], agent);
    assert.deepEqual(kinds(agent, 'attention'), ['drop', 'ray', 'speed'], agent);
    assert.deepEqual(kinds(agent, 'question'), ['float'], agent);
    assert.deepEqual(kinds(agent, 'busy'), ['flash', 'spark'], agent);
    // The confetti is in six colours, and a z in the state's own.
    assert.equal(new Set(mascotPose(agent, 'done').particles.flatMap((p) => p.shapes.map((r) => r.fill))).size, 6, agent);
    for (const p of mascotPose(agent, 'idle').particles) assert.ok(p.shapes.every((r) => r.fill === '@state'), agent);
  }
});

test('a particle takes the position its path has at a moment, rising for the z', () => {
  const [z] = mascotPose('claude', 'idle').particles;
  const early = particleAt(z!, 0.15);
  assert.ok(early.o > 0.3, 'the z shows early in its rise');
  const later = particleAt(z!, 0.35);
  assert.ok(later.o > 0.3, 'the z still shows later in its rise');
  assert.ok(later.y < early.y, 'the z rises');
});

/** A rectangle of the grid: where a particle's pixels lie at a moment, scaled from its corner, or a frame's body or eye. */
const extentOf = (p: Particle, t: number): { box: Box; o: number } => {
  const at = particleAt(p, t);
  const xs = p.shapes.flatMap((r) => [r.x, r.x + r.w]);
  const ys = p.shapes.flatMap((r) => [r.y, r.y + r.h]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return { box: { x: at.x + x0 * at.s, y: at.y + y0 * at.s, w: (x1 - x0) * at.s, h: (y1 - y0) * at.s }, o: at.o };
};
const STEPS = 100;

test('a sleeping mascot does not distract: two small z, half a cycle apart, each in view for most of its cycle, so the two show together one above the other', () => {
  for (const agent of agents) {
    const zs = mascotPose(agent, 'idle').particles;
    assert.equal(zs.length, 2, `${agent}: ${zs.length} z`);
    assert.deepEqual(zs.map((z) => z.delay).sort(), [0, 0.5], `${agent}: a half cycle apart`);
    for (const z of zs) {
      const { box } = extentOf(z, 0.5);
      assert.ok(box.w <= 4 && box.h <= 4, `${agent}: a z of ${box.w} by ${box.h}`);
      const shown = Array.from({ length: STEPS }, (_, i) => particleAt(z, i / STEPS).o > 0.3).filter(Boolean).length;
      assert.ok(shown >= 75 && shown <= 85, `${agent}: a z is shown for ${shown}% of its cycle`);
    }
    let together = 0;
    for (let i = 0; i < STEPS; i++) {
      const visible = zs.filter((z) => particleAt(z, i / STEPS).o > 0.3).length;
      assert.ok(visible >= 1 && visible <= 2, `${agent} at ${i}%: ${visible} z shown`);
      if (visible === 2) together++;
      // Two z in view never overlap, whatever their opacity: one sits above the other.
      const [a, b] = zs.map((z) => ({ ...extentOf(z, i / STEPS), shown: particleAt(z, i / STEPS).o > 0 }));
      if (a!.shown && b!.shown) {
        const [p, q] = [a!.box, b!.box];
        assert.ok(p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.h <= q.y || q.y + q.h <= p.y, `${agent} at ${i}%: the two z overlap`);
      }
    }
    assert.ok(together >= STEPS / 2, `${agent}: the two z are together at ${together}% of the cycle`);
  }
});

test('a sleeping mascot keeps its z clear of its head: each is at least a row above the highest pixel of any idle frame, at every moment, and inside the grid', () => {
  // The highest pixel of any agent's idle frames: the z are the same data for every agent.
  const highest = Math.min(...agents.flatMap((a) => mascotPose(a, 'idle').frames.flatMap((f) => [...f.body, ...f.eyes]).filter((r) => r.fill !== '@shadow').map((r) => r.y)));
  for (const agent of agents) {
    const pose = mascotPose(agent, 'idle');
    for (const z of pose.particles)
      for (let i = 0; i < STEPS; i++) {
        const { box } = extentOf(z, i / STEPS);
        const where = `${agent} at ${i}%: z at ${box.x},${box.y} (${box.w} by ${box.h})`;
        assert.ok(box.y + box.h <= highest - 1, `${where} is not a row above the highest pixel (${highest})`);
        assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.w <= MASCOT_GRID && box.y + box.h <= MASCOT_GRID, `${where} leaves the grid`);
        for (const f of pose.frames)
          for (const r of [...f.body, ...f.eyes]) assert.ok(box.x + box.w <= r.x || r.x + r.w <= box.x || box.y + box.h <= r.y || r.y + r.h <= box.y, `${where} overlaps a pixel of the body at ${r.x},${r.y}`);
      }
  }
});

test("the bubble's own motion is sampled at a moment: a question bubble bobs, an attention one shakes, a done one pops after the middle of its cycle", () => {
  const q = mascotPose('claude', 'question').bubble!;
  assert.notDeepEqual(bubbleOffsetAt(q, 0.125), bubbleOffsetAt(q, 0.375));
  const a = mascotPose('claude', 'attention').bubble!;
  assert.ok(bubbleOffsetAt(a, 0.04).tx < 0 && bubbleOffsetAt(a, 0.08).tx > 0, 'it shakes to one side and the other');
  const d = mascotPose('claude', 'done').bubble!;
  assert.equal(bubbleOffsetAt(d, 0.125).ty, 0);
  assert.ok(bubbleOffsetAt(d, 0.55).ty < 0, 'it pops up');
});

test("a state's eyes: shut asleep, happy when done, open at work, calling or asking", () => {
  for (const agent of agents) {
    assert.equal(mascotPose(agent, 'idle').eyes, 'closed', agent);
    assert.equal(mascotPose(agent, 'done').eyes, 'happy', agent);
    for (const s of ['busy', 'attention', 'question'] as const) assert.equal(mascotPose(agent, s).eyes, 'open', `${agent} ${s}`);
  }
});

test('the frame a still page shows is one of the pose\'s frames, and shows the mascot up (not crouching) where it jumps or breathes, and the sparks at the blow where it works', () => {
  /** The rows above a frame's highest body cell, the shadow left out: the less, the higher the mascot is. */
  const top = (f: MascotFrame): number => Math.min(...f.body.filter((r) => r.fill !== '@shadow').map((r) => r.y));
  for (const agent of agents)
    for (const [state, pose] of poses(agent)) {
      assert.ok(Number.isInteger(pose.still) && pose.still >= 0 && pose.still < MASCOT_FRAMES, `${agent} ${state}: frame ${pose.still}`);
      if (state === 'attention' || state === 'done' || state === 'idle')
        assert.equal(top(pose.frames[pose.still]!), Math.min(...pose.frames.map(top)), `${agent} ${state}: the still frame is not where the mascot is highest`);
      // A still page draws the particles where they are at the still frame's moment (Mascot.tsx).
      if (state === 'busy') assert.ok(pose.particles.filter((p) => particleAt(p, (pose.still + 0.5) / MASCOT_FRAMES).o > 0.3).length >= 6, `${agent}: the still frame is not at the blow`);
    }
});

test('a ring pulses behind the two states that call the owner, question and attention, and behind no other', () => {
  for (const agent of agents) assert.deepEqual(Object.fromEntries(poses(agent).map(([s, p]) => [s, p.ring])), { question: true, attention: true, done: false, busy: false, idle: false }, agent);
});

test('an agent the panel does not know, or none, shows Clawd', () => {
  for (const unknown of ['codex', '', null, undefined]) {
    for (const s of MASCOT_STATES) assert.deepEqual(mascotPose(unknown, s), mascotPose('claude', s), `${String(unknown)} ${s}`);
  }
  // Object's own keys are no agents.
  assert.deepEqual(mascotPose('constructor', 'busy'), mascotPose('claude', 'busy'));
});

test("Antigravity's arch runs through several colours, none of them Clawd's orange", () => {
  /** The colours of a mascot's own body: no token, and none of the props (anvil, hammer) both agents share. */
  const props = new Set(['#b5bfe2', '#737994', '#626880', '#c6d0f5', '#838ba7', '#c08552']);
  const fills = (agent: string): Set<string> => new Set(poses(agent).flatMap(([, p]) => p.frames.flatMap((f) => f.body.filter((r) => r.fill.startsWith('#') && !props.has(r.fill)).map((r) => r.fill))));
  assert.deepEqual([...fills('claude')], ['#d97757']);
  assert.ok(fills('agy').size >= 5, `${fills('agy').size} colours`);
  assert.ok(!fills('agy').has('#d97757'));
});

test("a mascot's accessible name holds its agent's name and the state's, the emoji it replaces carried only the state", () => {
  assert.equal(mascotLabel('claude', 'busy'), 'Claude Code: trabajando');
  assert.equal(mascotLabel('agy', 'question'), 'Antigravity: pregunta');
  assert.equal(mascotLabel('agy', 'attention'), 'Antigravity: pide atención');
});

test('every state of every mascot has its own name, and an agent the panel does not know is named as Clawd is drawn: Claude Code', () => {
  for (const agent of agents) assert.equal(new Set(MASCOT_STATES.map((s) => mascotLabel(agent, s))).size, MASCOT_STATES.length, agent);
  for (const unknown of ['codex', '', null, undefined]) for (const s of MASCOT_STATES) assert.equal(mascotLabel(unknown, s), mascotLabel('claude', s), `${String(unknown)} ${s}`);
});

test("an agent's mascot at rest, the one the agent selector shows, stands awake: eyes open (tall, not a shut line), no bubble, no particles, no ring, outside the pane's states", () => {
  for (const agent of agents) {
    const rest = mascotRestPose(agent);
    assert.equal(rest.eyes, 'open', agent);
    assert.equal(rest.bubble, null, `${agent}: no bubble`);
    assert.deepEqual(rest.particles, [], `${agent}: no z, no confetti, nothing rising`);
    assert.equal(rest.ring, false, `${agent}: no ring`);
    assert.equal(rest.frames.length, MASCOT_FRAMES, agent);
    assert.ok(Number.isInteger(rest.still) && rest.still >= 0 && rest.still < MASCOT_FRAMES, `${agent}: frame ${rest.still}`);
    // The frame a still page shows has its eyes open: every eye pixel column two rows tall, where a shut eye is a line of one.
    const still = rest.frames[rest.still]!;
    assert.ok(still.eyes.length > 0 && still.eyes.every((r) => r.h >= 2), `${agent}: the still frame's eyes ${JSON.stringify(still.eyes)}`);
    assert.ok(!Object.keys(MASCOTS[agent]!.poses).includes('rest'), `${agent}: rest is no state of a pane`);
  }
});

test('a mascot at rest moves calmly: its four frames are not all alike, and it cycles slower than a question, a call or a job', () => {
  for (const agent of agents) {
    const rest = mascotRestPose(agent);
    assert.ok(new Set(rest.frames.map(silhouette)).size > 1, `${agent}: four identical frames`);
    for (const s of ['question', 'attention', 'busy'] as const) assert.ok(rest.tempo > mascotPose(agent, s).tempo, `${agent}: rest is quicker than ${s}`);
    assert.ok(rest.tempo >= 2400 && rest.tempo <= 3200, `${agent}: ${rest.tempo} ms`);
    for (const [i, f] of rest.frames.entries()) {
      assert.ok(f.body.length > 0 && f.eyes.length > 0, `${agent} frame ${i}`);
      for (const r of [...f.body, ...f.eyes]) assert.ok(Number.isInteger(r.x) && Number.isInteger(r.y) && r.w > 0 && r.h > 0 && r.x >= 0 && r.y >= 0 && r.x + r.w <= MASCOT_GRID && r.y + r.h <= MASCOT_GRID, `${agent} frame ${i}: ${JSON.stringify(r)}`);
      for (const r of f.eyes) assert.ok(r.x >= CORNER.columns || r.y >= CORNER.rows, `${agent} frame ${i}: an eye at ${JSON.stringify(r)} is under the badge`);
    }
  }
});

test("Clawd's and Antigravity's mascots at rest are drawn apart, and an agent the panel does not know, or none, rests as Clawd", () => {
  assert.notEqual(silhouette(mascotRestPose('claude').frames[0]!), silhouette(mascotRestPose('agy').frames[0]!));
  const clawd = new Set(mascotRestPose('claude').frames.flatMap((f) => f.body.map((r) => r.fill)));
  const arch = new Set(mascotRestPose('agy').frames.flatMap((f) => f.body.map((r) => r.fill)));
  assert.ok(clawd.has('#d97757') && !arch.has('#d97757'));
  for (const unknown of ['codex', '', null, undefined, 'constructor']) assert.deepEqual(mascotRestPose(unknown), mascotRestPose('claude'), String(unknown));
});

/**
 * The panel's stylesheet repeats the particles' paths and the bubbles' motion as CSS keyframes, by hand, while the
 * Stream Deck key reads the same data from shared/mascots.ts: these tests parse the keyframes and hold them to it.
 */
const css = readFileSync(new URL('../../web/src/styles.css', import.meta.url), 'utf8');

/** A keyframe's stop: where in the cycle (a percentage, rounded to a hundredth) and the value its declarations give. */
interface Stop {
  at: number;
  x: number;
  y: number;
  o: number | undefined;
  r: number;
  s: number;
}

/** The text between the bracket at `open` (the index of a `{` or a `(`) and the one that closes it. */
function between(text: string, open: number): string {
  const [up, down] = text[open] === '{' ? ['{', '}'] : ['(', ')'];
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === up) depth++;
    if (text[i] === down && --depth === 0) return text.slice(open + 1, i);
  }
  throw new Error('an unclosed block');
}

/** A CSS length or angle expression over numbers, `calc()`, `+ - *` and `px`/`deg` units, evaluated. */
function evaluate(expr: string): number {
  const tokens = expr.replace(/calc\(/g, '(').replace(/(px|deg)\b/g, '').match(/\d+\.?\d*|[-+*()]/g) ?? [];
  let i = 0;
  const sum = (): number => {
    let v = product();
    while (tokens[i] === '+' || tokens[i] === '-') v = tokens[i++] === '+' ? v + product() : v - product();
    return v;
  };
  const product = (): number => {
    let v = unit();
    while (tokens[i] === '*') {
      i++;
      v *= unit();
    }
    return v;
  };
  const unit = (): number => {
    const t = tokens[i++]!;
    if (t === '(') {
      const v = sum();
      i++;
      return v;
    }
    if (t === '-') return -unit();
    return Number(t);
  };
  const v = sum();
  assert.equal(i, tokens.length, `an expression left over: ${expr}`);
  return v;
}

/** The comma-separated arguments of a CSS function, split outside any parentheses. */
function args(list: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < list.length; i++) {
    if (list[i] === '(') depth++;
    if (list[i] === ')') depth--;
    if (list[i] === ',' && depth === 0) {
      out.push(list.slice(from, i));
      from = i + 1;
    }
  }
  return [...out, list.slice(from)];
}

/** The stops of `@keyframes name`, with the particle's custom properties (`--x`...) replaced by the values given. */
function keyframes(name: string, vars: Record<string, number>): Stop[] {
  const at = css.indexOf(`@keyframes ${name} {`);
  assert.ok(at >= 0, `no @keyframes ${name} in styles.css`);
  const body = between(css, css.indexOf('{', at));
  const stops: Stop[] = [];
  for (const [, selectors, decls] of body.matchAll(/([\d.%,\s]+)\{([^}]*)\}/g)) {
    const opacity = /opacity:\s*([\d.]+)/.exec(decls!)?.[1];
    const transform = /transform:\s*([^;]+);/.exec(decls!)?.[1] ?? '';
    const fn = (f: string): string[] | undefined => {
      const m = new RegExp(`${f}\\(`).exec(transform);
      return m ? args(between(transform, m.index + f.length)) : undefined;
    };
    const numeric = (e: string): number => evaluate(e.replace(/var\(--(\w+)\)/g, (_, v: string) => String(vars[v] ?? NaN)));
    const [x = 0, y = 0] = (fn('translate') ?? []).map(numeric);
    const r = fn('rotate') ? numeric(fn('rotate')![0]!) : 0;
    const s = fn('scale') ? numeric(fn('scale')![0]!) : 1;
    for (const percent of selectors!.split(',')) stops.push({ at: Math.round(parseFloat(percent) * 100) / 100, x, y, o: opacity === undefined ? undefined : Number(opacity), r, s });
  }
  return stops;
}

/** What a motion's keys say, as the keyframes' stops: a field a key leaves out is its default (see MotionKey). */
const expected = (keys: readonly MotionKey[]): Stop[] =>
  keys.map((k) => ({ at: Math.round(k.t * 10000) / 100, x: k.x ?? k.tx ?? 0, y: k.y ?? k.ty ?? 0, o: k.o, r: k.r ?? 0, s: k.s ?? 1 }));

const sorted = (stops: Stop[]): Stop[] => [...stops].sort((a, b) => a.at - b.at);

test("each kind of particle's CSS keyframes are the path `particlePath` gives, at each of its keys: the panel and the Stream Deck key move it alike", () => {
  // Values that tell x from y and dx from dy, and a spark's offsets from the position.
  const sample: Omit<Particle, 'kind'> = { shapes: [], x: 31, y: 47, dx: 7, dy: -5, up: 11, t0: 0.5, delay: 0, slow: 1 };
  const kinds = [...new Set(MASCOT_STATES.flatMap((s) => agents.flatMap((a) => mascotPose(a, s).particles.map((p) => p.kind))))] as ParticleKind[];
  assert.ok(kinds.length >= 8, kinds.join());
  for (const kind of kinds) {
    const path = particlePath({ ...sample, kind });
    const stops = keyframes(`mascot-${kind}`, { x: sample.x, y: sample.y, dx: sample.dx!, dy: sample.dy!, up: sample.up! });
    assert.deepEqual(sorted(stops), sorted(expected(path)), kind);
  }
});

test("each bubble's CSS keyframes are the motion of its pose's bubble, at each of its keys", () => {
  for (const state of ['question', 'attention', 'done'] as const) {
    const bubble = mascotPose('claude', state).bubble!;
    // A bubble's keyframes say nothing of opacity: only its offset and its scale.
    const stops = keyframes(`mascot-bub-${state}`, {}).map((st) => ({ ...st, o: undefined }));
    assert.deepEqual(sorted(stops), sorted(expected(bubble.motion)), state);
  }
});

test('the particles still repeat forever, and linearly, in the stylesheet the production build serves', () => {
  // Vite minifies the stylesheet with lightningcss: a nameless `animation:` shorthand that sets only the timing and
  // the count comes out as `animation:none`, and every particle plays once and vanishes.
  const { code } = transform({ filename: 'styles.css', code: Buffer.from(css), minify: true });
  const declarations = [...code.toString().matchAll(/[{}]\.mascot-particle\{([^}]*)\}/g)].flatMap(([, body]) => body!.split(';'));
  assert.ok(declarations.length > 0, 'the particle rule survives minifying');

  // What the cascade leaves: a shorthand resets the longhands, a longhand sets its own.
  let count = '1';
  let timing = 'ease';
  for (const d of declarations) {
    const [name, value = ''] = [d.slice(0, d.indexOf(':')), d.slice(d.indexOf(':') + 1)];
    if (name === 'animation') {
      count = /\binfinite\b/.test(value) ? 'infinite' : '1';
      timing = /\blinear\b/.test(value) ? 'linear' : 'ease';
    }
    if (name === 'animation-iteration-count') count = value;
    if (name === 'animation-timing-function') timing = value;
  }
  assert.equal(count, 'infinite', 'a particle repeats for as long as the pane stays in its state');
  assert.equal(timing, 'linear', 'a particle moves at a constant pace');
});

/**
 * The panel's mascot component, bundled from its own source: every motion of a mascot is a CSS animation on one
 * shared clock, and Preact keeps an SVG it re-renders, so the animations whose class did not change run on while the
 * ones that did start anew. What the component returns is what Preact diffs, and a root with another key is mounted
 * anew; nothing here draws, since the server has no DOM. The browser check of the same fix is in the change's tasks.
 */
async function mascotComponent(): Promise<(props: { agent?: string | null; state: MascotState | 'rest' }) => { type: unknown; key?: unknown }> {
  const { outputFiles } = await build({
    entryPoints: [fileURLToPath(new URL('../../web/src/components/Mascot.tsx', import.meta.url))],
    bundle: true, write: false, format: 'esm', platform: 'node', jsx: 'automatic', jsxImportSource: 'preact', logLevel: 'silent',
  });
  // The device preferences it reads ask the browser's media queries when they load: a node has none, so none matches.
  const media = { matches: false, addEventListener: () => {} };
  Object.assign(globalThis, { matchMedia: () => media });
  try {
    const mod = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0]!.text).toString('base64')}`);
    return mod.Mascot;
  } finally {
    delete (globalThis as { matchMedia?: unknown }).matchMedia;
  }
}

test('a mascot whose agent or state changes is mounted anew, so its frames, particles, bubble and ring start on one clock', async () => {
  const Mascot = await mascotComponent();
  const keyOf = (agent: string | null | undefined, state: MascotState | 'rest') => Mascot({ agent, state }).key;
  for (const agent of agents) {
    const keys = MASCOT_STATES.map((s) => keyOf(agent, s));
    assert.equal(new Set(keys).size, MASCOT_STATES.length, `${agent}: every state is a root of its own`);
    assert.ok(keys.every((k) => k !== undefined && k !== null), `${agent}: every state has a key`);
  }
  for (const agent of agents) assert.ok(MASCOT_STATES.every((s) => keyOf(agent, 'rest') !== keyOf(agent, s)), `${agent}: rest is a root of its own`);
  assert.notEqual(keyOf('claude', 'busy'), keyOf('agy', 'busy'), 'another agent in the same state');
  assert.equal(keyOf('claude', 'busy'), keyOf('claude', 'busy'), 'a render with nothing changed keeps the root, and its animations run on');
});

// The palettes: the same drawing in other colours. A recoloured pose has the shapes of palette 1's, in the same order, and
// only the literal fills of the body and the eyes differ.

const everyFrame = (agent: string, palette: number): { name: string; frames: MascotFrame[] }[] => [
  ...MASCOT_STATES.map((s) => ({ name: `${agent} ${s}`, frames: mascotPose(agent, s, palette).frames })),
  { name: `${agent} rest`, frames: mascotRestPose(agent, palette).frames },
];
const fillsOf = (frames: readonly MascotFrame[], part: 'body' | 'eyes'): string[] => frames.flatMap((f) => f[part].map((r) => r.fill));

test('palette 1, given or not, is the very pose the mascot always had, for both agents and every state, and so is an unknown palette', () => {
  for (const agent of agents) {
    for (const s of MASCOT_STATES) {
      assert.equal(mascotPose(agent, s), MASCOTS[agent]!.poses[s], `${agent} ${s}`);
      for (const palette of [1, 0, 21, 1.5, NaN, -4]) assert.equal(mascotPose(agent, s, palette), MASCOTS[agent]!.poses[s], `${agent} ${s} palette ${palette}`);
    }
    assert.equal(mascotRestPose(agent), MASCOTS[agent]!.rest, `${agent} rest`);
    for (const palette of [1, 0, 21]) assert.equal(mascotRestPose(agent, palette), MASCOTS[agent]!.rest, `${agent} rest palette ${palette}`);
  }
});

test('a recoloured pose is built once: the same arguments give the same object, another palette another one', () => {
  for (const agent of agents) {
    assert.equal(mascotPose(agent, 'busy', 5), mascotPose(agent, 'busy', 5), agent);
    assert.notEqual(mascotPose(agent, 'busy', 5), mascotPose(agent, 'busy', 6), agent);
    assert.notEqual(mascotPose(agent, 'busy', 5), mascotPose(agent, 'question', 5), agent);
    assert.equal(mascotRestPose(agent, 5), mascotRestPose(agent, 5), agent);
    assert.notEqual(mascotRestPose(agent, 5), mascotRestPose(agent, 6), agent);
  }
});

test('an agent the panel does not know, or none, draws Clawd in a palette too', () => {
  for (const unknown of ['codex', '', null, undefined, 'constructor']) {
    assert.deepEqual(mascotPose(unknown, 'busy', 4), mascotPose('claude', 'busy', 4), String(unknown));
    assert.deepEqual(mascotRestPose(unknown, 4), mascotRestPose('claude', 4), String(unknown));
  }
});

test("a palette keeps every pose's drawing: the same rectangles in the same places, and the same tempo, mark, still frame and ring", () => {
  for (const agent of agents)
    for (const palette of [2, 9, 14, 20])
      for (const s of MASCOT_STATES) {
        const base = mascotPose(agent, s);
        const pose = mascotPose(agent, s, palette);
        assert.deepEqual({ ...pose, frames: [] }, { ...base, frames: [] }, `${agent} ${s} palette ${palette}`);
        const geometry = (fs: readonly MascotFrame[]) => fs.map((f) => ({ body: f.body.map(({ x, y, w, h }) => [x, y, w, h]), eyes: f.eyes.map(({ x, y, w, h }) => [x, y, w, h]) }));
        assert.deepEqual(geometry(pose.frames), geometry(base.frames), `${agent} ${s} palette ${palette}`);
      }
});

test("with palette 2, Clawd's busy frames carry the palette's red where they carried orange, and the eyes, the hammer and the anvil keep theirs", () => {
  const base = mascotPose('claude', 'busy').frames;
  const fuego = mascotPose('claude', 'busy', 2).frames;
  assert.ok(fillsOf(base, 'body').includes('#d97757'));
  assert.ok(!fillsOf(fuego, 'body').includes('#d97757'));
  assert.ok(fillsOf(fuego, 'body').includes('#e8452c'));
  assert.equal(fillsOf(fuego, 'body').filter((c) => c === '#e8452c').length, fillsOf(base, 'body').filter((c) => c === '#d97757').length);
  assert.deepEqual(fillsOf(fuego, 'body').filter((c) => c !== '#e8452c'), fillsOf(base, 'body').filter((c) => c !== '#d97757'), 'the props, the shadow and the limbs');
  for (const prop of ['#c6d0f5', '#838ba7', '#c08552', '#b5bfe2', '#737994', '#626880']) assert.ok(fillsOf(fuego, 'body').includes(prop), prop);
  assert.deepEqual(fillsOf(fuego, 'eyes'), fillsOf(base, 'eyes'));
  assert.ok(fillsOf(fuego, 'eyes').every((c) => c === '#232634'));
});

test('with palette 9, both mascots have the light eyes of the palette in every pose', () => {
  for (const agent of agents)
    for (const { name, frames } of everyFrame(agent, 9)) {
      assert.ok(fillsOf(frames, 'eyes').length > 0, name);
      assert.ok(fillsOf(frames, 'eyes').every((c) => c === '#e6e9ff'), name);
    }
});

test("with palette 3, Antigravity's arch has none of its own colours, and runs from the palette's light cyan at the left foot to its deep blue at the right", () => {
  const props = new Set(['#b5bfe2', '#737994', '#626880', '#c6d0f5', '#838ba7', '#c08552']);
  const archColours = new Set(everyFrame('agy', 1).flatMap(({ frames }) => fillsOf(frames, 'body')).filter((c) => c.startsWith('#') && !props.has(c)));
  assert.ok(archColours.size >= 25, `${archColours.size} colours`);
  for (const { name, frames } of everyFrame('agy', 3)) {
    const fills = fillsOf(frames, 'body').filter((c) => c.startsWith('#') && !props.has(c));
    assert.ok(fills.length > 0, name);
    for (const c of fills) assert.ok(!archColours.has(c), `${name}: ${c} is a colour of the original arch`);
  }
  // The arch standing awake: its leftmost pixel, the left foot's, and its rightmost, the right foot's.
  const rest = (f: readonly { x: number; w: number; fill: string }[]) => f.map((r, i) => ({ ...r, i })).filter((r) => r.fill.startsWith('#'));
  const first = rest(mascotRestPose('agy').frames[0]!.body);
  const left = first.reduce((a, b) => (b.x < a.x ? b : a));
  const right = first.reduce((a, b) => (b.x + b.w > a.x + a.w ? b : a));
  const mapped = mascotRestPose('agy', 3).frames[0]!.body;
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
  const distance = (a: string, b: string) => Math.hypot(...rgb(a).map((v, k) => v - rgb(b)[k]!) as [number, number, number]);
  assert.ok(distance(mapped[left.i]!.fill, '#90e0ef') < 45, `left foot ${mapped[left.i]!.fill}`);
  assert.ok(distance(mapped[right.i]!.fill, '#023e8a') < 60, `right foot ${mapped[right.i]!.fill}`);
  assert.ok(distance(mapped[left.i]!.fill, '#90e0ef') < distance(mapped[left.i]!.fill, '#023e8a'));
});

test("with a palette, Copilot CLI's head and eyes take Clawd's colours of it, while its goggles keep theirs", () => {
  const head = '#8957e5';
  const bodyFills = (palette: number) => everyFrame('copilot', palette).flatMap(({ frames }) => fillsOf(frames, 'body'));
  const base = bodyFills(1);
  // The head, and the rims and lenses of the goggles.
  for (const colour of [head, '#e6edf3', '#6e40c9']) assert.ok(base.includes(colour), colour);
  for (const palette of [2, 3, 9]) {
    const { body, eye } = MASCOT_PALETTES[palette - 1]!.claude;
    // Shape by shape: the head's colour becomes the palette's, and the goggles, the props and the shadow stay.
    assert.deepEqual(bodyFills(palette), base.map((c) => (c === head ? body : c)), `palette ${palette}`);
    const eyes = everyFrame('copilot', palette).flatMap(({ frames }) => fillsOf(frames, 'eyes'));
    assert.ok(eyes.length > 0 && eyes.every((c) => c === eye), `palette ${palette}: ${eyes[0]}`);
  }
});

test('one arch colour is one palette colour: each colour of the original arch becomes one colour of the palette, wherever it is, and the arch keeps its 25 colours or more apart', () => {
  const base = everyFrame('agy', 1).flatMap(({ frames }) => fillsOf(frames, 'body'));
  const lava = everyFrame('agy', 2).flatMap(({ frames }) => fillsOf(frames, 'body'));
  const pairs = new Map<string, string>();
  base.forEach((c, i) => {
    if (!c.startsWith('#')) return;
    assert.equal(pairs.get(c) ?? lava[i], lava[i], `${c} maps to two colours`);
    pairs.set(c, lava[i]!);
  });
  assert.ok(pairs.size >= 25, `${pairs.size} colours`);
});

test("a palette leaves the bubbles and the particles as palette 1 has them, in every pose of both agents", () => {
  for (const agent of agents)
    for (const palette of [2, 9, 11, 17])
      for (const s of MASCOT_STATES) {
        const base = mascotPose(agent, s);
        const pose = mascotPose(agent, s, palette);
        assert.deepEqual(pose.bubble, base.bubble, `${agent} ${s} palette ${palette}`);
        assert.deepEqual(pose.particles, base.particles, `${agent} ${s} palette ${palette}`);
      }
});

test("in every palette, the eyes of every pose of both agents contrast with the body next to them: a WCAG ratio of at least 2.5", () => {
  const luminance = (hex: string): number => {
    const lin = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * lin[0]! + 0.7152 * lin[1]! + 0.0722 * lin[2]!;
  };
  const ratio = (a: string, b: string): number => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi! + 0.05) / (lo! + 0.05);
  };
  const FLOOR = 2.5;
  // The anvil and the hammer have the same colours in every palette, and at the blow the hammer's head touches Clawd's right
  // eye: the eyes are set against the mascot's own body, which is what a palette chooses.
  const props = new Set(['#b5bfe2', '#737994', '#626880', '#c6d0f5', '#838ba7', '#c08552']);
  let compared = 0;
  for (let palette = 1; palette <= PALETTE_COUNT; palette++)
    for (const agent of agents)
      for (const { name, frames } of everyFrame(agent, palette))
        frames.forEach((f, i) => {
          const eyes = new Map<string, string>();
          for (const r of f.eyes) for (const c of cellsOf([r])) eyes.set(c, r.fill);
          const body = new Map<string, string>();
          for (const r of f.body) for (const c of cellsOf([r])) body.set(c, r.fill);
          for (const [cell, eye] of eyes) {
            const [x, y] = cell.split(',').map(Number) as [number, number];
            for (const next of [`${x - 1},${y}`, `${x + 1},${y}`, `${x},${y - 1}`, `${x},${y + 1}`]) {
              const around = body.get(next);
              if (!around || !around.startsWith('#') || props.has(around) || eyes.has(next)) continue;
              compared++;
              const r = ratio(eye, around);
              assert.ok(r >= FLOOR, `palette ${palette} «${MASCOT_PALETTES[palette - 1]!.name}», ${name}, frame ${i}: eye ${eye} on ${around} is ${r.toFixed(2)}`);
            }
          }
        });
  assert.ok(compared > 1000, `${compared} pairs compared`);
});
