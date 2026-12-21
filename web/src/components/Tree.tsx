import { useEffect, useRef, useState } from 'preact/hooks';
import { changeLine } from '../../../shared/change-progress';
import { homePath } from '../../../shared/folders';
import { ALL_STATS_SHOWN, statsItems, visibleStats } from '../../../shared/machine-stats';
import { stateAgent } from '../../../shared/mascots';
import { oneWindowNames } from '../../../shared/space-names';
import type { AgentDecision, AgentMessage, AgentRef, HostInfo, PaneInfo, SessionInfo, WindowInfo } from '../../../shared/types';
import { spaceState } from '../../../shared/window-details';
import { dragAttrs, dropClass, guardTouch, startListDrag } from '../listDrag';
import { hostMenu, killSession, killWindow, moveHost, moveSpace, moveWindow, newSession, newWindow, sessionMenu, windowMenu } from '../menus';
import { isTouch, prefs, setPref } from '../prefs';
import { openWindow, route } from '../router';
import { activity, agentMessages, hosts, hubSettings, isSolo, machineStats, multiHost, pending, spacePaletteOf, stateLabel, toast, wsStatus, type PaneRef } from '../state';
import { ago, duration } from '../time';
import { updateInfo } from '../updates';
import { hub } from '../ws';
import { LoadItems, showHoverTip, spaceTip, statsTip, useHoverTip, windowTip } from './HoverTip';
import { IconBranch, IconClose, IconMore, IconPlus, IconScheduled, IconSpaces, IconWorktree } from './icons';
import { StateIcon } from './Mascot';
import { openScheduled } from './Scheduled';

/** Home: what needs you first, then every host → space → window. */
export function Tree() {
  const list = hosts.value;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => (ref.current ? guardTouch(ref.current) : undefined), []);
  return (
    <div ref={ref} class={`tree scroll ${prefs.value.listView === 'compact' ? 'compact' : ''}`}>
      {wsStatus.value === 'closed' && <div class="banner">Sin conexión con el servidor central. Reintentando…</div>}
      <Pending />
      {list.map((h, i) => (
        <HostBlock key={h.id} host={h} index={i} last={i === list.length - 1} />
      ))}
      {list.length === 0 && wsStatus.value === 'open' && <p class="dim pad">No hay máquinas configuradas.</p>}
      <VersionFooter />
    </div>
  );
}

/** The hub's version and the date of its release, at the bottom of the list, and the branch it runs, if any. */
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

/** Panes that just started waiting: highlighted for a few seconds. */
const FRESH_MS = 10_000;

function Pending() {
  const items = pending.value;
  const messages = agentMessages.value.filter((m) => m.status === 'pending');
  const seen = useRef<Set<string> | null>(null);
  const cards = useRef(new Map<string, HTMLElement>());
  const [fresh, setFresh] = useState<Set<string>>(new Set());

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
    const t = setTimeout(() => setFresh((f) => new Set([...f].filter((k) => !added.includes(k)))), FRESH_MS);
    return () => clearTimeout(t);
  }, [items.map((p) => `${p.host.id}:${p.pane.id}:${p.pane.state}`).join('|')]);

  if (items.length === 0 && messages.length === 0) return null;
  return (
    <section class="pending">
      <h2 class="section-title">Pendientes</h2>
      <ul class="cards">
        {messages.map((m) => (
          <AgentMessageCard key={`agent-${m.id}`} message={m} />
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

/** A message longer than this, in characters or lines, shows cut until «Ver todo». */
const MESSAGE_CUT = { chars: 280, lines: 5 };

/** Where one end of a message is: its window, space and, with more than one machine, machine. */
function agentPlace(r: AgentRef): string {
  return `«${r.windowName}» · ${r.space}${multiHost.value ? ` · ${r.hostName}` : ''}`;
}

/** A message between two agents, waiting for the owner: who sends it to whom, its text and the decision. */
function AgentMessageCard({ message: m }: { message: AgentMessage }) {
  const [whole, setWhole] = useState(false);
  const long = m.text.length > MESSAGE_CUT.chars || m.text.split('\n').length > MESSAGE_CUT.lines;
  const decide = (decision: AgentDecision) => hub.send({ t: 'agentDecide', id: m.id, decision });
  return (
    <li>
      <div class="card agent-card">
        <span class="card-icon">📨</span>
        <span class="card-body">
          <span class="card-title">Mensaje de {agentPlace(m.from)}</span>
          <span class="agent-to">
            para {agentPlace(m.to)}
            {m.replyTo !== undefined ? ` · responde al mensaje ${m.replyTo}` : ''} · {ago(m.at)}
          </span>
          <span class={`agent-text ${long && !whole ? 'cut' : ''}`}>{m.text}</span>
          {long && (
            <button class="link-btn agent-more" onClick={() => setWhole(!whole)} aria-expanded={whole}>
              {whole ? 'Ver menos' : 'Ver todo'}
            </button>
          )}
          <span class="row-btns agent-btns">
            <button class="btn btn-primary" onClick={() => decide('accept')}>
              Aceptar
            </button>
            <button class="btn" onClick={() => decide('reject')}>
              Rechazar
            </button>
            <button class="btn" onClick={() => decide('always')} title={`Acepta este mensaje y los de «${m.from.space}» y «${m.to.space}», en los dos sentidos, sin preguntar`}>
              Permitir siempre
            </button>
          </span>
        </span>
      </div>
    </li>
  );
}

/** A machine is dragged by its header when there is more than one. */
function dragHost(e: PointerEvent, host: HostInfo): void {
  if (multiHost.value) startListDrag(e, { kind: 'host', id: host.id, group: '', drop: (i) => moveHost(host.id, i) });
}

/** A space is dragged among its machine's spaces, by its header or, shown as one row, by that row. */
function dragSpace(e: PointerEvent, host: HostInfo, session: SessionInfo): void {
  startListDrag(e, { kind: 'space', id: session.id, group: host.id, drop: (i) => moveSpace(host, session, i) });
}

/** What a space's windows share as a drag group: session ids repeat across machines. */
const windowGroup = (host: HostInfo, session: SessionInfo) => `${host.id} ${session.id}`;

function HostBlock({ host, index, last }: { host: HostInfo; index: number; last: boolean }) {
  const collapsed = prefs.value.collapsedHosts.includes(host.id);
  const toggle = () => {
    const list = prefs.value.collapsedHosts.filter((id) => id !== host.id);
    setPref('collapsedHosts', collapsed ? list : [...list, host.id]);
  };
  const waiting = pending.value.filter((p) => p.host.id === host.id).length;
  return (
    <section class={`host ${dropClass('host', '', host.id, index, last)}`} {...dragAttrs('host', '', host.id)}>
      {multiHost.value || host.status !== 'ok' ? (
        <div class="host-head" onPointerDown={(e) => dragHost(e, host)}>
          <button class="host-toggle" onClick={toggle} aria-expanded={!collapsed}>
            <span class={`chevron ${collapsed ? '' : 'open'}`} aria-hidden="true">
              ›
            </span>
            <span class={`dot dot-${host.status === 'ok' ? 'open' : host.status === 'error' ? 'closed' : 'connecting'}`} />
            <h2 class="host-name">{host.name}</h2>
            {collapsed && waiting > 0 && <span class="pill pill-alert">{waiting}</span>}
          </button>
          <div class="host-btns">
            {host.status === 'ok' && (
              <button class="icon-btn host-btn" aria-label={`Nuevo espacio en ${host.name}`} title="Nuevo espacio" onClick={() => newSession(host)}>
                <IconPlus />
              </button>
            )}
            <button class="icon-btn host-btn" aria-label={`Programar mensaje en ${host.name}`} title="Programar mensaje" onClick={() => openScheduled(host.id)}>
              <IconScheduled />
            </button>
            <button class="icon-btn host-btn" aria-label={`Acciones de ${host.name}`} onClick={() => hostMenu(host)}>
              <IconMore />
            </button>
          </div>
        </div>
      ) : (
        <div class="host-head">
          <h2 class="section-title">Espacios</h2>
          <div class="host-btns">
            <button class="icon-btn host-btn" aria-label="Nuevo espacio" title="Nuevo espacio" onClick={() => newSession(host)}>
              <IconPlus />
            </button>
            <button class="icon-btn host-btn" aria-label="Programar mensaje" title="Programar mensaje" onClick={() => openScheduled(host.id)}>
              <IconScheduled />
            </button>
            <button class="icon-btn host-btn" aria-label="Acciones" onClick={() => hostMenu(host)}>
              <IconMore />
            </button>
          </div>
        </div>
      )}
      <MachineLine host={host} />
      {!(collapsed && multiHost.value) && (
        <>
          {host.status === 'ok' && host.sessions.length === 0 && (
            <div class="host-empty">
              <span class="dim">No hay ningún espacio abierto.</span>
              <button class="btn" onClick={() => newSession(host)}>
                Nuevo espacio
              </button>
            </div>
          )}
          {host.sessions.map((s, i) => (
            <SessionBlock key={s.id} host={host} session={s} index={i} last={i === host.sessions.length - 1} />
          ))}
        </>
      )}
    </section>
  );
}

/**
 * The small line under a machine's head, which leaves the name the head's room: its state first
 * (the spaces icon and their number, read «3 espacios»; «conectando…»; «sin conexión»), then the
 * load values the owner chose to show when connected with a reading: «⧉ 3 · CPU 23 % · Mem 61 % ·
 * 54 °C · Disco 72 %». Under «Espacios» (a single machine, its name not shown) it holds the load
 * alone. With a load, the whole line shows its detail after the mouse rests on it, or on a tap on
 * a touch screen, which neither folds nor drags the machine.
 */
function MachineLine({ host }: { host: HostInfo }) {
  const key = `stats:${host.id}`;
  const tip = useHoverTip(key, statsTip(host.id));
  const touch = useRef(false);
  const named = multiHost.value || host.status !== 'ok';
  if (host.status === 'error') {
    return (
      <div class="host-line">
        <span
          class="host-offline"
          title={host.error || undefined}
          onClick={() => {
            // No hover on a phone: a tap shows the error.
            if (isTouch && host.error) toast(`${host.name}: ${host.error}`, 'error');
          }}
        >
          sin conexión
        </span>
      </div>
    );
  }
  const n = host.sessions.length;
  const state =
    host.status === 'ok' ? (
      <span class="host-spaces">
        <IconSpaces />
        <span aria-hidden="true">{n}</span>
        <span class="visually-hidden">{n === 1 ? '1 espacio' : `${n} espacios`}</span>
      </span>
    ) : (
      'conectando…'
    );
  const stats = host.status === 'ok' ? machineStats.value[host.id] : undefined;
  const items = stats ? statsItems(visibleStats(stats, hubSettings.value?.machineStatsShow ?? ALL_STATS_SHOWN)) : [];
  if (!items.length) return named ? <div class="host-line">{state}</div> : null;
  return (
    <button
      type="button"
      // Under «Espacios» it lines up with that title.
      class={`host-line ${named ? '' : 'solo'}`}
      {...tip}
      onPointerUp={(e) => {
        touch.current = e.pointerType !== 'mouse';
      }}
      onClick={(e) => {
        if (!touch.current) return;
        showHoverTip(key, e.currentTarget, statsTip(host.id));
      }}
    >
      {named && (
        <>
          {state}
          {' · '}
        </>
      )}
      <LoadItems items={items} />
    </button>
  );
}

function SessionBlock({ host, session, index, last }: { host: HostInfo; session: SessionInfo; index: number; last: boolean }) {
  // Before the solo branch: a space can gain or lose its second window while it is shown.
  const headTip = useHoverTip(`space:${host.id}:${session.id}`, spaceTip(host.id, session.id));
  const drag = { ...dragAttrs('space', host.id, session.id), class: dropClass('space', host.id, session.id, index, last) };
  if (isSolo(session)) return <SoloSession host={host} session={session} window={session.windows[0]} drag={drag} />;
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
          <span class="session-num">{session.num ?? '·'}</span>
          {session.icon && (
            <span class="session-icon">
              <StateIcon agent={session.agent} state={spaceState(session)} icon={session.icon} palette={spacePaletteOf(host.id, session.name)} />
            </span>
          )}
          <span class="session-name">{session.name}</span>
          {collapsed && (
            <span class="session-summary">
              {icons.map((w) => (
                <StateIcon key={`${w.agent}:${w.state}`} agent={w.agent} state={w.state} icon={w.icon} palette={spacePaletteOf(host.id, session.name)} />
              ))}{' '}
              {session.windows.length}
            </span>
          )}
          {session.attached > 0 && <span class="attached" title="Hay un cliente de tmux conectado" />}
        </button>
        <button class="icon-btn small-btn" aria-label={`Nueva ventana en ${session.name}`} title="Nueva ventana" onClick={() => newWindow(host, session)}>
          <IconPlus />
        </button>
        <button class="icon-btn small-btn" aria-label={`Acciones de ${session.name}`} onClick={() => sessionMenu(host, session)}>
          <IconMore />
        </button>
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
function SoloSession({ host, session, window, drag }: { host: HostInfo; session: SessionInfo; window: WindowInfo; drag: Record<string, string> }) {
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
          <span class="win-num">{session.num ?? '·'}</span>
          <span class="win-icon">
            {window.icon ? (
              <StateIcon agent={window.agent} state={window.state} icon={window.icon} palette={spacePaletteOf(host.id, session.name)} />
            ) : (
              <StateIcon agent={session.agent} state={spaceState(session)} icon={session.icon} palette={spacePaletteOf(host.id, session.name)} />
            )}
          </span>
          <span class="win-body">
            <span class="win-line">
              <span class={`session-name ${names.pinned ? 'pinned' : ''}`}>{names.lead}</span>
              <span class="win-meta">{meta.join(' · ')}</span>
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
function ChangeLines({ pane, always = false }: { pane: PaneInfo | undefined; always?: boolean }) {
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
  const group = windowGroup(host, session);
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
