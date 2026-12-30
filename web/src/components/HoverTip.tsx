import { signal } from '@preact/signals';
import { type ComponentChildren, Fragment } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { ALL_STATS_SHOWN, diskHigh, diskText, formatGB, formatPct, memUsedText, statsItems, visibleStats, type StatsItem } from '../../../shared/machine-stats';
import { tipPosition, type TipPlace } from '../../../shared/tip-position';
import { windowCountText } from '../../../shared/vocabulary';
import { windowDetails } from '../../../shared/window-details';
import { hosts, hubSettings, machineStats, multiHost, spacePaletteOf } from '../state';
import { ago } from '../time';
import { IconBranch, IconWorktree } from './icons';
import { StateIcon } from './Mascot';

// The details of a row of the list (a window, a space, a pane of the folded list) after the
// mouse rests on it: what the row cuts with «…», whole. The buttons of the top bar show their
// name and shortcut the same way. One at a time, mounted once in App. Only with a mouse; touch
// keeps the rows as they are.

interface Tip {
  key: string;
  anchor: DOMRect;
  /** Where it goes from its anchor; beside it unless said. */
  place?: TipPlace;
  /** What it shows, read on every render so it follows the hub; null once that is gone. */
  render: () => ComponentChildren | null;
}

const hoverTip = signal<Tip | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined;
let waiting: string | null = null;

/** How long the mouse rests on a row before its details show. */
const TIP_DELAY = 200;

function cancel(key: string): void {
  if (waiting === key) {
    clearTimeout(timer);
    waiting = null;
  }
}

/** The tip a tap closed last, where that tap landed and when: its own click must not open it again. */
let closedByTap: { key: string; target: Node; at: number } | null = null;

/**
 * Shows `render` next to `el` at once, for a tap on a touch screen (no mouse to rest). The
 * tip's own listeners, added once it shows, close it on the next tap anywhere, this element
 * included: a tap on it while its tip shows only closes it.
 */
export function showHoverTip(key: string, el: HTMLElement, render: () => ComponentChildren | null): void {
  clearTimeout(timer);
  waiting = null;
  const closed = closedByTap;
  closedByTap = null;
  if (closed?.key === key && el.contains(closed.target) && Date.now() - closed.at < 1000) return;
  hoverTip.value = { key, anchor: el.getBoundingClientRect(), render };
}

/** Hides the open tip and drops the one waiting, as when a row starts being dragged. */
export function hideHoverTip(): void {
  clearTimeout(timer);
  waiting = null;
  hoverTip.value = null;
}

/**
 * The handlers that show `render` next to the element they go on once the mouse has rested
 * on it, and hide it when the mouse leaves. `key` names what it describes.
 */
export function useHoverTip(key: string, render: () => ComponentChildren | null, place?: TipPlace) {
  useEffect(() => () => cancel(key), [key]);
  return {
    onPointerEnter: (e: PointerEvent) => {
      // The input itself, not the device: a touch screen's taps are 'touch' even on a laptop with a mouse.
      if (e.pointerType !== 'mouse') return;
      // A button held: a row being dragged over the others, not a rest.
      if (e.buttons) return;
      const el = e.currentTarget as HTMLElement;
      clearTimeout(timer);
      waiting = key;
      timer = setTimeout(() => {
        waiting = null;
        hoverTip.value = { key, anchor: el.getBoundingClientRect(), place, render };
      }, TIP_DELAY);
    },
    onPointerLeave: () => {
      cancel(key);
      if (hoverTip.value?.key === key) hoverTip.value = null;
    },
    // A click on the row is an action, not a rest: the tip it was waiting for does not come after it.
    onPointerDown: () => cancel(key),
  };
}

/** The open tooltip, if any. */
export function HoverTip() {
  const tip = hoverTip.value;
  return tip ? <TipBox key={tip.key} tip={tip} /> : null;
}

/** Where its place says and inside the screen; it closes on a click, Escape, a scroll or a resize. */
function TipBox({ tip }: { tip: Tip }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const content = tip.render();
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const next = tipPosition(tip.anchor, { width: el.offsetWidth, height: el.offsetHeight }, { width: innerWidth, height: innerHeight }, tip.place);
    if (next.left !== pos?.left || next.top !== pos?.top) setPos(next);
  });
  useEffect(() => {
    if (content == null) hoverTip.value = null;
  });
  useEffect(() => {
    const close = () => (hoverTip.value = null);
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.target instanceof Node) closedByTap = { key: tip.key, target: e.target, at: Date.now() };
      close();
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    addEventListener('pointerdown', down, true);
    // Capture: xterm stops the Escape it handles, and the terminal usually has the focus. The key still reaches it.
    addEventListener('keydown', key, true);
    addEventListener('scroll', close, true);
    addEventListener('resize', close);
    addEventListener('blur', close);
    return () => {
      removeEventListener('pointerdown', down, true);
      removeEventListener('keydown', key, true);
      removeEventListener('scroll', close, true);
      removeEventListener('resize', close);
      removeEventListener('blur', close);
    };
  }, []);
  if (content == null) return null;
  return (
    <div ref={ref} class="hover-tip" role="tooltip" style={pos ? { left: `${pos.left}px`, top: `${pos.top}px` } : { visibility: 'hidden', left: '0px', top: '0px' }}>
      {content}
    </div>
  );
}

/**
 * A window's details, found again in the tree on every render. `space` puts the space's
 * name above (a space of a single window); `mark` sets one pane apart (the rail's).
 */
export function windowTip(hostId: string, windowId: string, opts: { space?: boolean; mark?: string } = {}): () => ComponentChildren | null {
  return () => {
    const host = hosts.value.find((h) => h.id === hostId);
    const session = host?.sessions.find((s) => s.windows.some((w) => w.id === windowId));
    const window = session?.windows.find((w) => w.id === windowId);
    if (!host || !session || !window) return null;
    const d = windowDetails(window, { home: host.home ?? '', hostName: multiHost.value ? host.name : undefined, mark: opts.mark });
    const several = d.panes.length > 1;
    return (
      <>
        {opts.space && <div class="tip-space">{session.name}</div>}
        <div class="tip-name">{d.name}</div>
        {(d.state || d.host) && (
          <div class="tip-meta">
            {d.state && (
              <span>
                <StateIcon agent={d.state.agent} state={d.state.state} icon={d.state.icon} palette={spacePaletteOf(host.id, session.name)} />{' '}
                {d.state.label}
                {d.state.since ? ` · ${ago(d.state.since)}` : ''}
              </span>
            )}
            {d.host && <span>{d.host}</span>}
          </div>
        )}
        <ul class="tip-panes">
          {d.panes.map((p) => (
            <li key={p.index} class={p.marked ? 'marked' : ''}>
              <div class="tip-cmd">
                {several && <span class="tip-label">Panel {p.index}</span>}
                <code>{p.command}</code>
                {p.active && <span class="tip-label">activo</span>}
              </div>
              {p.place && (
                <div class="tip-line">
                  <span class="git-icon" aria-hidden="true">
                    {p.place.kind === 'worktree' ? <IconWorktree /> : <IconBranch />}
                  </span>
                  <span class="tip-label">{p.place.kind === 'worktree' ? 'Worktree' : 'Rama'}</span>
                  {p.place.name}
                </div>
              )}
              {p.path && (
                <div class="tip-line">
                  <span class="tip-label">Carpeta</span>
                  {p.path}
                </div>
              )}
              {p.account && (
                <div class="tip-line">
                  <span class="tip-label">Cuenta</span>
                  {p.account}
                </div>
              )}
              {p.changes?.map((c) => (
                <div key={c.name} class="tip-line">
                  <span class="tip-label">Cambio</span>
                  {c.name}
                  {c.facts.length ? ` · ${c.facts.join(' · ')}` : ''}
                </div>
              ))}
            </li>
          ))}
        </ul>
      </>
    );
  };
}

/**
 * A machine's load in detail, without what the owner hid: its values, the processes using the
 * most CPU and memory, the memory in use, its cores and its disks. Found again on every render;
 * null once the machine is not connected or has no reading, which closes it.
 */
export function statsTip(hostId: string): () => ComponentChildren | null {
  return () => {
    const host = hosts.value.find((h) => h.id === hostId);
    const read = machineStats.value[hostId];
    if (!host || host.status !== 'ok' || !read) return null;
    const s = visibleStats(read, hubSettings.value?.machineStatsShow ?? ALL_STATS_SHOWN);
    const items = statsItems(s);
    const facts = [
      s.cores ? (s.cores === 1 ? '1 núcleo' : `${s.cores} núcleos`) : null,
      memUsedText(s) ?? null,
    ].filter((f) => f !== null);
    return (
      <>
        {items.length > 0 && (
          <div class="tip-name">
            <LoadItems items={items} />
          </div>
        )}
        {facts.length > 0 && (
          <div class="tip-meta">
            {facts.map((f) => (
              <span key={f}>{f}</span>
            ))}
          </div>
        )}
        {s.topCpu && s.topCpu.length > 0 && <ProcList title="CPU" rows={s.topCpu.map((p) => [p.name, formatPct(p.cpu)])} />}
        {s.topMem && s.topMem.length > 0 && <ProcList title="Memoria" rows={s.topMem.map((p) => [p.name, formatGB(p.bytes)])} />}
        {s.disks && s.disks.length > 0 && <ProcList title="Discos" rows={s.disks.map((d) => [d.mount, diskText(d), diskHigh(d)])} />}
      </>
    );
  };
}

/** A machine's load values joined by « · », the high ones set apart (the separators never are). */
export function LoadItems({ items }: { items: StatsItem[] }) {
  return (
    <>
      {items.map((i, n) => (
        <Fragment key={i.key}>
          {n > 0 && ' · '}
          <span class={i.high ? 'load-high' : undefined}>{i.text}</span>
        </Fragment>
      ))}
    </>
  );
}

/** One of the load's lists (processes, disks): a name and what it uses per row, set apart when high. */
function ProcList({ title, rows }: { title: string; rows: [string, string, boolean?][] }) {
  return (
    <div class="tip-procs">
      <div class="tip-label">{title}</div>
      <ol>
        {rows.map(([name, value, high], i) => (
          <li key={i}>
            <span class="tip-proc">{name}</span>
            <span class={high ? 'tip-proc-value load-high' : 'tip-proc-value'}>{value}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** A space's details: its full name, how many agents and terminals it has and, with several machines, its own. */
export function spaceTip(hostId: string, sessionId: string): () => ComponentChildren | null {
  return () => {
    const host = hosts.value.find((h) => h.id === hostId);
    const session = host?.sessions.find((s) => s.id === sessionId);
    if (!host || !session) return null;
    return (
      <>
        <div class="tip-name">{session.name}</div>
        <div class="tip-meta">
          <span>{windowCountText(session.windows)}</span>
          {multiHost.value && <span>{host.name}</span>}
        </div>
      </>
    );
  };
}
