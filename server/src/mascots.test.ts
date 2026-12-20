import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MASCOT_COLUMNS, MASCOT_FRAMES, MASCOT_ROWS, MASCOT_STATES, MASCOTS, mascotLabel, mascotPose, type MascotFrame, type MascotPose, type MascotState } from '../../shared/mascots.js';

const agents = Object.keys(MASCOTS);
const poses = (agent: string): [MascotState, MascotPose][] => MASCOT_STATES.map((s) => [s, mascotPose(agent, s)]);

/** What a frame draws without its colours, as the grid cells each layer fills: what a grey-scale capture still tells apart. */
function silhouette(f: MascotFrame): string {
  const cells = (rects: readonly { x: number; y: number; w: number; h: number }[]): string[] =>
    rects.flatMap(({ x, y, w, h }) => Array.from({ length: w * h }, (_, i) => `${x + (i % w)},${y + Math.floor(i / w)}`)).sort();
  return JSON.stringify({ body: cells(f.body), eyes: cells(f.eyes), mark: cells(f.mark) });
}

test('every mascot has a pose for each of the five states, of four frames each', () => {
  assert.ok(agents.includes('claude') && agents.includes('agy'), agents.join());
  assert.equal(MASCOT_FRAMES, 4);
  for (const agent of agents) {
    assert.deepEqual(Object.keys(MASCOTS[agent]!.poses).sort(), [...MASCOT_STATES].sort(), agent);
    for (const [state, pose] of poses(agent)) {
      assert.equal(pose.frames.length, MASCOT_FRAMES, `${agent} ${state}`);
      for (const f of pose.frames) assert.ok(f.body.length > 0, `${agent} ${state} has a body`);
    }
  }
});

test('the states ask with a ?, call with a !, finish with a check, sleep with a z and work with a hammer', () => {
  const marks = Object.fromEntries(MASCOT_STATES.map((s) => [s, agents.map((a) => mascotPose(a, s).mark)]));
  assert.deepEqual(marks, {
    question: ['?', '?'],
    attention: ['!', '!'],
    done: ['✓', '✓'],
    busy: ['hammer', 'hammer'],
    idle: ['z', 'z'],
  });
  for (const agent of agents)
    for (const [state, pose] of poses(agent))
      for (const f of pose.frames) assert.equal(f.mark.length > 0, pose.mark !== null, `${agent} ${state}: a mark is drawn exactly when the state has one`);
});

/** The grid cells a mark's rectangles fill. */
const markCells = (f: MascotFrame): Set<string> => new Set(f.mark.flatMap(({ x, y, w, h }) => Array.from({ length: w * h }, (_, i) => `${x + (i % w)},${y + Math.floor(i / w)}`)));

test('a busy mascot swings a hammer of a handle and a head, which moves in each of the four frames and clears the body', () => {
  for (const agent of agents) {
    const busy = mascotPose(agent, 'busy');
    assert.equal(busy.mark, 'hammer', agent);
    assert.equal(new Set(busy.frames.map((f) => [...markCells(f)].sort().join(';'))).size, MASCOT_FRAMES, `${agent}: the hammer is the same in two frames`);
    for (const [i, f] of busy.frames.entries()) {
      assert.ok(f.mark.length >= 2, `${agent} frame ${i}: a handle and a head`);
      const body = new Set(f.body.flatMap(({ x, y, w, h }) => Array.from({ length: w * h }, (_, k) => `${x + (k % w)},${y + Math.floor(k / w)}`)));
      for (const cell of markCells(f)) assert.ok(!body.has(cell), `${agent} frame ${i}: the hammer covers the body at ${cell}`);
    }
  }
});

test('every rectangle is inside the 16-column grid and the rows the key has room for', () => {
  assert.equal(MASCOT_COLUMNS, 16);
  for (const agent of agents)
    for (const [state, pose] of poses(agent))
      for (const [i, f] of pose.frames.entries()) {
        for (const r of [...f.body, ...f.eyes, ...f.mark]) {
          const where = `${agent} ${state} frame ${i}: ${JSON.stringify(r)}`;
          assert.ok(Number.isInteger(r.x) && Number.isInteger(r.y) && r.w > 0 && r.h > 0, where);
          assert.ok(r.x >= 0 && r.y >= MASCOT_ROWS.top && r.y + r.h <= MASCOT_ROWS.bottom, where);
        }
        // The body and the eyes stay in the 16 columns; a mark may reach one column more, as Clawd's z always did.
        for (const r of [...f.body, ...f.eyes]) assert.ok(r.x + r.w <= MASCOT_COLUMNS, `${agent} ${state} frame ${i}: ${JSON.stringify(r)}`);
        for (const r of f.mark) assert.ok(r.x + r.w <= MASCOT_COLUMNS + 1, `${agent} ${state} frame ${i}: a mark at ${JSON.stringify(r)}`);
      }
});

test('the five poses of one agent differ in shape, not only in colour, whatever the frame a still page shows', () => {
  for (const agent of agents) {
    const all = poses(agent);
    for (const [a, pa] of all)
      for (const [b, pb] of all) {
        if (a >= b) continue;
        assert.notEqual(silhouette(pa.frames[0]!), silhouette(pb.frames[0]!), `${agent}: ${a} and ${b} look alike in the first frame`);
        assert.notDeepEqual(pa.frames.map(silhouette), pb.frames.map(silhouette), `${agent}: ${a} and ${b} look alike`);
      }
  }
});

test('the frames of a pose move: no two of its four are the same drawing', () => {
  for (const agent of agents)
    for (const [state, pose] of poses(agent)) assert.equal(new Set(pose.frames.map(silhouette)).size, MASCOT_FRAMES, `${agent} ${state}`);
});

test('a mascot asleep has its eyes shut, and one at work or calling has them open', () => {
  for (const agent of agents) {
    assert.equal(mascotPose(agent, 'idle').eyes, 'closed', agent);
    assert.equal(mascotPose(agent, 'busy').eyes, 'open', agent);
    assert.equal(mascotPose(agent, 'attention').eyes, 'open', agent);
  }
});

test('an agent the panel does not know, or none, shows Clawd', () => {
  for (const unknown of ['codex', '', null, undefined]) {
    for (const s of MASCOT_STATES) assert.deepEqual(mascotPose(unknown, s), mascotPose('claude', s), `${String(unknown)} ${s}`);
  }
  // Object's own keys are no agents.
  assert.deepEqual(mascotPose('constructor', 'busy'), mascotPose('claude', 'busy'));
});

test("Antigravity's arch runs through several colours, none of them Clawd's", () => {
  const fills = (agent: string): Set<string> => new Set(poses(agent).flatMap(([, p]) => p.frames.flatMap((f) => f.body.map((r) => r.fill))));
  assert.ok(fills('agy').size >= 5, `${fills('agy').size} colours`);
  for (const fill of fills('claude')) assert.ok(!fills('agy').has(fill), fill);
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
