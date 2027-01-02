import { computed, useComputed } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { layoutGraph, zoomOffsetY } from '../../../shared/change-graph';
import { changeFacts } from '../../../shared/change-progress';
import type { ChangeEntry, ChangeGraph, ChangeGraphNode, ChangeLane, ChangeProgress, ChangesResult, HostInfo } from '../../../shared/types';
import { api } from '../api';
import { dialog, hosts, paletteOpen, sheet, taskDetail, taskLayer } from '../state';
import { openWindowKey, previewLayers, windowTabs, type FileOrigin, type PreviewLayer, type Tab } from '../windowTabs';
import { openExplorer, openFile, qs } from './Files';
import { IconChevronRight } from './icons';
import { Markdown } from './Markdown';
import { dropdownOpen } from './Select';
import { TabPage } from './TabPage';

// The tab «Cambios» of a window (the capability change-graph): the OpenSpec changes of the
// worktree of the pane it was opened from, active and archived on its branch, each a row that
// expands its graph (lanes, nodes and edges as positioned buttons over one SVG, zoomed with
// buttons, the wheel and a pinch, panned with a mouse drag), and the details of the node picked.

const NODE_W = 196;
const NODE_H = 72;
const COL_W = 236;
const ROW_H = 88;
const PAD = 14;
/** The band at the top of each lane that holds its name, in screen pixels at any zoom. */
const LANE_HEAD = 16;
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2;
/** A lane's height at 100 % without its name's band, for `rows` rows of nodes: the layout and the box both use it. */
const laneBody = (rows: number) => rows * ROW_H - (ROW_H - NODE_H) + 2 * PAD;
const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(z * 1000) / 1000));
/** A mouse drag pans the graph past this many pixels; less is a tap on the node under it. */
const DRAG_PX = 4;

const LANE_NAME: Record<ChangeLane, string> = { plan: 'Plan', implementation: 'Implementación', review: 'Revisión', closing: 'Cierre' };
const ARTIFACT_NAME = { proposal: 'Propuesta', design: 'Diseño', specs: 'Specs', tasks: 'Tareas' } as const;
const ARTIFACT_FILE = { proposal: 'proposal.md', design: 'design.md', tasks: 'tasks.md' } as const;
const GROUP_STATE = { done: 'Hecho', doing: 'En curso', pending: 'Pendiente', empty: 'Sin tareas' } as const;
const ARTIFACT_STATE = { done: 'Hecho', pending: 'Pendiente', na: 'No aplica' } as const;
const FINDING_STATE: Record<string, string> = { open: 'Abierto', fixed: 'Corregido', withdrawn: 'Retirado', dropped: 'Descartado' };
const SOURCE: Record<string, string> = { 'pre-pr': 'antes del PR', 'review-pr': 'revisión del PR', human: 'revisión humana', manual: 'manual', e2e: 'E2E', conflict: 'conflicto' };
const MODE: Record<string, string> = { full: 'completa', incremental: 'incremental', final: 'final' };
const MARK_TITLE = { reset: 'Presupuesto reiniciado', extension: 'Ronda extra' } as const;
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
type FindingNode = Extract<ChangeGraphNode, { kind: 'finding' }>;
const roundTitle = (n: RoundNode) => (n.source === 'pre-pr' ? 'Antes del PR' : `Ronda ${n.n}`);
const findingState = (s: string) => FINDING_STATE[s] ?? s;
const SEVERITY: Record<string, string> = { CRITICAL: 'Crítico', REQUIRED: 'Obligatorio', SUGGESTION: 'Sugerencia', QUESTION: 'Pregunta', NITPICK: 'Detalle' };
/** A finding's severity as the panel writes it; one the harness adds later shows as recorded. */
const severity = (s: string) => SEVERITY[s] ?? s;
const when = (at: string) => new Date(at).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' });

/** What a node says of itself to a screen reader: its title and its state. */
function nodeLabel(n: ChangeGraphNode): string {
  if (n.kind === 'artifact') return `${ARTIFACT_NAME[n.artifact]}: ${ARTIFACT_STATE[n.state]}${n.count ? `, ${n.count} ${n.count === 1 ? 'capacidad' : 'capacidades'}` : ''}`;
  if (n.kind === 'group') return `${n.number ? `${n.number}. ` : ''}${n.title}: ${GROUP_STATE[n.state]}${n.total ? `, ${n.done} de ${n.total} tareas` : ''}`;
  if (n.kind === 'round') return `${roundTitle(n)}: ${roundCounts(n.counts)}`;
  if (n.kind === 'mark') return `${MARK_TITLE[n.mark]} tras la ronda ${n.afterRound}${n.reason ? `: ${n.reason}` : ''}`;
  return `${n.findingId}, ${severity(n.severity)}: ${n.title}. ${findingState(n.state)}`;
}

/** The state class of a node, for its colour; its words say it too. */
function tone(n: ChangeGraphNode): string {
  if (n.kind === 'artifact') return n.state;
  if (n.kind === 'group') return n.state;
  if (n.kind === 'round') return 'round';
  if (n.kind === 'mark') return 'mark';
  return n.state === 'open' ? (n.severity === 'CRITICAL' || n.severity === 'REQUIRED' ? 'blocking' : 'open') : 'closed';
}

/** The node picked, with the change it belongs to. */
interface Pick {
  node: ChangeGraphNode;
  /** The change's name, which keys its row. */
  change: string;
  graph: ChangeGraph;
  /** The worktree's top folder, and the change's folder. */
  root: string;
  path: string;
}

/** What the hub reports of the changes of the origin's pane. */
function paneChanges(list: HostInfo[], origin: FileOrigin): ChangeProgress[] {
  const host = list.find((h) => h.id === origin.host);
  for (const s of host?.sessions ?? []) for (const w of s.windows) for (const p of w.panes) if (p.id === origin.pane) return p.changes ?? [];
  return [];
}

const changesUrl = (origin: FileOrigin) => `/api/openspec/changes?${qs({ host: origin.host, window: origin.window, pane: origin.pane })}`;

/** The tab «Cambios»: `focus` is the change to expand and show, again each time `at` changes. */
export function OpenSpecChanges({ tabKey, tab, focus, at }: { tabKey: string; tab: Tab; focus: string; at?: number }) {
  const origin = tab.origin;
  const [result, setResult] = useState<ChangesResult | null>(null);
  /** The number of the request `result` answers, to tell a reading started after the change was asked for. */
  const [readNo, setReadNo] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [zooms, setZooms] = useState<Record<string, number>>({});
  const [pick, setPick] = useState<Pick | null>(null);
  const seq = useRef(0);
  const rows = useRef(new Map<string, HTMLElement>());

  // Whether this tab shows, and what the hub reports of the pane's changes: a new count reads them again.
  const shown = useComputed(() => openWindowKey.value === tabKey && windowTabs.value[tabKey]?.shown === tab.id).value;
  // Made again for each origin: reopened from another pane, the tab follows that pane's changes.
  const progressOf = useMemo(() => computed(() => JSON.stringify(paneChanges(hosts.value, origin))), [origin.host, origin.pane]);
  const progress = progressOf.value;
  const facts = useMemo(() => new Map((JSON.parse(progress) as ChangeProgress[]).map((c) => [c.name, c])), [progress]);

  const load = useCallback(() => {
    const n = ++seq.current;
    api<ChangesResult>(changesUrl(origin)).then(
      (r) => {
        if (n !== seq.current) return;
        setResult(r);
        setReadNo(n);
        setError(null);
      },
      (err: Error) => n === seq.current && setError(err.message),
    );
  }, [origin.host, origin.window, origin.pane]);

  // Each time a change is asked for, read at once: the pane may now be on another worktree than the last reading's.
  const askedFrom = useRef(0);
  useEffect(() => {
    askedFrom.current = seq.current + 1;
    load();
  }, [at]);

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

  // A reading of another worktree (opened from a pane on another one, or the pane's Claude moved) starts the rows over;
  // one of the same worktree from another pane keeps what was expanded, zoomed and picked.
  const lastRoot = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!result) return;
    if (lastRoot.current !== undefined && result.root !== lastRoot.current) {
      setOpen(new Set());
      setZooms({});
      setPick(null);
    }
    lastRoot.current = result.root;
  }, [result]);

  // The change asked for (or the only one) expands and comes into view, with the first reading started after it was asked.
  const focused = useRef<number | undefined | null>(null);
  useEffect(() => {
    if (!result || readNo < askedFrom.current || focused.current === at) return;
    focused.current = at;
    const name = result.changes.some((c) => c.name === focus) ? focus : result.changes.length === 1 ? result.changes[0].name : null;
    if (!name) return;
    setOpen((s) => (s.has(name) ? s : new Set(s).add(name)));
    requestAnimationFrame(() => rows.current.get(name)?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  }, [result, readNo, focus, at]);

  // Each reading: the node picked shows as read again, or closes when it or its change is gone; a failed reading keeps it.
  useEffect(() => {
    if (!result) return;
    setPick((p) => {
      if (!p) return p;
      const entry = result.changes.find((c) => c.name === p.change);
      const node = entry?.graph.nodes.find((n) => n.id === p.node.id);
      return entry && node ? { ...p, node, graph: entry.graph, root: result.root ?? p.root, path: entry.path } : null;
    });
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
  useLayoutEffect(() => {
    if (!picking || !shown) return;
    // Only with nothing over the tab, as the explorer's preview: an open drop-down's list, a sheet,
    // a dialog, the search or the «Agentes» board take Escape first.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || dropdownOpen() || dialog.value || sheet.value || paletteOpen.value || taskLayer.value || taskDetail.value) return;
      if (root.current?.closest('[inert]') || document.querySelector('.sheet-backdrop')) return;
      e.preventDefault();
      e.stopPropagation();
      setPick(null);
    };
    addEventListener('keydown', onKey, true);
    return () => removeEventListener('keydown', onKey, true);
  }, [picking, shown]);

  /** Tapping a node: an artifact opens, anything else shows its details. */
  const act = (entry: ChangeEntry, node: ChangeGraphNode) => {
    if (node.kind !== 'artifact') return setPick({ node, change: entry.name, graph: entry.graph, root: result?.root ?? '', path: entry.path });
    if (node.state !== 'done') return;
    if (node.artifact === 'specs') openExplorer(origin, `${entry.path}/specs`);
    else openFile(origin, `${entry.path}/${ARTIFACT_FILE[node.artifact]}`);
  };
  const toggle = (name: string) => {
    const closing = open.has(name);
    setOpen((s) => {
      const next = new Set(s);
      if (!next.delete(name)) next.add(name);
      return next;
    });
    if (closing) setPick((p) => (p?.change === name ? null : p));
  };

  const worktree = result?.root?.split('/').pop();
  return (
    <TabPage title="Cambios" subtitle={worktree} class="cg-page" fill>
      <div class={`cg ${pick ? 'with-details' : ''}`} ref={root}>
        <div class="cg-main">
          {error && (
            <p class="cg-error" role="status">
              No se pudieron leer los cambios: {error}
            </p>
          )}
          {!result ? (
            !error && <p class="dim pad">Leyendo los cambios…</p>
          ) : !result.changes.length ? (
            <p class="cg-gone">Este worktree no tiene cambios de OpenSpec.</p>
          ) : (
            result.changes.map((entry) => {
              const expanded = open.has(entry.name);
              const c = entry.archived ? undefined : facts.get(entry.name);
              const line = entry.archived ? `Archivado · ${entry.archived}` : c ? changeFacts(c).join(' · ') : '';
              return (
                <section key={`${entry.name}#${entry.archived ?? ''}`} class={`cg-row ${entry.archived ? 'archived' : ''}`} ref={(el) => void (el ? rows.current.set(entry.name, el) : rows.current.delete(entry.name))}>
                  <button type="button" class="cg-row-toggle" aria-expanded={expanded} onClick={() => toggle(entry.name)}>
                    <span class={`cg-row-caret ${expanded ? 'open' : ''}`} aria-hidden="true">
                      <IconChevronRight />
                    </span>
                    <strong>☑ {entry.name}</strong>
                    {line && <span class="dim">{line}</span>}
                  </button>
                  {expanded && (
                    <GraphCanvas
                      graph={entry.graph}
                      label={`Grafo de ${entry.name}`}
                      zoom={zooms[entry.name] ?? 1}
                      onZoom={(z) => setZooms((m) => ({ ...m, [entry.name]: z }))}
                      picked={pick?.change === entry.name ? pick.node.id : null}
                      onPick={(node) => act(entry, node)}
                    />
                  )}
                </section>
              );
            })
          )}
          {/* Room for the list to scroll a low node above the details panel when it lies over the tab (D4). */}
          {pick && <div class="cg-room" aria-hidden="true" />}
        </div>
        {pick && <Details pick={pick} origin={origin} onClose={() => setPick(null)} onPick={(node) => setPick({ ...pick, node })} />}
      </div>
    </TabPage>
  );
}

let markers = 0;

/** A graph laid out in its lanes, scrolled in both directions, zoomed with its buttons, the wheel and a pinch, panned with a mouse drag. */
function GraphCanvas(props: { graph: ChangeGraph; label: string; zoom: number; onZoom: (z: number) => void; picked: string | null; onPick: (node: ChangeGraphNode) => void }) {
  const { graph, zoom, picked, onPick } = props;
  const marker = useMemo(() => `cg-arrow-${++markers}`, []);
  const scroller = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const zoomNow = useRef(zoom);
  zoomNow.current = zoom;
  const onZoom = useRef(props.onZoom);
  onZoom.current = props.onZoom;
  const pending = useRef<{ left: number; top: number } | null>(null);

  const layout = useMemo(() => layoutGraph(graph), [graph]);
  /** Each lane's height at 100 % without its band, and the graph's height at 100 %, which the box keeps at any zoom. */
  const bodies = useMemo(() => layout.lanes.map(({ rows }) => laneBody(rows)), [layout]);
  const boxHeight = bodies.reduce((h, b) => h + LANE_HEAD + b, 0);
  // Read by the wheel and pinch handlers, registered once: the lanes of the latest reading.
  const bodiesNow = useRef(bodies);
  bodiesNow.current = bodies;
  // Each lane's band is LANE_HEAD / zoom graph units, so its name keeps the same room on screen at any zoom.
  const { boxes, lanes, width, height } = useMemo(() => {
    const head = LANE_HEAD / zoom;
    const top: Partial<Record<ChangeLane, number>> = {};
    let y = 0;
    const lanes = layout.lanes.map(({ lane, rows }) => {
      const h = head + laneBody(rows);
      top[lane] = y;
      y += h;
      return { lane, top: top[lane]!, height: h };
    });
    const boxes = new Map(graph.nodes.map((n) => [n.id, { x: PAD + layout.at[n.id].col * COL_W, y: (top[n.lane] ?? 0) + head + PAD + layout.at[n.id].row * ROW_H }]));
    const width = Math.max(COL_W, 2 * PAD + layout.cols * COL_W - (COL_W - NODE_W));
    return { boxes, lanes, width, height: y };
  }, [graph, layout, zoom]);

  /** Sets the zoom, keeping the graph's point under (cx, cy), the middle by default, where it was. */
  const zoomAt = (next: number, cx?: number, cy?: number, left?: number) => {
    const el = scroller.current;
    const old = zoomNow.current;
    const z = clampZoom(next);
    if (!el || z === old) return;
    const r = el.getBoundingClientRect();
    const ox = (cx ?? r.left + el.clientWidth / 2) - r.left;
    const oy = (cy ?? r.top + el.clientHeight / 2) - r.top;
    const gx = (el.scrollLeft + ox) / old;
    // The lanes' bands keep their size while the rest scales, so the vertical offset goes lane by lane (D9).
    const y = zoomOffsetY(bodiesNow.current, LANE_HEAD, old, z, el.scrollTop + oy);
    pending.current = { left: left ?? gx * z - ox, top: y - oy };
    zoomNow.current = z;
    onZoom.current(z);
  };
  /** The lanes' names follow the scroll sideways, so each stays whole at the left of the visible part. */
  const keepNames = () => {
    const el = scroller.current;
    if (el && layer.current) layer.current.style.setProperty('--cg-sx', `${el.scrollLeft / zoomNow.current}px`);
  };
  useLayoutEffect(() => {
    const el = scroller.current;
    const p = pending.current;
    if (el && p) {
      pending.current = null;
      el.scrollLeft = Math.max(0, p.left);
      el.scrollTop = Math.max(0, p.top);
    }
    keepNames();
  }, [zoom]);

  // The pinch: touch events on a touch screen and Safari's gesture events; the wheel is handled below.
  useEffect(() => {
    let alive = true;
    let gesture: { destroy(): void } | undefined;
    void import('@use-gesture/vanilla').then(({ PinchGesture }) => {
      if (!alive || !scroller.current) return;
      gesture = new PinchGesture(scroller.current, ({ offset: [scale], origin: [ox, oy] }) => zoomAt(scale, ox, oy), {
        scaleBounds: { min: MIN_ZOOM, max: MAX_ZOOM },
        from: () => [zoomNow.current, 0],
        pointer: { touch: true },
        pinchOnWheel: false,
        preventDefault: true,
        eventOptions: { passive: false },
      });
    });
    return () => {
      alive = false;
      gesture?.destroy();
    };
  }, []);

  // The wheel zooms around the pointer, a mouse's or a trackpad's (the owner's choice, D9), and a mouse drag pans.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
      zoomAt(zoomNow.current * Math.exp(-Math.max(-50, Math.min(50, dy)) / 250), e.clientX, e.clientY);
    };
    let drag: { id: number; x: number; y: number; left: number; top: number; moved: boolean } | null = null;
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop, moved: false };
    };
    const move = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      // Released outside the graph before the drag captured the pointer: no pointerup came, so end it here.
      if (!(e.buttons & 1)) {
        drag = null;
        el.classList.remove('panning');
        return;
      }
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < DRAG_PX) return;
      if (!drag.moved) {
        drag.moved = true;
        el.setPointerCapture(e.pointerId);
        el.classList.add('panning');
      }
      el.scrollLeft = drag.left - dx;
      el.scrollTop = drag.top - dy;
    };
    const up = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const moved = drag.moved;
      drag = null;
      el.classList.remove('panning');
      if (!moved) return;
      // The click that ends a drag is not a tap on the node it started on.
      const swallow = (c: MouseEvent) => {
        c.stopPropagation();
        c.preventDefault();
      };
      el.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => el.removeEventListener('click', swallow, { capture: true }), 0);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('scroll', keepNames, { passive: true });
    return () => {
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('scroll', keepNames);
    };
  }, []);

  // It opens at its right end, where the latest work is, level with its rightmost node.
  useLayoutEffect(() => {
    const el = scroller.current;
    const spot = [...boxes.values()].reduce<{ x: number; y: number } | null>((m, b) => (!m || b.x > m.x ? b : m), null);
    if (!el || !spot) return;
    el.scrollLeft = el.scrollWidth - el.clientWidth;
    el.scrollTop = Math.max(0, (spot.y + NODE_H / 2) * zoomNow.current - el.clientHeight / 2);
    keepNames();
  }, []);

  // The tapped node stays in view once the details panel opens beside the graph or over the tab's lower part.
  useLayoutEffect(() => {
    const el = scroller.current;
    // The room revealNode added at the graph's end goes with the details.
    if (!picked) return void el?.style.removeProperty('--cg-under');
    const node = el?.querySelector<HTMLElement>(`[data-node="${CSS.escape(picked)}"]`);
    if (el && node) revealNode(el, node);
  }, [picked]);

  const fit = () => {
    const el = scroller.current;
    if (el) zoomAt((el.clientWidth - 4) / width, undefined, undefined, 0);
  };

  return (
    <div class="cg-canvas">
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
        <button type="button" class="cg-fit" onClick={() => zoomAt(1)} disabled={zoom === 1}>
          100 %
        </button>
        <button type="button" class="cg-fit" onClick={fit}>
          Ajustar
        </button>
      </div>
      <div ref={scroller} class="cg-scroll" role="group" aria-label={props.label} style={{ height: `${Math.ceil(boxHeight) + 18}px` }}>
        <div class="cg-stage" style={{ width: `${Math.ceil(width * zoom)}px`, height: `${Math.ceil(height * zoom)}px` }}>
          <div ref={layer} class="cg-layer" style={{ width: `${width}px`, height: `${height}px`, transform: `scale(${zoom})`, '--cg-inv': `${1 / zoom}` }}>
            {lanes.map((l) => (
              <div key={l.lane} class={`cg-lane lane-${l.lane}`} style={{ top: `${l.top}px`, height: `${l.height}px` }}>
                <span class="cg-lane-name" aria-hidden="true">
                  {LANE_NAME[l.lane]}
                </span>
              </div>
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
              const spot = boxes.get(n.id)!;
              const off = n.kind === 'artifact' && n.state !== 'done';
              return (
                <button
                  key={n.id}
                  type="button"
                  class={`cg-node kind-${n.kind} tone-${tone(n)} ${picked === n.id ? 'picked' : ''}`}
                  style={{ left: `${spot.x}px`, top: `${spot.y}px`, width: `${NODE_W}px`, height: `${NODE_H}px` }}
                  data-node={n.id}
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
  if (n.kind === 'mark') {
    return (
      <>
        <span class="cg-node-top">
          <span class="cg-node-kind">Presupuesto</span>
        </span>
        <span class="cg-node-title">{MARK_TITLE[n.mark]}</span>
        <span class="cg-node-foot">Tras la ronda {n.afterRound}</span>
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

/** A finding as a button of a round's details, which shows its own details. */
function FindingButton({ f, onPick }: { f: FindingNode; onPick: (node: ChangeGraphNode) => void }) {
  return (
    <li>
      <button type="button" class="cg-finding" onClick={() => onPick(f)}>
        <span class="cg-node-kind">
          {f.findingId} · {severity(f.severity)} · {findingState(f.state)}
        </span>
        <span>{f.title}</span>
      </button>
    </li>
  );
}

/** The room kept around a node scrolled into view. */
const REVEAL_PAD = 12;

/**
 * Scrolls `node` into the part of its graph that shows: the scroll container's box, less the details panel when it
 * lies over the tab (a phone), within the list of rows. The graph scrolls first and the list for what it cannot.
 * Under the panel, the list goes no further than the zoom buttons reaching its top: the graph scrolls the rest,
 * into room added at its end.
 */
function revealNode(el: HTMLElement, node: HTMLElement) {
  const box = el.getBoundingClientRect();
  const list = el.closest<HTMLElement>('.cg-main');
  const panel = el.closest('.cg')?.querySelector<HTMLElement>('.cg-details');
  const room = list?.getBoundingClientRect();
  const cover = panel && getComputedStyle(panel).position === 'absolute' ? panel.getBoundingClientRect().top : Infinity;
  const r = node.getBoundingClientRect();
  const right = box.left + el.clientWidth;
  if (r.right + REVEAL_PAD > right) el.scrollLeft += r.right + REVEAL_PAD - right;
  else if (r.left - REVEAL_PAD < box.left) el.scrollLeft -= box.left - r.left + REVEAL_PAD;
  const top = Math.max(box.top, room?.top ?? -Infinity);
  const bottom = Math.min(box.top + el.clientHeight, cover, room?.bottom ?? Infinity);
  const shift = r.bottom + REVEAL_PAD > bottom ? r.bottom + REVEAL_PAD - bottom : r.top - REVEAL_PAD < top ? r.top - REVEAL_PAD - top : 0;
  if (!shift) return;
  const before = el.scrollTop;
  el.scrollTop += shift;
  const rest = shift - (el.scrollTop - before);
  if (!list || !room || Math.abs(rest) < 1) return;
  const above = el.closest('.cg-canvas')!.getBoundingClientRect().top - room.top;
  const under = cover === Infinity ? 0 : Math.max(0, rest - Math.max(0, above));
  if (under) {
    // A graph shorter than its box scrolls only once the room also fills the box.
    el.style.setProperty('--cg-under', `${el.scrollTop + under + el.clientHeight - (el.firstElementChild as HTMLElement).offsetHeight}px`);
    el.scrollTop += under;
  }
  list.scrollTop += rest - under;
}

/** The details of the node picked, beside the graphs or over their lower half. */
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
    const all = pick.graph.nodes.filter((f): f is FindingNode => f.kind === 'finding');
    const opened = all.filter((f) => f.round === n.n);
    const fixed = all.filter((f) => f.state === 'fixed' && f.fixedIn === n.n && f.round !== n.n);
    // Opened in an earlier round and not fixed yet when this one ran: what it reviewed again.
    const still = all.filter((f) => f.round !== undefined && f.round < n.n && (f.state === 'open' || (f.state === 'fixed' && f.fixedIn !== undefined && f.fixedIn > n.n)));
    const lists: [string, FindingNode[]][] = [
      ['Abiertos en esta ronda', opened],
      ['Corregidos en esta ronda', fixed],
      ['Seguían abiertos', still],
    ];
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
              <dd>{when(n.at)}</dd>
            </>
          )}
          <dt>Hallazgos</dt>
          <dd>{roundCounts(n.counts)}</dd>
        </dl>
        {lists.map(([heading, list]) =>
          list.length ? (
            <section key={heading} class="cg-round-list">
              <h4>{heading}</h4>
              <ul class="cg-findings">
                {list.map((f) => (
                  <FindingButton key={f.id} f={f} onPick={onPick} />
                ))}
              </ul>
            </section>
          ) : null,
        )}
      </>
    );
  } else if (n.kind === 'mark') {
    title = MARK_TITLE[n.mark];
    body = (
      <dl class="cg-dl">
        <dt>Tras la ronda</dt>
        <dd>{n.afterRound}</dd>
        {n.at && (
          <>
            <dt>Fecha</dt>
            <dd>{when(n.at)}</dd>
          </>
        )}
        <dt>Motivo</dt>
        <dd>{n.reason ?? 'Sin motivo apuntado.'}</dd>
      </dl>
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
