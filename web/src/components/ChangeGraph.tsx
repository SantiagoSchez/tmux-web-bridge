import { useComputed } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { layoutGraph, windowsInFolder } from '../../../shared/change-graph';
import { changeFacts } from '../../../shared/change-progress';
import type { ChangeGraph, ChangeGraphNode, ChangeGraphResult, ChangeLane, ChangeProgress, HostInfo, WorktreeChanges } from '../../../shared/types';
import { api } from '../api';
import { openWindow } from '../router';
import { dialog, hosts, paletteOpen, sheet, STATE_LABEL, taskLayer } from '../state';
import { openWindowKey, previewLayers, windowTabs, type FileOrigin, type PreviewLayer, type Tab } from '../windowTabs';
import { openExplorer, openFile, qs } from './Files';
import { Markdown } from './Markdown';
import { dropdownOpen } from './Select';
import { TabPage } from './TabPage';

// The graph of an OpenSpec change in a window's tab (the capability change-graph): its lanes,
// nodes and edges as positioned buttons over one SVG, zoomed with buttons and a pinch, the
// details of the node picked, and the repository's other worktrees and changes under it.

const NODE_W = 196;
const NODE_H = 72;
const COL_W = 236;
const ROW_H = 88;
const PAD = 14;
/** The column of the lanes' names, kept in view while the graph scrolls sideways. */
const LABEL_W = 28;
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2;
const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(z * 1000) / 1000));

const LANE_NAME: Record<ChangeLane, string> = { plan: 'Plan', implementation: 'Implementación', review: 'Revisión', closing: 'Cierre' };
const ARTIFACT_NAME = { proposal: 'Propuesta', design: 'Diseño', specs: 'Specs', tasks: 'Tareas' } as const;
const ARTIFACT_FILE = { proposal: 'proposal.md', design: 'design.md', tasks: 'tasks.md' } as const;
const GROUP_STATE = { done: 'Hecho', doing: 'En curso', pending: 'Pendiente', empty: 'Sin tareas' } as const;
const ARTIFACT_STATE = { done: 'Hecho', pending: 'Pendiente', na: 'No aplica' } as const;
const FINDING_STATE: Record<string, string> = { open: 'Abierto', fixed: 'Corregido', withdrawn: 'Retirado', dropped: 'Descartado' };
const SOURCE: Record<string, string> = { 'pre-pr': 'antes del PR', 'review-pr': 'revisión del PR', human: 'revisión humana', manual: 'manual', e2e: 'E2E', conflict: 'conflicto' };
const MODE: Record<string, string> = { full: 'completa', incremental: 'incremental', final: 'final' };
const SEVERITY_WORDS: [string, string, string][] = [
  ['critical', 'crítico', 'críticos'],
  ['required', 'obligatorio', 'obligatorios'],
  ['suggestion', 'sugerencia', 'sugerencias'],
  ['question', 'pregunta', 'preguntas'],
  ['nitpick', 'detalle', 'detalles'],
];

/** A round's findings by severity, «1 obligatorio · 2 sugerencias», or «Sin hallazgos». */
function roundCounts(counts: Record<string, number>): string {
  const parts = SEVERITY_WORDS.flatMap(([k, one, many]) => (counts[k] ? [`${counts[k]} ${counts[k] === 1 ? one : many}`] : []));
  return parts.length ? parts.join(' · ') : 'Sin hallazgos';
}

type RoundNode = Extract<ChangeGraphNode, { kind: 'round' }>;
const roundTitle = (n: RoundNode) => (n.source === 'pre-pr' ? 'Antes del PR' : `Ronda ${n.n}`);
const findingState = (s: string) => FINDING_STATE[s] ?? s;
const SEVERITY: Record<string, string> = { CRITICAL: 'Crítico', REQUIRED: 'Obligatorio', SUGGESTION: 'Sugerencia', QUESTION: 'Pregunta' };
/** A finding's severity as the panel writes it; one the harness adds later shows as recorded. */
const severity = (s: string) => SEVERITY[s] ?? s;

/** What a node says of itself to a screen reader: its title and its state. */
function nodeLabel(n: ChangeGraphNode): string {
  if (n.kind === 'artifact') return `${ARTIFACT_NAME[n.artifact]}: ${ARTIFACT_STATE[n.state]}${n.count ? `, ${n.count} ${n.count === 1 ? 'capacidad' : 'capacidades'}` : ''}`;
  if (n.kind === 'group') return `${n.number ? `${n.number}. ` : ''}${n.title}: ${GROUP_STATE[n.state]}${n.total ? `, ${n.done} de ${n.total} tareas` : ''}`;
  if (n.kind === 'round') return `${roundTitle(n)}: ${roundCounts(n.counts)}`;
  return `${n.findingId}, ${severity(n.severity)}: ${n.title}. ${findingState(n.state)}`;
}

/** The state class of a node, for its colour; its words say it too. */
function tone(n: ChangeGraphNode): string {
  if (n.kind === 'artifact') return n.state;
  if (n.kind === 'group') return n.state;
  if (n.kind === 'round') return 'round';
  return n.state === 'open' ? (n.severity === 'CRITICAL' || n.severity === 'REQUIRED' ? 'blocking' : 'open') : 'closed';
}

/** The node picked, with the change it belongs to: the window's own or one of a collapsed lane. */
interface Pick {
  node: ChangeGraphNode;
  /** Which graph it is of: `own`, the tab's change, or `<worktree>#<change>` of an expanded row. */
  key: string;
  graph: ChangeGraph;
  /** The worktree the change is in, and its folder. */
  root: string;
  path: string;
}

/** What the hub reports of the change `name` on the origin's pane. */
function paneChange(list: HostInfo[], origin: FileOrigin, name: string): ChangeProgress | undefined {
  const host = list.find((h) => h.id === origin.host);
  for (const s of host?.sessions ?? []) for (const w of s.windows) for (const p of w.panes) if (p.id === origin.pane) return p.changes?.find((c) => c.name === name);
  return undefined;
}

const changeUrl = (origin: FileOrigin, change: string, worktree?: string) =>
  `/api/openspec/change?${qs({ host: origin.host, window: origin.window, pane: origin.pane, change, worktree })}`;

/** What tapping a node does: an artifact opens, anything else shows its details. */
function useNodeAction(origin: FileOrigin, setPick: (p: Pick | null) => void) {
  return useCallback(
    (node: ChangeGraphNode, ctx: Omit<Pick, 'node'>) => {
      if (node.kind !== 'artifact') return setPick({ ...ctx, node });
      if (node.state !== 'done') return;
      if (node.artifact === 'specs') openExplorer(origin, `${ctx.path}/specs`);
      else openFile(origin, `${ctx.path}/${ARTIFACT_FILE[node.artifact]}`);
    },
    [origin.host, origin.window, origin.pane],
  );
}

/** The tab of a change's graph. */
export function ChangeGraphView({ tabKey, tab, name }: { tabKey: string; tab: Tab; name: string }) {
  const origin = tab.origin;
  const [result, setResult] = useState<ChangeGraphResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pick, setPick] = useState<Pick | null>(null);
  const [tick, setTick] = useState(0);
  const seq = useRef(0);

  // Whether this tab shows, and what the hub reports of the change on the pane: a new count reads it again.
  const shown = useComputed(() => openWindowKey.value === tabKey && windowTabs.value[tabKey]?.shown === tab.id).value;
  const progress = useComputed(() => JSON.stringify(paneChange(hosts.value, origin, name) ?? null)).value;
  const own = useMemo(() => paneChange(hosts.peek(), origin, name), [progress]);

  const load = useCallback(() => {
    const n = ++seq.current;
    api<ChangeGraphResult>(changeUrl(origin, name)).then(
      (r) => {
        if (n !== seq.current) return;
        setResult(r);
        setError(null);
        setTick((t) => t + 1);
      },
      (err: Error) => n === seq.current && setError(err.message),
    );
  }, [origin.host, origin.window, origin.pane, name]);

  useEffect(() => {
    if (!shown) return;
    load();
    const again = () => !document.hidden && load();
    const timer = setInterval(again, 15_000);
    document.addEventListener('visibilitychange', again);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', again);
    };
  }, [shown, load]);
  const seenProgress = useRef(progress);
  useEffect(() => {
    if (progress === seenProgress.current) return;
    seenProgress.current = progress;
    if (shown) load();
  }, [progress, shown, load]);

  /**
   * A new reading of a graph (null: it failed, or its row collapsed): the node picked in it shows as read
   * again, or closes when it, its change or its graph is gone.
   */
  const follow = useCallback((key: string, r: ChangeGraphResult | null) => {
    setPick((p) => {
      if (!p || p.key !== key) return p;
      if (!r || r.state !== 'active') return null;
      const node = r.graph.nodes.find((n) => n.id === p.node.id);
      return node ? { ...p, node, graph: r.graph, root: r.root, path: r.path } : null;
    });
  }, []);
  // A failed reading of the tab's own graph keeps it, and its details with it.
  useEffect(() => {
    if (result) follow('own', result);
  }, [result]);

  // The details are a layer of the back button over this tab, and Escape closes them.
  const owner = `${tabKey}#${tab.id}`;
  const picking = pick !== null;
  useLayoutEffect(() => {
    if (!picking) return;
    const mine: PreviewLayer = { owner, close: () => setPick(null) };
    previewLayers.value = [...previewLayers.value, mine];
    return () => void (previewLayers.value = previewLayers.value.filter((p) => p !== mine));
  }, [picking, owner]);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!picking || !shown) return;
    // Only with nothing over the tab, as the explorer's preview: an open drop-down's list, a sheet,
    // a dialog, the search or the «Tareas» board take Escape first.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || dropdownOpen() || dialog.value || sheet.value || paletteOpen.value || taskLayer.value) return;
      if (root.current?.closest('[inert]') || document.querySelector('.sheet-backdrop')) return;
      e.preventDefault();
      e.stopPropagation();
      setPick(null);
    };
    addEventListener('keydown', onKey, true);
    return () => removeEventListener('keydown', onKey, true);
  }, [picking, shown]);

  const act = useNodeAction(origin, setPick);
  const mine = result?.worktrees.find((w) => w.own);
  const subtitle = [mine?.name, mine?.branch, ...(own ? changeFacts(own).slice(1) : [])].filter(Boolean).join(' · ');

  return (
    <TabPage title={name} subtitle={subtitle || undefined} class="cg-page" fill>
      <div class={`cg ${pick ? 'with-details' : ''}`} ref={root}>
        <div class="cg-main">
          {error && (
            <p class="cg-error" role="status">
              No se pudo leer el cambio: {error}
            </p>
          )}
          {!result ? (
            !error && <p class="dim pad">Leyendo el cambio…</p>
          ) : result.state === 'gone' ? (
            <p class="cg-gone">«{name}» ya no es un cambio activo.</p>
          ) : (
            <GraphCanvas
              graph={result.graph}
              label={`Grafo de ${name}`}
              zoom={zoom}
              onZoom={setZoom}
              picked={pick?.key === 'own' ? pick.node.id : null}
              onPick={(node) => act(node, { key: 'own', graph: result.graph, root: result.root, path: result.path })}
              height="min(var(--cg-h), 68cqh)"
            />
          )}
          {result && <OtherLanes result={result} name={name} origin={origin} tick={tick} pick={pick} onPick={act} onResult={follow} />}
        </div>
        {pick && <Details pick={pick} origin={origin} onClose={() => setPick(null)} onPick={(node) => act(node, pick)} />}
      </div>
    </TabPage>
  );
}

let markers = 0;

/** A graph laid out in its lanes, scrolled in both directions and zoomed with its buttons and a pinch. */
function GraphCanvas(props: {
  graph: ChangeGraph;
  label: string;
  zoom: number;
  onZoom: (z: number) => void;
  picked: string | null;
  onPick: (node: ChangeGraphNode) => void;
  /** Its height at most, as CSS; `--cg-h` is the graph's own height at the zoom. */
  height: string;
}) {
  const { graph, zoom, picked, onPick } = props;
  const marker = useMemo(() => `cg-arrow-${++markers}`, []);
  const scroller = useRef<HTMLDivElement>(null);
  const zoomNow = useRef(zoom);
  zoomNow.current = zoom;
  const onZoom = useRef(props.onZoom);
  onZoom.current = props.onZoom;
  const pending = useRef<{ left: number; top: number } | null>(null);

  const { boxes, lanes, width, height } = useMemo(() => {
    const layout = layoutGraph(graph);
    const top: Partial<Record<ChangeLane, number>> = {};
    let y = 0;
    const lanes = layout.lanes.map(({ lane, rows }) => {
      const h = rows * ROW_H - (ROW_H - NODE_H) + 2 * PAD;
      top[lane] = y;
      y += h;
      return { lane, top: top[lane]!, height: h };
    });
    const boxes = new Map(graph.nodes.map((n) => [n.id, { x: PAD + layout.at[n.id].col * COL_W, y: (top[n.lane] ?? 0) + PAD + layout.at[n.id].row * ROW_H }]));
    const width = Math.max(COL_W, 2 * PAD + layout.cols * COL_W - (COL_W - NODE_W));
    return { boxes, lanes, width, height: y };
  }, [graph]);

  /** Sets the zoom, keeping the graph's point under (cx, cy), the middle by default, where it was. */
  const zoomAt = (next: number, cx?: number, cy?: number, left?: number) => {
    const el = scroller.current;
    const old = zoomNow.current;
    const z = clampZoom(next);
    if (!el || z === old) return;
    const r = el.getBoundingClientRect();
    const ox = (cx ?? r.left + el.clientWidth / 2) - r.left;
    const oy = (cy ?? r.top + el.clientHeight / 2) - r.top;
    const gx = (el.scrollLeft + ox - LABEL_W) / old;
    const gy = (el.scrollTop + oy) / old;
    pending.current = { left: left ?? gx * z + LABEL_W - ox, top: gy * z - oy };
    zoomNow.current = z;
    onZoom.current(z);
  };
  useLayoutEffect(() => {
    const el = scroller.current;
    const p = pending.current;
    if (!el || !p) return;
    pending.current = null;
    el.scrollLeft = Math.max(0, p.left);
    el.scrollTop = Math.max(0, p.top);
  }, [zoom]);

  // The pinch: touch events on a touch screen, Safari's gesture events and Ctrl with the wheel on a computer.
  useEffect(() => {
    let alive = true;
    let gesture: { destroy(): void } | undefined;
    void import('@use-gesture/vanilla').then(({ PinchGesture }) => {
      if (!alive || !scroller.current) return;
      gesture = new PinchGesture(
        scroller.current,
        ({ event, offset: [scale], origin: [ox, oy] }) => {
          if (!(event instanceof WheelEvent)) return zoomAt(scale, ox, oy);
          // The library doubles the zoom for each notch of a mouse wheel (deltaY 100): a notch is ±20 % here,
          // and a trackpad's small steps stay smooth.
          const dy = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
          zoomAt(zoomNow.current * Math.exp(-Math.max(-50, Math.min(50, dy)) / 250), ox, oy);
        },
        {
        scaleBounds: { min: MIN_ZOOM, max: MAX_ZOOM },
        from: () => [zoomNow.current, 0],
        pointer: { touch: true },
        preventDefault: true,
        eventOptions: { passive: false },
        },
      );
    });
    return () => {
      alive = false;
      gesture?.destroy();
    };
  }, []);

  // It opens on the group in progress, or on its last node when none is.
  useLayoutEffect(() => {
    const el = scroller.current;
    const doing = graph.nodes.find((n) => n.kind === 'group' && n.state === 'doing');
    const last = [...boxes.entries()].reduce<[string, { x: number; y: number }] | null>((m, e) => (!m || e[1].x > m[1].x ? e : m), null);
    const at = doing ? boxes.get(doing.id) : last?.[1];
    if (!el || !at) return;
    el.scrollLeft = Math.max(0, (at.x + NODE_W / 2) * zoomNow.current + LABEL_W - el.clientWidth / 2);
    el.scrollTop = Math.max(0, (at.y + NODE_H / 2) * zoomNow.current - el.clientHeight / 2);
  }, []);

  const fit = () => {
    const el = scroller.current;
    if (el) zoomAt((el.clientWidth - LABEL_W - 4) / width, undefined, undefined, 0);
  };

  return (
    <div class="cg-canvas">
      <div
        ref={scroller}
        class="cg-scroll"
        role="group"
        aria-label={props.label}
        style={{ '--cg-h': `${Math.ceil(height * zoom) + 18}px`, height: props.height }}
      >
        <div class="cg-sizer">
          <div class="cg-lane-names" aria-hidden="true">
            {lanes.map((l) => (
              <div key={l.lane} class={`cg-lane-name lane-${l.lane}`} style={{ height: `${l.height * zoom}px` }}>
                <span>{LANE_NAME[l.lane]}</span>
              </div>
            ))}
          </div>
          <div class="cg-stage" style={{ width: `${Math.ceil(width * zoom)}px`, height: `${Math.ceil(height * zoom)}px` }}>
          <div class="cg-layer" style={{ width: `${width}px`, height: `${height}px`, transform: `scale(${zoom})` }}>
            {lanes.map((l) => (
              <div key={l.lane} class={`cg-lane lane-${l.lane}`} style={{ top: `${l.top}px`, height: `${l.height}px` }} />
            ))}
            <svg class="cg-edges" width={width} height={height} aria-hidden="true">
              <defs>
                <marker id={marker} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M0 0L8 4L0 8z" />
                </marker>
              </defs>
              {graph.edges.map((e) => {
                const a = boxes.get(e.from);
                const b = boxes.get(e.to);
                if (!a || !b) return null;
                const x1 = a.x + NODE_W;
                const y1 = a.y + NODE_H / 2;
                const x2 = b.x - 2;
                const y2 = b.y + NODE_H / 2;
                const c = Math.max(24, (x2 - x1) / 2);
                const to = graph.nodes.find((n) => n.id === e.to);
                const live = to && (tone(to) === 'doing' || tone(to) === 'blocking');
                return <path key={`${e.from}>${e.to}`} class={`cg-edge ${live ? 'live' : ''}`} d={`M${x1} ${y1}C${x1 + c} ${y1} ${x2 - c} ${y2} ${x2} ${y2}`} marker-end={`url(#${marker})`} />;
              })}
            </svg>
            {graph.nodes.map((n) => {
              const at = boxes.get(n.id)!;
              const off = n.kind === 'artifact' && n.state !== 'done';
              return (
                <button
                  key={n.id}
                  type="button"
                  class={`cg-node kind-${n.kind} tone-${tone(n)} ${picked === n.id ? 'picked' : ''}`}
                  style={{ left: `${at.x}px`, top: `${at.y}px`, width: `${NODE_W}px`, height: `${NODE_H}px` }}
                  aria-label={nodeLabel(n)}
                  aria-disabled={off || undefined}
                  aria-pressed={n.kind === 'artifact' ? undefined : picked === n.id}
                  onClick={() => onPick(n)}
                  onFocus={(e) => e.currentTarget.matches(':focus-visible') && e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })}
                >
                  <NodeBody node={n} />
                </button>
              );
            })}
          </div>
          </div>
        </div>
      </div>
      <div class="cg-zoom" role="toolbar" aria-label="Zoom del grafo">
        <button type="button" class="icon-btn" aria-label="Alejar" onClick={() => zoomAt(zoom - 0.1)} disabled={zoom <= MIN_ZOOM}>
          −
        </button>
        <span class="cg-zoom-pct" aria-live="polite">
          {Math.round(zoom * 100)} %
        </span>
        <button type="button" class="icon-btn" aria-label="Acercar" onClick={() => zoomAt(zoom + 0.1)} disabled={zoom >= MAX_ZOOM}>
          +
        </button>
        <button type="button" class="cg-fit" onClick={fit}>
          Ajustar
        </button>
      </div>
    </div>
  );
}

/** What a node shows inside its box. */
function NodeBody({ node: n }: { node: ChangeGraphNode }) {
  if (n.kind === 'artifact') {
    return (
      <>
        <span class="cg-node-top">
          <span class="cg-node-kind">Plan</span>
          <span class="cg-chip">{ARTIFACT_STATE[n.state]}</span>
        </span>
        <span class="cg-node-title">{ARTIFACT_NAME[n.artifact]}</span>
        <span class="cg-node-foot">{n.count ? `${n.count} ${n.count === 1 ? 'capacidad' : 'capacidades'}` : ''}</span>
      </>
    );
  }
  if (n.kind === 'group') {
    return (
      <>
        <span class="cg-node-top">
          <span class="cg-node-kind">{n.number ?? '·'}</span>
          {n.state !== 'empty' && <span class="cg-chip">{GROUP_STATE[n.state]}</span>}
        </span>
        <span class="cg-node-title">{n.title}</span>
        <span class="cg-node-foot">
          {n.total ? (
            <>
              <span>
                {n.done}/{n.total}
              </span>
              <span class="cg-bar">
                <span style={{ width: `${(100 * n.done) / n.total}%` }} />
              </span>
            </>
          ) : (
            'Sin tareas'
          )}
        </span>
      </>
    );
  }
  if (n.kind === 'round') {
    const source = n.source && n.source !== 'pre-pr' && n.source !== 'review-pr' ? (SOURCE[n.source] ?? n.source) : '';
    return (
      <>
        <span class="cg-node-top">
          <span class="cg-node-kind">{source || 'Revisión'}</span>
          {n.sha && <span class="cg-sha">{n.sha}</span>}
        </span>
        <span class="cg-node-title">{roundTitle(n)}</span>
        <span class="cg-node-foot">{roundCounts(n.counts)}</span>
      </>
    );
  }
  return (
    <>
      <span class="cg-node-top">
        <span class="cg-node-kind">
          {n.findingId} · {severity(n.severity)}
        </span>
        <span class="cg-chip">{findingState(n.state)}</span>
      </span>
      <span class="cg-node-title two">{n.title}</span>
    </>
  );
}

/** The details of the node picked, beside the graph or over its lower half. */
function Details({ pick, origin, onClose, onPick }: { pick: Pick; origin: FileOrigin; onClose: () => void; onPick: (node: ChangeGraphNode) => void }) {
  const n = pick.node;
  let title: string;
  let body: ComponentChildren;
  if (n.kind === 'group') {
    title = `${n.number ? `${n.number}. ` : ''}${n.title}`;
    body = (
      <>
        <p class="cg-facts">
          {n.state !== 'empty' && <span class={`cg-chip tone-${n.state}`}>{GROUP_STATE[n.state]}</span>}
          <span>{n.total ? `${n.done} de ${n.total} tareas` : 'Sin tareas'}</span>
        </p>
        {n.text ? <Markdown text={n.text} imagesAsLinks /> : <p class="dim">Este grupo no tiene texto.</p>}
      </>
    );
  } else if (n.kind === 'finding') {
    title = n.findingId;
    body = (
      <>
        <p class="cg-facts">
          <span class="cg-chip">{severity(n.severity)}</span>
          <span class={`cg-chip tone-${tone(n)}`}>{findingState(n.state)}</span>
        </p>
        <p class="cg-finding-title">{n.title}</p>
        <dl class="cg-dl">
          {n.path && (
            <>
              <dt>Fichero</dt>
              <dd>
                <code>
                  {n.path}
                  {n.line ? `:${n.line}` : ''}
                </code>
              </dd>
            </>
          )}
          {n.round !== undefined && (
            <>
              <dt>Abierto en</dt>
              <dd>Ronda {n.round}</dd>
            </>
          )}
          {n.fixedIn !== undefined && n.state === 'fixed' && (
            <>
              <dt>Corregido en</dt>
              <dd>Ronda {n.fixedIn}</dd>
            </>
          )}
          {n.reason && (
            <>
              <dt>Motivo</dt>
              <dd>{n.reason}</dd>
            </>
          )}
        </dl>
        {n.path && (
          <button type="button" class="btn" onClick={() => openFile(origin, `${pick.root}/${n.path}`, n.line)}>
            Abrir el fichero
          </button>
        )}
      </>
    );
  } else if (n.kind === 'round') {
    title = roundTitle(n);
    const findings = pick.graph.nodes.filter((f): f is Extract<ChangeGraphNode, { kind: 'finding' }> => f.kind === 'finding' && f.round === n.n);
    body = (
      <>
        <dl class="cg-dl">
          {n.source && (
            <>
              <dt>Origen</dt>
              <dd>{SOURCE[n.source] ?? n.source}</dd>
            </>
          )}
          {n.mode && (
            <>
              <dt>Modo</dt>
              <dd>{MODE[n.mode] ?? n.mode}</dd>
            </>
          )}
          {n.sha && (
            <>
              <dt>Commit</dt>
              <dd>
                <code>{n.sha}</code>
              </dd>
            </>
          )}
          {n.at && (
            <>
              <dt>Fecha</dt>
              <dd>{new Date(n.at).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' })}</dd>
            </>
          )}
          <dt>Hallazgos</dt>
          <dd>{roundCounts(n.counts)}</dd>
        </dl>
        {findings.length > 0 && (
          <ul class="cg-findings">
            {findings.map((f) => (
              <li key={f.id}>
                <button type="button" class="cg-finding" onClick={() => onPick(f)}>
                  <span class="cg-node-kind">
                    {f.findingId} · {severity(f.severity)} · {findingState(f.state)}
                  </span>
                  <span>{f.title}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </>
    );
  } else return null;
  return (
    <aside class="cg-details" aria-label={`Detalles de ${title}`}>
      <div class="cg-details-head">
        <h3>{title}</h3>
        <button type="button" class="icon-btn" aria-label="Cerrar los detalles" onClick={onClose}>
          ×
        </button>
      </div>
      <div class="cg-details-body">{body}</div>
    </aside>
  );
}

/** The repository's other worktrees, then the other changes of the window's own, as collapsed rows. */
function OtherLanes(props: {
  result: ChangeGraphResult;
  name: string;
  origin: FileOrigin;
  tick: number;
  pick: Pick | null;
  onPick: (node: ChangeGraphNode, ctx: Omit<Pick, 'node'>) => void;
  onResult: (key: string, r: ChangeGraphResult | null) => void;
}) {
  const { result, name, origin } = props;
  const [open, setOpen] = useState<Set<string>>(new Set());
  const sessions = useComputed(() => hosts.value.find((h) => h.id === origin.host)?.sessions ?? []).value;
  const rows: { wt: WorktreeChanges; changes: ChangeProgress[] }[] = [
    ...result.worktrees.filter((w) => !w.own).map((wt) => ({ wt, changes: wt.changes })),
    ...result.worktrees.filter((w) => w.own && w.changes.some((c) => c.name !== name)).map((wt) => ({ wt, changes: wt.changes.filter((c) => c.name !== name) })),
  ];
  if (!rows.length) return null;
  const toggle = (key: string) =>
    setOpen((s) => {
      const next = new Set(s);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  return (
    <section class="cg-others" aria-label="Otros worktrees y cambios del repositorio">
      <h3 class="cg-others-title">{result.worktrees.length > 1 ? 'En paralelo' : 'Otros cambios'}</h3>
      {rows.map(({ wt, changes }) => {
        const windows = windowsInFolder(sessions, wt.path, result.worktrees.map((w) => w.path));
        return (
          <div key={wt.path} class="cg-row">
            <div class="cg-row-head">
              <strong>{wt.name}</strong>
              {wt.branch && <span class="dim"> · {wt.branch}</span>}
            </div>
            {changes.length === 0 ? (
              <p class="dim cg-row-none">Sin cambios activos</p>
            ) : (
              changes.map((c) => {
                const key = `${wt.path}#${c.name}`;
                const expanded = open.has(key);
                const facts = changeFacts(c);
                return (
                  <div key={key} class="cg-row-change">
                    <button type="button" class="cg-row-toggle" aria-expanded={expanded} onClick={() => toggle(key)}>
                      <span aria-hidden="true">{expanded ? '▾' : '▸'}</span>
                      <span>☑ {c.name}</span>
                      {facts.length > 0 && <span class="dim">{facts.join(' · ')}</span>}
                    </button>
                    {expanded && <NestedGraph origin={origin} worktree={wt.path} change={c.name} tick={props.tick} pick={props.pick} onPick={props.onPick} onResult={props.onResult} />}
                  </div>
                );
              })
            )}
            {windows.length > 0 && (
              <div class="cg-row-windows">
                {windows.map(({ window: w }) => (
                  <button key={w.id} type="button" class="cg-win" onClick={() => openWindow(origin.host, w.id)}>
                    <span>{w.name}</span>
                    {w.state && <span class={`state-chip state-${w.state}`}>{STATE_LABEL[w.state]}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}

/** The graph of a change of a collapsed lane, read from its worktree when expanded and with each reading of the tab. */
function NestedGraph(props: {
  origin: FileOrigin;
  worktree: string;
  change: string;
  tick: number;
  pick: Pick | null;
  onPick: (node: ChangeGraphNode, ctx: Omit<Pick, 'node'>) => void;
  /** Each reading, null when it failed and when the row collapses, so the details picked in it follow. */
  onResult: (key: string, r: ChangeGraphResult | null) => void;
}) {
  const { origin, worktree, change, onResult } = props;
  const key = `${worktree}#${change}`;
  useEffect(() => () => onResult(key, null), [key]);
  const [result, setResult] = useState<ChangeGraphResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0.75);
  useEffect(() => {
    let alive = true;
    api<ChangeGraphResult>(changeUrl(origin, change, worktree)).then(
      (r) => {
        if (!alive) return;
        setResult(r);
        setError(null);
        onResult(key, r);
      },
      // A worktree no longer of the repository, or a failed reading: the error alone, never an old graph.
      (err: Error) => {
        if (!alive) return;
        setResult(null);
        setError(err.message);
        onResult(key, null);
      },
    );
    return () => {
      alive = false;
    };
  }, [props.tick, worktree, change]);
  if (error) return <p class="cg-error">{error}</p>;
  if (!result) return <p class="dim pad">Leyendo el cambio…</p>;
  if (result.state === 'gone') return <p class="cg-gone">«{change}» ya no es un cambio activo.</p>;
  const ctx = { key, graph: result.graph, root: result.root, path: result.path };
  return (
    <div class="cg-nested">
      <GraphCanvas
        graph={result.graph}
        label={`Grafo de ${change}`}
        zoom={zoom}
        onZoom={setZoom}
        picked={props.pick?.key === key ? props.pick.node.id : null}
        onPick={(node) => props.onPick(node, ctx)}
        height="min(var(--cg-h), 360px)"
      />
    </div>
  );
}
