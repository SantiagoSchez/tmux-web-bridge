import type { RefObject } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { workedFor } from '../../../shared/activity-groups';
import { changeParts, taskProgress, type ChangeParts } from '../../../shared/change-progress';
import { homePath } from '../../../shared/folders';
import { ALL_STATS_SHOWN, statsItems, visibleStats } from '../../../shared/machine-stats';
import { stateAgent } from '../../../shared/mascots';
import { connectedSummary, machineStatusText, offlineNoticeText, showsOfflineNotice } from '../../../shared/space-list';
import { oneWindowNames } from '../../../shared/space-names';
import { hiddenSpaces, type ListedSpace } from '../../../shared/space-order';
import { spaceMascots, teamSummary, windowNumber, type OwnWindow, type SpaceCard, type TeamFoot, type TeamRow } from '../../../shared/space-teams';
import type { HostInfo, PaneInfo, SessionInfo, WindowInfo } from '../../../shared/types';
import { windowNoun } from '../../../shared/vocabulary';
import { spaceState } from '../../../shared/window-details';
import { dragAttrs, dropClass, guardTouch, startListDrag } from '../listDrag';
import { dropSpace, dropWindow, hostMenu, killSession, killWindow, moveHost, newSpace, newWindow, newWindowLabel, sessionMenu, windowMenu } from '../menus';
import { isTouch, prefs, reducedMotion, setPref, spaceFoldKey } from '../prefs';
import { openWindow, route } from '../router';
import { activity, agentAsks, hosts, hubSettings, isSolo, listedSpaces, machineStats, multiHost, pending, shortcutLandings, spaceCardList, spaceOrder, spacePaletteOf, spaceRowId, stateLabel, tasks, tasksArrived, toast, wsStatus, type PaneRef } from '../state';
import { ago, clock, duration } from '../time';
import { updateInfo } from '../updates';
import { hub } from '../ws';
import { AgentAskCard } from './AgentAsks';
import { LoadItems, showHoverTip, spaceTip, statsTip, useHoverTip, windowTip } from './HoverTip';
import { IconBranch, IconClose, IconMore, IconPlus, IconScheduled, IconWorktree } from './icons';
import { StateIcon, WindowIcon } from './Mascot';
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
  const asks = agentAsks.value;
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

  if (items.length === 0 && asks.length === 0) return null;
  const folded = prefs.value.pendingFolded;
  return (
    <section class={`pending ${folded ? 'folded' : ''}`}>
      <SectionTitle title="Pendientes" pref="pendingFolded" aside={items.length + asks.length} />
      {/* Hidden, not removed: a message shown whole stays so. */}
      <ul class="cards scroll" hidden={folded}>
        {asks.map((a) => (
          <li key={`agent-${a.id}`}>
            <AgentAskCard ask={a} />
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
  const worked = pane.state === 'done' ? workedFor(activity.value, host.id, pane.id) : undefined;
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

/**
 * Stops a smooth scroll of `el` still in flight. Firefox stops it only for an instant scroll that moves:
 * not for one to where it already is, nor for a smooth one by nothing. So a pixel off and back, towards
 * where there is room, in one go: nothing is painted in between.
 */
function stopScroll(el: Element): void {
  const at = el.scrollTop;
  el.scrollTop = at ? at - 1 : 1;
  el.scrollTop = at;
}

/**
 * Scrolls the list of spaces, and nothing around it, to the window that opens: to its row, or to what
 * stands for it while folded, its space's header or its team's line. Once per window opened and per
 * list mounted, as soon as that is drawn and the board has arrived: later changes leave the list where
 * the owner has it. It is forgotten as soon as another window, or none, is open, whether or not that one
 * has a row, so opening it again follows it again. A number shortcut, which unfolds what holds the row,
 * follows it again even when its window was already open (`shortcutLandings`).
 */
function useFollowOpenWindow(spaces: RefObject<HTMLElement | null>): void {
  const followed = useRef('');
  const r = route.value;
  const open = r.name === 'window' ? `${r.host} ${r.window} ${shortcutLandings.value}` : '';
  // The board comes in a message of its own, after the list, and nesting its teams moves the rows.
  const ready = tasksArrived.value;
  useEffect(() => {
    if (followed.current !== open) followed.current = '';
    if (!ready || followed.current === open) return;
    const list = spaces.current?.closest('.tree-list');
    const target = list?.querySelector('.win-row.current, .holds-current > .session-head, .team-line[data-holds-current]');
    if (!list || !target) return;
    followed.current = open;
    // The list may still be gliding to the window before this one.
    stopScroll(list);
    const view = list.getBoundingClientRect();
    const box = target.getBoundingClientRect();
    // What it lacks to show whole, at the nearest edge. Not scrollIntoView, which also scrolls what
    // holds the list: `.tree` in a short window, and on a phone with the drawer closed.
    // A row taller than the box, in a very short window, shows from its start.
    const top = box.top < view.top ? box.top - view.top : Math.max(0, Math.min(box.bottom - view.bottom, box.top - view.top));
    // Firefox drops a smooth scroll of what is hidden, as the list in the closed drawer: nobody would see it glide.
    const jump = reducedMotion() || getComputedStyle(list).visibility === 'hidden';
    list.scrollBy({ top, behavior: jump ? 'auto' : 'smooth' });
  });
}

/** The spaces of every machine, in one list, under its head. */
function Spaces() {
  const ref = useRef<HTMLElement>(null);
  useFollowOpenWindow(ref);
  const list = hosts.value;
  const spaces = listedSpaces.value;
  const cards = spaceCardList.value;
  const connected = list.some((h) => h.status === 'ok');
  // A single connected machine has no «Máquinas» block: its menu and its load are the head's.
  const single = list.length === 1 && connected ? list[0] : null;
  return (
    <section ref={ref} class="spaces">
      <div class="space-head">
        <SectionTitle title="Espacios" pref="spacesFolded" aside={spaces.length} />
        <div class="head-btns">
          <button class="icon-btn head-btn" aria-label="Nuevo espacio" title="Nuevo espacio" disabled={!connected} onClick={newSpace}>
            <IconPlus />
          </button>
          <button class="icon-btn head-btn" aria-label="Programar mensaje" title="Programar mensaje" onClick={() => openScheduled()}>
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
      {!prefs.value.spacesFolded && cards.map((card, i) => (
        <SessionBlock key={spaceRowId(card.host, card.session)} card={card} index={i} last={i === cards.length - 1} />
      ))}
    </section>
  );
}

/** A space is dragged along the whole list, by its header or, shown as one row, by that row. */
function dragSpace(e: PointerEvent, host: HostInfo, session: SessionInfo): void {
  startListDrag(e, { kind: 'space', id: spaceRowId(host, session), group: '', drop: (i) => dropSpace(host, session, i) });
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

/**
 * A space's card: the windows that hang from no other, each with the team of agents it opened, and
 * a line for those that hang from an orchestrator of another space. The drag index is the card's
 * among those shown.
 */
function SessionBlock({ card, index, last }: { card: SpaceCard; index: number; last: boolean }) {
  const { host, session, num, windows, feet } = card;
  // Before the solo branch: a space can gain or lose its second window while it is shown.
  const headTip = useHoverTip(`space:${host.id}:${session.id}`, spaceTip(host.id, session.id));
  const id = spaceRowId(host, session);
  const drag = { ...dragAttrs('space', '', id), class: dropClass('space', '', id, index, last) };
  if (isSolo(session)) return <SoloSession host={host} session={session} num={num} own={windows[0]} drag={drag} />;
  const key = spaceFoldKey(host.id, session.name);
  const collapsed = prefs.value.collapsedSessions.includes(key);
  const toggle = () => {
    const list = prefs.value.collapsedSessions.filter((k) => k !== key);
    setPref('collapsedSessions', collapsed ? list : [...list, key]);
  };
  const holdsCurrent = holdsOpen(cardWindows(card));
  // Folded: one of each agent's mascot in each state, its teams' too, so a question inside is not hidden.
  const icons = collapsed ? spaceMascots(card) : [];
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
                {icons.map(({ host, session, window: w }) => (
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
          <button class="win-act" aria-label={`${newWindowLabel(host)} en ${session.name}`} title={newWindowLabel(host)} onClick={() => newWindow(host, session)}>
            <IconPlus />
          </button>
          <button class="win-act" aria-label={`Acciones de ${session.name}`} title="Acciones" onClick={() => sessionMenu(host, session)}>
            <IconMore />
          </button>
        </span>
      </div>
      {!collapsed && (
        <ul class="windows">
          {windows.map((own, i) => (
            <WindowItem key={own.window.id} host={host} session={session} num={num} own={own} index={i} last={i === windows.length - 1} />
          ))}
          {feet.map((foot) => (
            <FootLine key={`${foot.host.id} ${foot.window.id}`} foot={foot} />
          ))}
        </ul>
      )}
    </div>
  );
}

/** A card's windows and those that hang under them, at every level. */
function cardWindows({ host, windows }: SpaceCard): { host: HostInfo; window: WindowInfo }[] {
  return windows.flatMap((own) => [{ host, window: own.window }, ...rowsBelow(own.rows)]);
}

/** Those rows and the ones that hang under them, at every level. */
function rowsBelow(rows: readonly TeamRow[]): TeamRow[] {
  return rows.flatMap((row) => [row, ...rowsBelow(row.rows)]);
}

/** Whether the open window is one of these. */
function holdsOpen(windows: readonly { host: HostInfo; window: WindowInfo }[]): boolean {
  const r = route.value;
  return r.name === 'window' && windows.some((w) => w.host.id === r.host && w.window.id === r.window);
}

/** A space with a single window: one row that is both, instead of a header and a window with the same name. */
function SoloSession({ host, session, num, own, drag }: ListedSpace & { own: OwnWindow; drag: Record<string, string> }) {
  return (
    <div {...drag} class={`session solo ${drag.class}`}>
      <WindowEntry host={host} session={session} num={num} window={own.window} onPointerDown={(e) => dragSpace(e, host, session)} />
      <Team card={own.card} rows={own.rows} of={oneWindowNames(session, own.window).lead} />
    </div>
  );
}

/** A window of a card with several, dragged by its row with the team under it. `index` is among the card's. */
function WindowItem({ host, session, num, own: { window, card, rows }, index, last }: ListedSpace & { own: OwnWindow; index: number; last: boolean }) {
  const group = spaceRowId(host, session);
  return (
    <li class={dropClass('window', group, window.id, index, last)} {...dragAttrs('window', group, window.id)}>
      <WindowEntry
        host={host}
        session={session}
        num={num}
        window={window}
        onPointerDown={(e) => startListDrag(e, { kind: 'window', id: window.id, group, drop: (i) => dropWindow(host, session, window, i) })}
      />
      <Team card={card} rows={rows} of={window.name} />
    </li>
  );
}

/**
 * A window's row: the button that opens it and, at its side, its actions. It is that of a one-window
 * space, which is also the space, or that of a window among others, with its space's number and its
 * own. `hang` on a row under its orchestrator's, named `under`: it is not dragged, and it says its
 * machine and its space unless it is in the space of the row above, which already says them.
 */
function WindowEntry({ host, session, num, window, hang, under, onPointerDown }: ListedSpace & { window: WindowInfo; hang?: TeamRow; under?: string; onPointerDown?: (e: PointerEvent) => void }) {
  const solo = isSolo(session);
  const r = route.value;
  const current = r.name === 'window' && r.host === host.id && r.window === window.id;
  const active = window.panes.find((p) => p.active) ?? window.panes[0];
  // The other name of a one-window space starts the second line, where a long leading name cannot
  // hide it; the condensed list has none, so there it leads the small text after the name. A name
  // tmux gave is the command, which that small text already shows.
  const names = solo ? oneWindowNames(session, window) : null;
  const other = names && !names.auto ? names.other : '';
  const number = windowNumber(num, window, solo);
  const meta = [
    prefs.value.listView === 'compact' ? other : '',
    active?.command,
    window.panes.length > 1 ? `${window.panes.length} paneles` : '',
    window.zoomed ? 'zoom' : '',
  ].filter(Boolean);
  const tip = useHoverTip(`win:${host.id}:${window.id}`, windowTip(host.id, window.id, { space: solo || !!hang }));
  // A one-window space whose window has no icon draws its space's state.
  const drawn = solo && !window.icon ? { agent: session.agent, state: spaceState(session), icon: session.icon } : window;
  const line = (
    <span class="win-line">
      <span class={names ? `session-name ${names.pinned ? 'pinned' : ''}` : `win-name ${window.pinned ? 'pinned' : ''}`}>{names ? names.lead : window.name}</span>
      <span class="win-meta">{meta.join(' · ')}</span>
    </span>
  );
  return (
    <div
      class={`win-row ${current ? 'current' : ''} ${solo ? '' : 'two-acts'}`}
      {...tip}
      onPointerDown={(e) => {
        tip.onPointerDown();
        onPointerDown?.(e);
      }}
    >
      <button class={`win ${current ? 'current' : ''} ${window.temp ? 'temp' : ''} ${window.state ? `state-${window.state}` : ''}`} onClick={() => openWindow(host.id, window.id)}>
        <span class={`win-num ${number.includes('.') ? 'full' : ''}`}>{number}</span>
        <span class="win-icon">
          <WindowIcon agent={drawn.agent} state={drawn.state} icon={drawn.icon} palette={spacePaletteOf(host.id, session.name)} panes={window.panes} />
        </span>
        <span class="win-body">
          {solo || hang ? (
            // The badge stays outside .win-line, which would wrap it out of sight.
            <span class="win-head">
              {line}
              {multiHost.value && !hang?.sameSpace && <MachineBadge name={host.name} />}
            </span>
          ) : (
            line
          )}
          <WhereLine host={host} pane={active} space={solo ? other : hang && !hang.sameSpace ? session.name : ''} />
          <ChangeLines pane={active} />
        </span>
        {hang && <span class="visually-hidden">, abierto por {under}</span>}
        {solo && session.attached > 0 && <span class="attached" title="Hay un cliente de tmux conectado" />}
        {window.bell && <span class="flag flag-bell" title="Campana" />}
        {window.activity && <span class="flag flag-activity" title="Actividad" />}
      </button>
      <span class="win-acts">
        {solo && (
          <button class="win-act" aria-label={`${newWindowLabel(host)} en ${session.name}`} title={newWindowLabel(host)} onClick={() => newWindow(host, session)}>
            <IconPlus />
          </button>
        )}
        <button
          class="win-act"
          aria-label={solo ? `Acciones de ${session.name}` : `Acciones del ${windowNoun(window.panes)} ${window.name}`}
          title="Acciones"
          onClick={() => windowMenu(host, session, window, { leave: current, hang })}
        >
          <IconMore />
        </button>
        <button
          class="win-act win-close"
          aria-label={solo ? `Cerrar el espacio ${session.name}` : `Cerrar el ${windowNoun(window.panes)} ${window.name}`}
          title={solo ? 'Cerrar espacio' : `Cerrar ${windowNoun(window.panes)}`}
          onClick={() => (solo ? killSession(host, session, current) : killWindow(host, window, current))}
        >
          <IconClose />
        </button>
      </span>
    </div>
  );
}

/**
 * Under an orchestrator's row: the line of its team, which folds it, and the rows that hang from
 * it. Which teams are folded is kept on the device, by the orchestrator's card.
 */
function Team({ card, rows, of }: { card: string | undefined; rows: readonly TeamRow[]; of: string }) {
  if (!card || !rows.length) return null;
  const folded = prefs.value.foldedTeams.includes(card);
  const summary = teamSummary(rows);
  const toggle = () => {
    // The cards that left the board are not kept.
    const kept = prefs.value.foldedTeams.filter((id) => id !== card && tasks.peek().some((t) => t.id === id));
    setPref('foldedTeams', folded ? kept : [...kept, card]);
  };
  return (
    <div class="team">
      <button type="button" class="team-line" aria-expanded={!folded} data-holds-current={(folded && holdsOpen(rowsBelow(rows))) || undefined} onClick={toggle}>
        <span class={`chevron ${folded ? '' : 'open'}`} aria-hidden="true">
          ›
        </span>
        <span class="team-text">{folded ? summary.agents : summary.states}</span>
        {folded && (
          <span class="team-states">
            {summary.mascots.map(({ host, session, window: w }) => (
              <StateIcon key={`${w.agent}:${w.state}`} agent={w.agent} state={w.state} icon={w.icon} palette={spacePaletteOf(host.id, session.name)} />
            ))}
          </span>
        )}
      </button>
      {!folded && <Branches rows={rows} under={of} />}
    </div>
  );
}

/** The rows that hang from the row named `under`, and those under each; styles.css draws the lines that join them. */
function Branches({ rows, under }: { rows: readonly TeamRow[]; under: string }) {
  return (
    <ul class="team-tree">
      {rows.map((row) => {
        const name = isSolo(row.session) ? oneWindowNames(row.session, row.window).lead : row.window.name;
        return (
          <li key={`${row.host.id} ${row.window.id}`}>
            <WindowEntry host={row.host} session={row.session} num={row.num} window={row.window} hang={row} under={under} />
            {row.rows.length > 0 && <Branches rows={row.rows} under={name} />}
          </li>
        );
      })}
    </ul>
  );
}

/** A space's line for its windows that hang from an orchestrator of another space. */
function FootLine({ foot: { session, num, window, count } }: { foot: TeamFoot }) {
  const solo = isSolo(session);
  const name = solo ? oneWindowNames(session, window).lead : window.name;
  const text = `${count} más con ${windowNumber(num, window, solo)} ${name}`;
  return (
    <li class="team-foot" title={text}>
      {text}
    </li>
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
 * One line per active OpenSpec change of the pane's repository, the bar of its progress and «PR #74 · …»
 * beside it, under the worktree line. The compact list leaves them out, except where `always` (a pending
 * card, a task). `said`: what the lines leave out because it is shown beside them (`changeParts`).
 */
export function ChangeLines({ pane, always = false, said }: { pane: PaneInfo | undefined; always?: boolean; said?: readonly string[] }) {
  if (!pane?.changes?.length || (!always && prefs.value.listView === 'compact')) return null;
  return (
    <span class="change-lines">
      {pane.changes.map((c) => {
        const { progress, text } = changeParts(c, said);
        return (
          <span key={c.name} class="win-meta change-line">
            {progress && <ProgressBar {...progress} />}
            {text && <span class="change-text">{text}</span>}
          </span>
        );
      })}
    </span>
  );
}

/** A change's progress: a bar filled up to it, its count written once over both parts. A screen reader hears the share too. */
export function ProgressBar({ done, total, percent }: NonNullable<ChangeParts['progress']>) {
  return (
    <span class="pbar" role="img" aria-label={taskProgress({ done, total })}>
      <span class="pbar-fill" style={`width:${percent}%`} />
      <span class="pbar-num">
        {done}/{total}
      </span>
    </span>
  );
}
