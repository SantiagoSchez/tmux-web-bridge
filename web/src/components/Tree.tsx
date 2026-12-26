import { useEffect, useRef, useState } from 'preact/hooks';
import { changeLine } from '../../../shared/change-progress';
import { homePath } from '../../../shared/folders';
import { ALL_STATS_SHOWN, statsItems, visibleStats } from '../../../shared/machine-stats';
import { stateAgent } from '../../../shared/mascots';
import { connectedSummary, machineStatusText, offlineNoticeText, schedulingMachine, showsOfflineNotice } from '../../../shared/space-list';
import { oneWindowNames } from '../../../shared/space-names';
import { hiddenSpaces, type ListedSpace } from '../../../shared/space-order';
import type { HostInfo, PaneInfo, SessionInfo, WindowInfo } from '../../../shared/types';
import { spaceState } from '../../../shared/window-details';
import { dragAttrs, dropClass, guardTouch, startListDrag } from '../listDrag';
import { hostMenu, killSession, killWindow, moveHost, moveSpace, moveWindow, newSpace, newWindow, sessionMenu, windowMenu } from '../menus';
import { isTouch, prefs, setPref } from '../prefs';
import { openWindow, route } from '../router';
import { activity, agentMessages, hosts, hubSettings, isSolo, listedSpaces, machineStats, multiHost, pending, spaceOrder, spacePaletteOf, stateLabel, toast, wsStatus, type PaneRef } from '../state';
import { ago, clock, duration } from '../time';
import { updateInfo } from '../updates';
import { hub } from '../ws';
import { AgentMessageCard } from './AgentMessage';
import { LoadItems, showHoverTip, spaceTip, statsTip, useHoverTip, windowTip } from './HoverTip';
import { IconBranch, IconClose, IconMore, IconPlus, IconScheduled, IconWorktree } from './icons';
import { StateIcon } from './Mascot';
import { openScheduled } from './Scheduled';

/**
 * Home: what needs you, every machine's spaces in one list, under the notices of those out of
 * reach, and, at its foot, the machines. Each of the three folds from its title and scrolls in a
 * box of its own (`.scroll`; styles.css shares out the height, and scrolls the list itself only when
 * not even their minimums fit).
 */
export function Tree() {
  const list = hosts.value;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => (ref.current ? guardTouch(ref.current) : undefined), []);
  return (
    <div ref={ref} class={`tree ${prefs.value.listView === 'compact' ? 'compact' : ''} ${prefs.value.spacesFolded ? 'spaces-folded' : ''}`}>
      {wsStatus.value === 'closed' && <div class="banner">Sin conexión con el servidor central. Reintentando…</div>}
      <Pending />
      <div class="tree-list scroll">
        <OfflineNotices />
        {list.length > 0 && <Spaces />}
        {list.length === 0 && wsStatus.value === 'open' && <p class="dim pad">No hay máquinas configuradas.</p>}
      </div>
      {list.length > 0 && <Machines />}
      <VersionFooter />
    </div>
  );
}

/** The hub's version and the date of its release, under the list's three boxes, and the branch it runs, if any. */
function VersionFooter() {
  const info = updateInfo.value;
  if (!info) return null;
  const r = info.released;
  const date = r && new Date(r.date).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <footer class="version-footer">
      {r ? (
        <a href={r.url} target="_blank" rel="noopener" title="Notas de esta versión">
          twb v{info.current} · {date}
        </a>
      ) : (
        `twb v${info.current}`
      )}
      {info.branch && (
        <span class="version-branch" title={info.branch}>
          rama {info.branch}
        </span>
      )}
    </footer>
  );
}

/**
 * The title of one of the list's three blocks: pressing it folds the block, a choice each device
 * keeps under `pref`. `aside` goes at its right end, inside the button, so a screen reader reads both.
 */
function SectionTitle({ title, pref, aside }: { title: string; pref: 'pendingFolded' | 'spacesFolded' | 'machinesFolded'; aside?: string | number }) {
  const folded = prefs.value[pref];
  return (
    <h2 class="section-head">
      <button type="button" class="section-toggle" aria-expanded={!folded} onClick={() => setPref(pref, !folded)}>
        <span class={`chevron ${folded ? '' : 'open'}`} aria-hidden="true">
          ›
        </span>
        <span class="section-title">{title}</span>
        {aside !== undefined && <span class="section-aside">{aside}</span>}
      </button>
    </h2>
  );
}

/** Panes that just started waiting: highlighted for a few seconds. */
const FRESH_MS = 10_000;

function Pending() {
  const items = pending.value;
  const messages = agentMessages.value.filter((m) => m.status === 'pending');
  const seen = useRef<Set<string> | null>(null);
  const cards = useRef(new Map<string, HTMLElement>());
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  // Each highlight ends on its own, whatever changes meanwhile: one left on would pulse again when «Pendientes» unfolds.
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // A pane that becomes pending (or changes, e.g. from busy to question) scrolls into view and pulses.
  useEffect(() => {
    const keys = new Set(items.map((p) => `${p.host.id}:${p.pane.id}:${p.pane.state}`));
    const before = seen.current;
    seen.current = keys;
    if (!before) return; // first render: nothing is "new"
    const added = [...keys].filter((k) => !before.has(k));
    if (!added.length) return;
    setFresh((f) => new Set([...f, ...added]));
    const el = cards.current.get(added[0]);
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    const t = setTimeout(() => {
      timers.current.delete(t);
      setFresh((f) => new Set([...f].filter((k) => !added.includes(k))));
    }, FRESH_MS);
    timers.current.add(t);
  }, [items.map((p) => `${p.host.id}:${p.pane.id}:${p.pane.state}`).join('|')]);

  if (items.length === 0 && messages.length === 0) return null;
  const folded = prefs.value.pendingFolded;
  return (
    <section class={`pending ${folded ? 'folded' : ''}`}>
      <SectionTitle title="Pendientes" pref="pendingFolded" aside={items.length + messages.length} />
      {/* Hidden, not removed: a message shown whole stays so. */}
      <ul class="cards scroll" hidden={folded}>
        {messages.map((m) => (
          <li key={`agent-${m.id}`}>
            <AgentMessageCard message={m} />
          </li>
        ))}
        {items.map((p) => {
          const key = `${p.host.id}:${p.pane.id}:${p.pane.state}`;
          return (
            <PendingCard
              key={`${p.host.id}:${p.pane.id}`}
              item={p}
              fresh={fresh.has(key)}
              cardRef={(el: HTMLElement | null) => (el ? cards.current.set(key, el) : cards.current.delete(key))}
            />
          );
        })}
      </ul>
    </section>
  );
}

function PendingCard({ item, fresh, cardRef }: { item: PaneRef; fresh: boolean; cardRef: (el: HTMLElement | null) => void }) {
  const { host, session, window, pane } = item;
  const r = route.value;
  const current = r.name === 'window' && r.host === host.id && r.window === window.id;
  // How long it worked before finishing: the activity's last «done» of this pane.
  const worked =
    pane.state === 'done' ? activity.value.find((e) => e.host === host.id && e.pane === pane.id && (e.kind === 'done' || e.kind === 'launch'))?.worked : undefined;
  return (
    <li ref={cardRef}>
      <button class={`card state-${pane.state} ${current ? 'current' : ''} ${fresh ? 'fresh' : ''}`} onClick={() => openWindow(host.id, window.id, pane.id)}>
        <span class="card-icon">
          <StateIcon agent={stateAgent(pane)} state={pane.state} icon={pane.icon} palette={spacePaletteOf(host.id, session.name)} />
        </span>
        <span class="card-body">
          <span class="card-title">{window.name}</span>
          <span class="card-meta">
            {stateLabel(pane.state!, stateAgent(pane))}
            {pane.since ? ` ${ago(pane.since)}` : ''}
            {worked ? ` · trabajó ${duration(worked)}` : ''} · {session.name}
            {window.panes.length > 1 ? ` · panel ${pane.index}` : ''}
            {multiHost.value ? ` · ${host.name}` : ''}
          </span>
          <ChangeLines pane={pane} always />
        </span>
      </button>
    </li>
  );
}

/**
 * One notice per machine out of reach (`showsOfflineNotice`). Pressing it unfolds «Máquinas» at
 * the machine's row; its other button closes it on every device, until the machine is lost again.
 */
function OfflineNotices() {
  const reveal = (tree: Element | null, id: string) => {
    setPref('machinesFolded', false);
    // Once the unfolded rows are drawn.
    requestAnimationFrame(() => tree?.querySelector(`[data-drag="host"][data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  };
  return (
    <>
      {hosts.value.filter(showsOfflineNotice).map((h) => (
        <div key={h.id} class="offline-notice">
          <button type="button" class="offline-show" onClick={(e) => reveal(e.currentTarget.closest('.tree'), h.id)}>
            <span class="dot dot-closed" aria-hidden="true" />
            <span>
              <b>{h.name}</b> {offlineNoticeText(hiddenSpaces(spaceOrder.value, h))}
            </span>
          </button>
          <button type="button" class="offline-close" aria-label={`Cerrar el aviso de ${h.name}`} title="Cerrar aviso" onClick={() => hub.closeOfflineNotice(h.id)}>
            <IconClose />
          </button>
        </div>
      ))}
    </>
  );
}

/** The spaces of every machine, in one list, under its head. */
function Spaces() {
  const list = hosts.value;
  const spaces = listedSpaces.value;
  const connected = list.some((h) => h.status === 'ok');
  // A single connected machine has no «Máquinas» block: its menu and its load are the head's.
  const single = list.length === 1 && connected ? list[0] : null;
  const schedule = () => openScheduled(schedulingMachine(list, route.value.name === 'window' ? route.value.host : null)!.id);
  return (
    <section class="spaces">
      <div class="space-head">
        <SectionTitle title="Espacios" pref="spacesFolded" aside={spaces.length} />
        <div class="head-btns">
          <button class="icon-btn head-btn" aria-label="Nuevo espacio" title="Nuevo espacio" disabled={!connected} onClick={newSpace}>
            <IconPlus />
          </button>
          <button class="icon-btn head-btn" aria-label="Programar mensaje" title="Programar mensaje" onClick={schedule}>
            <IconScheduled />
          </button>
          {single && (
            <button class="icon-btn head-btn" aria-label="Acciones" onClick={() => hostMenu(single)}>
              <IconMore />
            </button>
          )}
        </div>
      </div>
      {single && <MachineLine host={single} head />}
      {connected && spaces.length === 0 && (
        <div class="space-empty">
          <span class="dim">No hay ningún espacio abierto.</span>
          <button class="btn" onClick={newSpace}>
            Nuevo espacio
          </button>
        </div>
      )}
      {!prefs.value.spacesFolded && spaces.map((s, i) => (
        <SessionBlock key={spaceRowId(s.host, s.session)} {...s} index={i} last={i === spaces.length - 1} />
      ))}
    </section>
  );
}

/** A space's row among all of them: session ids repeat across machines. Also its windows' drag group. */
const spaceRowId = (host: HostInfo, session: SessionInfo) => `${host.id} ${session.id}`;

/** A space is dragged along the whole list, by its header or, shown as one row, by that row. */
function dragSpace(e: PointerEvent, host: HostInfo, session: SessionInfo): void {
  startListDrag(e, { kind: 'space', id: spaceRowId(host, session), group: '', drop: (i) => moveSpace(host, session, i) });
}

/**
 * The machine of a space, at the top right corner of its row (styles.css: above the buttons on a
 * touch screen, at the end of the name's line with a mouse). The row's tip has the whole name.
 */
const MachineBadge = ({ name }: { name: string }) => <span class="machine-badge">{name}</span>;

/** «Máquinas», at the foot of the list: one row per machine; a single connected one needs none. */
function Machines() {
  const list = hosts.value;
  if (list.length === 1 && list[0].status === 'ok') return null;
  const folded = prefs.value.machinesFolded;
  return (
    <section class="machines">
      <SectionTitle title="Máquinas" pref="machinesFolded" aside={folded ? connectedSummary(list) : undefined} />
      {!folded && (
        <ul class="scroll">
          {list.map((h, i) => (
            <MachineRow key={h.id} host={h} index={i} last={i === list.length - 1} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** A machine's row, dragged by it when there is more than one. */
function MachineRow({ host, index, last }: { host: HostInfo; index: number; last: boolean }) {
  const nameTip = useHoverTip(`host:${host.id}`, () => <div class="tip-name">{host.name}</div>);
  return (
    <li
      class={`machine-row ${dropClass('host', '', host.id, index, last)}`}
      {...dragAttrs('host', '', host.id)}
      onPointerDown={(e) => {
        if (multiHost.value) startListDrag(e, { kind: 'host', id: host.id, group: '', drop: (i) => moveHost(host.id, i) });
      }}
    >
      <span class="machine-text">
        <span class="machine-title">
          <span class={`dot dot-${host.status === 'ok' ? 'open' : host.status === 'error' ? 'closed' : 'connecting'}`} aria-hidden="true" />
          <span class="machine-name" {...nameTip}>
            {host.name}
          </span>
        </span>
        <MachineLine host={host} />
      </span>
      <button class="icon-btn small-btn" aria-label={`Acciones de ${host.name}`} onClick={() => hostMenu(host)}>
        <IconMore />
      </button>
    </li>
  );
}

/**
 * The small line under a machine's name: the load values the owner chose to show when connected
 * with a reading («CPU 23 % · Mem 61 % · 54 °C · Disco 72 %»), else how it is. Under «Espacios»
 * (`head`, a single machine) it holds the load alone. The load shows its detail after the mouse
 * rests on it, or on a tap on a touch screen, which drags nothing.
 */
function MachineLine({ host, head = false }: { host: HostInfo; head?: boolean }) {
  const key = `stats:${host.id}`;
  const tip = useHoverTip(key, statsTip(host.id));
  const touch = useRef(false);
  const stats = host.status === 'ok' ? machineStats.value[host.id] : undefined;
  const items = stats ? statsItems(visibleStats(stats, hubSettings.value?.machineStatsShow ?? ALL_STATS_SHOWN)) : [];
  if (host.status === 'error') {
    return (
      <span class="machine-line">
        <span
          class="machine-offline"
          title={host.error || undefined}
          onClick={() => {
            // No hover on a phone: a tap shows the error.
            if (isTouch && host.error) toast(`${host.name}: ${host.error}`, 'error');
          }}
        >
          {/* Reading the clock keeps «hace 3 min» up to date. */}
          {machineStatusText(host, clock.value)}
        </span>
      </span>
    );
  }
  if (!items.length) return head ? null : <span class="machine-line">{machineStatusText(host, clock.value)}</span>;
  return (
    <button
      type="button"
      class={`machine-line ${head ? 'head' : ''}`}
      {...tip}
      onPointerUp={(e) => {
        touch.current = e.pointerType !== 'mouse';
      }}
      onClick={(e) => {
        if (!touch.current) return;
        showHoverTip(key, e.currentTarget, statsTip(host.id));
      }}
    >
      <LoadItems items={items} />
    </button>
  );
}

function SessionBlock({ host, session, num, index, last }: ListedSpace & { index: number; last: boolean }) {
  // Before the solo branch: a space can gain or lose its second window while it is shown.
  const headTip = useHoverTip(`space:${host.id}:${session.id}`, spaceTip(host.id, session.id));
  const id = spaceRowId(host, session);
  const drag = { ...dragAttrs('space', '', id), class: dropClass('space', '', id, index, last) };
  if (isSolo(session)) return <SoloSession host={host} session={session} window={session.windows[0]} num={num} drag={drag} />;
  const key = `${host.id}:${session.name}`;
  const collapsed = prefs.value.collapsedSessions.includes(key);
  const toggle = () => {
    const list = prefs.value.collapsedSessions.filter((k) => k !== key);
    setPref('collapsedSessions', collapsed ? list : [...list, key]);
  };
  const r = route.value;
  const holdsCurrent = r.name === 'window' && r.host === host.id && session.windows.some((w) => w.id === r.window);
  // Folded: the windows' state icons, so a question inside is not hidden: one of each agent's mascot in each state.
  const icons = collapsed ? [...new Map(session.windows.filter((w) => w.state).map((w) => [`${w.agent}:${w.state}`, w])).values()] : [];
  return (
    <div {...drag} class={`session ${collapsed ? 'collapsed' : ''} ${collapsed && holdsCurrent ? 'holds-current' : ''} ${drag.class}`}>
      <div
        class="session-head"
        {...headTip}
        onPointerDown={(e) => {
          headTip.onPointerDown();
          dragSpace(e, host, session);
        }}
      >
        <button class="session-toggle" onClick={toggle} aria-expanded={!collapsed}>
          <span class={`chevron ${collapsed ? '' : 'open'}`} aria-hidden="true">
            ›
          </span>
          <span class="session-num">{num}</span>
          {session.icon && (
            <span class="session-icon">
              <StateIcon agent={session.agent} state={spaceState(session)} icon={session.icon} palette={spacePaletteOf(host.id, session.name)} />
            </span>
          )}
          <span class="session-name">{session.name}</span>
          {collapsed && (
            <span class="session-summary">
              <span class="session-states">
                {icons.map((w) => (
                  <StateIcon key={`${w.agent}:${w.state}`} agent={w.agent} state={w.state} icon={w.icon} palette={spacePaletteOf(host.id, session.name)} />
                ))}
              </span>{' '}
              {session.windows.length}
            </span>
          )}
          {session.attached > 0 && <span class="attached" title="Hay un cliente de tmux conectado" />}
          {multiHost.value && <MachineBadge name={host.name} />}
        </button>
        <span class="win-acts">
          <button class="win-act" aria-label={`Nueva ventana en ${session.name}`} title="Nueva ventana" onClick={() => newWindow(host, session)}>
            <IconPlus />
          </button>
          <button class="win-act" aria-label={`Acciones de ${session.name}`} title="Acciones" onClick={() => sessionMenu(host, session)}>
            <IconMore />
          </button>
        </span>
      </div>
      {!collapsed && (
        <ul class="windows">
          {session.windows.map((w, i) => (
            <WindowRow key={w.id} host={host} session={session} window={w} index={i} last={i === session.windows.length - 1} />
          ))}
        </ul>
      )}
    </div>
  );
}

/** A space with a single window: one row that is both, instead of a header and a window with the same name. */
function SoloSession({ host, session, window, num, drag }: { host: HostInfo; session: SessionInfo; window: WindowInfo; num: number; drag: Record<string, string> }) {
  const r = route.value;
  const current = r.name === 'window' && r.host === host.id && r.window === window.id;
  const active = window.panes.find((p) => p.active) ?? window.panes[0];
  // The other name starts the second line, where a long leading name cannot hide it; the
  // condensed list has none, so there it leads the small text after the name. A name tmux gave
  // is the command, which that small text already shows.
  const names = oneWindowNames(session, window);
  const other = names.auto ? '' : names.other;
  const compact = prefs.value.listView === 'compact';
  const meta = [
    compact ? other : '',
    active?.command,
    window.panes.length > 1 ? `${window.panes.length} paneles` : '',
    window.zoomed ? 'zoom' : '',
  ].filter(Boolean);
  const tip = useHoverTip(`win:${host.id}:${window.id}`, windowTip(host.id, window.id, { space: true }));
  return (
    <div {...drag} class={`session solo ${drag.class}`}>
      <div
        class={`win-row ${current ? 'current' : ''}`}
        {...tip}
        onPointerDown={(e) => {
          tip.onPointerDown();
          dragSpace(e, host, session);
        }}
      >
        <button class={`win ${current ? 'current' : ''} ${window.temp ? 'temp' : ''} ${window.state ? `state-${window.state}` : ''}`} onClick={() => openWindow(host.id, window.id)}>
          <span class="win-num">{num}</span>
          <span class="win-icon">
            {window.icon ? (
              <StateIcon agent={window.agent} state={window.state} icon={window.icon} palette={spacePaletteOf(host.id, session.name)} />
            ) : (
              <StateIcon agent={session.agent} state={spaceState(session)} icon={session.icon} palette={spacePaletteOf(host.id, session.name)} />
            )}
          </span>
          <span class="win-body">
            {/* The badge stays outside .win-line, which would wrap it out of sight. */}
            <span class="win-head">
              <span class="win-line">
                <span class={`session-name ${names.pinned ? 'pinned' : ''}`}>{names.lead}</span>
                <span class="win-meta">{meta.join(' · ')}</span>
              </span>
              {multiHost.value && <MachineBadge name={host.name} />}
            </span>
            <WhereLine host={host} pane={active} space={other} />
            <ChangeLines pane={active} />
          </span>
          {session.attached > 0 && <span class="attached" title="Hay un cliente de tmux conectado" />}
          {window.bell && <span class="flag flag-bell" title="Campana" />}
          {window.activity && <span class="flag flag-activity" title="Actividad" />}
        </button>
        <span class="win-acts">
          <button class="win-act" aria-label={`Nueva ventana en ${session.name}`} title="Nueva ventana" onClick={() => newWindow(host, session)}>
            <IconPlus />
          </button>
          <button class="win-act" aria-label={`Acciones de ${session.name}`} title="Acciones" onClick={() => windowMenu(host, session, window, { leave: current })}>
            <IconMore />
          </button>
          <button class="win-act win-close" aria-label={`Cerrar el espacio ${session.name}`} title="Cerrar espacio" onClick={() => killSession(host, session, current)}>
            <IconClose />
          </button>
        </span>
      </div>
    </div>
  );
}

/**
 * The detailed list's second line of a window: the git worktree its active pane is in or
 * else the branch; out of a repo, its folder, cut at the start if it does not fit (the
 * end is what tells one from another). `space`, the other name of a one-window row
 * (`oneWindowNames`), goes first.
 */
function WhereLine({ host, pane, space }: { host: HostInfo; pane: PaneInfo | undefined; space?: string }) {
  if (prefs.value.listView === 'compact' || (!pane?.path && !space)) return null;
  const git = pane?.git;
  const path = pane?.path ? homePath(pane.path, host.home ?? '') : '';
  return (
    <span class={`win-meta win-where ${space ? 'with-space' : ''}`}>
      {space && <span class="win-space">{space}</span>}
      {space && (git || path) && <span class="win-sep">·</span>}
      {git ? (
        <span class="win-git">
          <span class="git-icon">{git.worktree ? <IconWorktree /> : <IconBranch />}</span>
          {git.worktree ?? git.branch}
        </span>
      ) : path ? (
        // Right to left, so the ellipsis goes at the start; the marks keep ~ and / where they are.
        <span class="win-path">
          {`\u200e${path}\u200e`}
        </span>
      ) : null}
    </span>
  );
}

/**
 * One line per active OpenSpec change of the pane's repository («☑ 7/23 · PR #74 · …»), under
 * the worktree line. The compact list leaves them out, except where `always` (a pending card).
 */
export function ChangeLines({ pane, always = false }: { pane: PaneInfo | undefined; always?: boolean }) {
  if (!pane?.changes?.length || (!always && prefs.value.listView === 'compact')) return null;
  return (
    <span class="change-lines">
      {pane.changes.map((c) => (
        <span key={c.name} class="win-meta change-line">
          {changeLine(c)}
        </span>
      ))}
    </span>
  );
}

function WindowRow({ host, session, window, index, last }: { host: HostInfo; session: SessionInfo; window: WindowInfo; index: number; last: boolean }) {
  const r = route.value;
  const current = r.name === 'window' && r.host === host.id && r.window === window.id;
  const active = window.panes.find((p) => p.active) ?? window.panes[0];
  const tip = useHoverTip(`win:${host.id}:${window.id}`, windowTip(host.id, window.id));
  const group = spaceRowId(host, session);
  return (
    <li
      class={`win-row ${current ? 'current' : ''} ${dropClass('window', group, window.id, index, last)}`}
      {...dragAttrs('window', group, window.id)}
      {...tip}
      onPointerDown={(e) => {
        tip.onPointerDown();
        startListDrag(e, { kind: 'window', id: window.id, group, drop: (i) => moveWindow(host, session, window, i) });
      }}
    >
      <button class={`win ${current ? 'current' : ''} ${window.temp ? 'temp' : ''} ${window.state ? `state-${window.state}` : ''}`} onClick={() => openWindow(host.id, window.id)}>
        <span class="win-num">{window.index}</span>
        <span class="win-icon">
          <StateIcon agent={window.agent} state={window.state} icon={window.icon} palette={spacePaletteOf(host.id, session.name)} />
        </span>
        <span class="win-body">
          <span class="win-line">
            <span class={`win-name ${window.pinned ? 'pinned' : ''}`}>{window.name}</span>
            <span class="win-meta">
              {active?.command}
              {window.panes.length > 1 ? ` · ${window.panes.length} paneles` : ''}
              {window.zoomed ? ' · zoom' : ''}
            </span>
          </span>
          <WhereLine host={host} pane={active} />
          <ChangeLines pane={active} />
        </span>
        {window.bell && <span class="flag flag-bell" title="Campana" />}
        {window.activity && <span class="flag flag-activity" title="Actividad" />}
      </button>
      <span class="win-acts">
        <button class="win-act" aria-label={`Acciones de la ventana ${window.name}`} title="Acciones" onClick={() => windowMenu(host, session, window, { leave: current })}>
          <IconMore />
        </button>
        <button class="win-act win-close" aria-label={`Cerrar la ventana ${window.name}`} title="Cerrar ventana" onClick={() => killWindow(host, window, current)}>
          <IconClose />
        </button>
      </span>
    </li>
  );
}
