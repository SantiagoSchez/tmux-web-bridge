// The graph of an OpenSpec change (the capability change-graph): its artifacts, the groups of
// its tasks.md, and the rounds and findings of its review registry, laid out in four lanes.
// The hub builds the graph from the files it read on the machine (server/src/change-graph.ts);
// the panel lays it out and draws it (web/src/components/ChangeGraph.tsx).

import type { ChangeGraph, ChangeGraphEdge, ChangeGraphNode, ChangeLane } from './types.js';

/** A `## ` group of a tasks.md, as parseTaskGroups reads it. */
export interface TaskGroup {
  /** «3b» of «## 3b. Title»; none for a heading without a number. */
  number?: string;
  title: string;
  /** Its `<!-- ka-step: N -->`, when the first non-empty line after the heading holds it. */
  step?: number;
  /** The line of its heading, from 1. */
  line: number;
  done: number;
  total: number;
  /** Its section, without the heading and the marker line, trimmed of blank lines at both ends. */
  text: string;
}

// No quantifier next to another that can take the same characters: the title's trailing spaces are
// trimmed after the match, since `(.+?)\s*$` backtracks quadratically on a long run of spaces.
const HEADING = /^## (?:([0-9]+[A-Za-z]*)\.\s+)?(.*)$/;
const MARKER = /^\s*<!--\s*ka-step:\s*(\d+)\s*-->\s*$/;
// The same boxes as CHANGES_SCRIPT counts for the list (server/src/change-progress.ts).
const TICKED = /^\s*- \[[xX]\]/;
const UNTICKED = /^\s*- \[ \]/;

/**
 * The groups of a tasks.md, in its order. Text before the first `## ` belongs to no group,
 * and a heading without a number and without boxes (the untracked «Workflow follow-up») is left out.
 */
export function parseTaskGroups(text: string): TaskGroup[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const groups: TaskGroup[] = [];
  let open: { group: TaskGroup; body: string[]; seen: boolean } | null = null;
  const close = () => {
    if (!open) return;
    const body = open.body;
    while (body.length && !body[0].trim()) body.shift();
    while (body.length && !body.at(-1)!.trim()) body.pop();
    open.group.text = body.join('\n');
    if (open.group.number !== undefined || open.group.total > 0) groups.push(open.group);
    open = null;
  };
  lines.forEach((line, i) => {
    const h = HEADING.exec(line);
    const title = h?.[2].trimEnd();
    if (h && title) {
      close();
      open = { group: { number: h[1], title, line: i + 1, done: 0, total: 0, text: '' }, body: [], seen: false };
      return;
    }
    if (!open) return;
    if (!open.seen && line.trim()) {
      open.seen = true;
      const m = MARKER.exec(line);
      if (m) {
        open.group.step = Number(m[1]);
        return;
      }
    }
    if (TICKED.test(line)) {
      open.group.done++;
      open.group.total++;
    } else if (UNTICKED.test(line)) open.group.total++;
    open.body.push(line);
  });
  close();
  return groups;
}

/** What the change's folder holds: each artifact, the number of capabilities with a spec delta, and whether it skips specs. */
export interface ChangeArtifacts {
  proposal: boolean;
  design: boolean;
  tasks: boolean;
  specs: number;
  skipSpecs: boolean;
}

/** The lane of a task group: step 6 is the review, steps 7 to 10 and a group without a number the closing. */
function laneOf(g: TaskGroup): ChangeLane {
  if (g.step === 6) return 'review';
  if (g.number === undefined || (g.step !== undefined && g.step >= 7 && g.step <= 10)) return 'closing';
  return 'implementation';
}

/** A field of an untrusted object, when it is an object itself. */
const obj = (v: unknown): Record<string, unknown> | undefined => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : undefined);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v !== '' ? v : undefined);
const count = (v: unknown): number | undefined => (typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : undefined);

/**
 * The nodes and edges of a change. `tasks`: the text of its tasks.md. `review`: its review.json
 * parsed; only version 1 adds rounds and findings, its malformed fields left out.
 */
export function buildChangeGraph(input: { artifacts: ChangeArtifacts; tasks?: string; review?: unknown }): ChangeGraph {
  const { artifacts: a } = input;
  const nodes: ChangeGraphNode[] = [];
  const edges: ChangeGraphEdge[] = [];
  const link = (from: ChangeGraphNode | undefined, to: ChangeGraphNode | undefined) => {
    if (from && to) edges.push({ from: from.id, to: to.id });
  };

  const plan: ChangeGraphNode[] = [
    { id: 'a:proposal', kind: 'artifact', lane: 'plan', artifact: 'proposal', state: a.proposal ? 'done' : 'pending' },
    { id: 'a:design', kind: 'artifact', lane: 'plan', artifact: 'design', state: a.design ? 'done' : 'pending' },
    a.skipSpecs
      ? { id: 'a:specs', kind: 'artifact', lane: 'plan', artifact: 'specs', state: 'na' }
      : { id: 'a:specs', kind: 'artifact', lane: 'plan', artifact: 'specs', state: a.specs > 0 ? 'done' : 'pending', ...(a.specs > 0 ? { count: a.specs } : {}) },
    { id: 'a:tasks', kind: 'artifact', lane: 'plan', artifact: 'tasks', state: a.tasks ? 'done' : 'pending' },
  ];
  nodes.push(...plan);
  plan.slice(1).forEach((n, i) => link(plan[i], n));

  const groups: ChangeGraphNode[] = [];
  let doing = false;
  let reviewGroup: ChangeGraphNode | undefined;
  (input.tasks ? parseTaskGroups(input.tasks) : []).forEach((g, i) => {
    let state: Extract<ChangeGraphNode, { kind: 'group' }>['state'];
    if (g.total === 0) state = 'empty';
    else if (g.done === g.total) state = 'done';
    else if (!doing) {
      state = 'doing';
      doing = true;
    } else state = 'pending';
    const n: ChangeGraphNode = { id: `g:${i}`, kind: 'group', lane: laneOf(g), title: g.title, line: g.line, done: g.done, total: g.total, state, text: g.text };
    if (g.number !== undefined) n.number = g.number;
    if (g.step !== undefined) n.step = g.step;
    if (g.step === 6 && !reviewGroup) reviewGroup = n;
    groups.push(n);
  });
  nodes.push(...groups);
  link(plan.at(-1), groups[0]);
  groups.slice(1).forEach((n, i) => link(groups[i], n));

  const r = obj(input.review);
  if (r?.version === 1) {
    const rounds = new Map<number, ChangeGraphNode>();
    for (const raw of list(r.rounds)) {
      const o = obj(raw);
      const n = count(o?.n);
      if (!o || n === undefined || rounds.has(n)) continue;
      const counts: Record<string, number> = {};
      for (const [k, v] of Object.entries(obj(o.counts) ?? {})) {
        const c = count(v);
        if (c !== undefined) counts[k] = c;
      }
      const node: Extract<ChangeGraphNode, { kind: 'round' }> = { id: `r:${n}`, kind: 'round', lane: 'review', n, counts };
      const source = str(o.source);
      const mode = str(o.mode);
      const sha = str(o.sha);
      const at = str(o.at);
      if (source) node.source = source;
      if (mode) node.mode = mode;
      if (sha) node.sha = sha.slice(0, 7);
      if (at) node.at = at;
      rounds.set(n, node);
    }
    // The budget's resets and extensions sit after their round, before the next one.
    const budget = obj(r.budget);
    const marks: { node: ChangeGraphNode; key: number }[] = [];
    for (const kind of ['reset', 'extension'] as const) {
      list(budget?.[kind === 'reset' ? 'resets' : 'extensions']).forEach((raw, i) => {
        const o = obj(raw);
        const after = count(o?.afterRound);
        if (!o || after === undefined) return;
        const node: Extract<ChangeGraphNode, { kind: 'mark' }> = { id: `m:${kind}:${i}`, kind: 'mark', lane: 'review', mark: kind, afterRound: after };
        const reason = str(o.reason);
        const at = str(o.at);
        if (reason) node.reason = reason;
        if (at) node.at = at;
        marks.push({ node, key: after + 0.5 });
      });
    }
    const ordered = [...[...rounds.values()].map((node) => ({ node, key: node.kind === 'round' ? node.n : 0 })), ...marks]
      .sort((x, y) => x.key - y.key || ((x.node.kind === 'mark' && x.node.at) || '').localeCompare((y.node.kind === 'mark' && y.node.at) || ''))
      .map((o) => o.node);
    nodes.push(...ordered);
    link(reviewGroup, ordered[0]);
    ordered.slice(1).forEach((n, i) => link(ordered[i], n));

    list(r.findings).forEach((raw, i) => {
      const o = obj(raw);
      if (!o) return;
      const node: Extract<ChangeGraphNode, { kind: 'finding' }> = {
        id: `f:${i}`,
        kind: 'finding',
        lane: 'review',
        findingId: str(o.id) ?? '?',
        severity: str(o.severity) ?? '?',
        title: str(o.title) ?? '',
        state: str(o.state) ?? '',
      };
      const path = str(o.path);
      const line = count(o.line);
      const reason = str(o.reason);
      const round = count(o.round);
      const fixedIn = count(o.fixedIn);
      if (path) node.path = path;
      if (line) node.line = line;
      if (reason) node.reason = reason;
      if (round !== undefined) node.round = round;
      if (fixedIn !== undefined) node.fixedIn = fixedIn;
      nodes.push(node);
      link(round === undefined ? undefined : rounds.get(round), node);
      if (node.state === 'fixed' && fixedIn !== undefined && fixedIn !== round) link(node, rounds.get(fixedIn));
    });
  }
  return { nodes, edges };
}

/** The lanes in the order they show, top to bottom. */
export const LANES: readonly ChangeLane[] = ['plan', 'implementation', 'review', 'closing'];

/** Where each node of a graph goes: its column, its lane, and its row inside the lane. */
export interface GraphLayout {
  at: Record<string, { lane: ChangeLane; col: number; row: number }>;
  /** The number of columns. */
  cols: number;
  /** Each lane, in order, with its height in rows (at least one). */
  lanes: { lane: ChangeLane; rows: number }[];
}

/**
 * Lays a graph out: each node's column is the longest path to it from a node with no edge in,
 * so every edge goes to a later column; nodes of one lane and column stack in rows, in the
 * graph's order. Nodes on a cycle, which the graph never builds, still get a place.
 */
export function layoutGraph(graph: ChangeGraph): GraphLayout {
  const ids = new Set(graph.nodes.map((n) => n.id));
  const preds = new Map<string, string[]>();
  const succs = new Map<string, string[]>();
  for (const e of graph.edges) {
    if (!ids.has(e.from) || !ids.has(e.to)) continue;
    preds.set(e.to, [...(preds.get(e.to) ?? []), e.from]);
    succs.set(e.from, [...(succs.get(e.from) ?? []), e.to]);
  }
  const col = new Map<string, number>();
  const waiting = new Map(graph.nodes.map((n) => [n.id, preds.get(n.id)?.length ?? 0]));
  const place = (id: string) => col.set(id, Math.max(0, ...(preds.get(id) ?? []).filter((p) => col.has(p)).map((p) => col.get(p)! + 1)));
  const queue = graph.nodes.filter((n) => waiting.get(n.id) === 0).map((n) => n.id);
  const settle = () => {
    while (queue.length) {
      const id = queue.shift()!;
      if (col.has(id)) continue;
      place(id);
      for (const s of succs.get(id) ?? []) {
        const left = (waiting.get(s) ?? 0) - 1;
        waiting.set(s, left);
        if (left === 0) queue.push(s);
      }
    }
  };
  settle();
  // A cycle leaves its nodes waiting: place them in the graph's order with what is placed.
  for (const n of graph.nodes) {
    if (col.has(n.id)) continue;
    queue.push(n.id);
    settle();
  }

  const at: GraphLayout['at'] = {};
  const used = new Map<string, number>();
  const rows = new Map<ChangeLane, number>();
  for (const n of graph.nodes) {
    const c = col.get(n.id) ?? 0;
    const key = `${n.lane}:${c}`;
    const row = used.get(key) ?? 0;
    used.set(key, row + 1);
    rows.set(n.lane, Math.max(rows.get(n.lane) ?? 1, row + 1));
    at[n.id] = { lane: n.lane, col: c, row };
  }
  const cols = graph.nodes.length ? Math.max(...[...col.values()]) + 1 : 0;
  return { at, cols, lanes: LANES.map((lane) => ({ lane, rows: rows.get(lane) ?? 1 })) };
}

/**
 * Where a point of the graph lands, as an offset from the graph's top in screen pixels, when the zoom goes from
 * `from` to `to`. `lanes` holds each lane's height at 100 % without its name's band, which keeps `band` pixels on
 * screen at any zoom while the rest scales: a point inside a band keeps its offset in it, one below scales its
 * offset in the lane, and one below the last lane keeps its distance from the lanes' end.
 */
export function zoomOffsetY(lanes: readonly number[], band: number, from: number, to: number, y: number): number {
  let start = 0;
  let next = 0;
  for (const lane of lanes) {
    const d = y - start;
    if (d < band + lane * from) return next + (d < band ? d : band + ((d - band) / from) * to);
    start += band + lane * from;
    next += band + lane * to;
  }
  return next + (y - start);
}
