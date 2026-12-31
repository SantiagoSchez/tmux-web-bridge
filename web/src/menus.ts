import { h, type ComponentChildren } from 'preact';
import { canSeparate } from '../../shared/board';
import { menuPlaces, moveItem, reindexed, shownPlace } from '../../shared/list-order';
import { spaceMoveTo } from '../../shared/space-list';
import { moveSpaceBefore } from '../../shared/space-order';
import { agentById, markedAgentOf } from '../../shared/agents';
import { stateAgent } from '../../shared/mascots';
import { agentsPhrase, countAgents, resumableSession, resumeCommand } from '../../shared/panes';
import { oneWindowNames } from '../../shared/space-names';
import type { TeamRow } from '../../shared/space-teams';
import type { ActionOp, HostInfo, PaneInfo, SessionInfo, WindowInfo } from '../../shared/types';
import { windowCountText, windowNoun } from '../../shared/vocabulary';
import { agentProposal, choosesAgent, rememberAction } from './launchAgent';
import { prefs, setPref } from './prefs';
import { goHome, openWindow, route } from './router';
import { applyHostOrder, dialog, hosts, hubSettings, isSolo, listedSpaces, multiHost, paletteOpen, spaceCardList, spaceOrder, spaceRowId, tasks, toast, wsStatus, type ClaudeResume, type MenuItem } from './state';
import { kitBehind, kitUpdating, latestRelease } from './updates';
import { hub } from './ws';
import { openChange, openChanges, openFile } from './components/Files';
import { IconPalette, IconSearch } from './components/icons';
import { TASK_ACTIONS } from './components/taskActions';
import { taskCalls } from './components/taskCalls';

// Tree actions shared by the list and the window view. Anything that destroys
// something asks first.

/** Runs `then` as soon as a space just created shows up in the tree with its windows. */
function whenSessionReady(hostId: string, sessionId: string, then: (s: SessionInfo) => void): void {
  const started = Date.now();
  const tick = () => {
    const s = hosts.value.find((h) => h.id === hostId)?.sessions.find((x) => x.id === sessionId);
    if (s?.windows.length) then(s);
    else if (Date.now() - started < 5000) setTimeout(tick, 200);
  };
  tick();
}

/**
 * A space just created shows unfolded. Folds are kept by name: a space created again with
 * the name of one folded before would stay folded.
 */
function unfold(hostId: string, s: SessionInfo): void {
  const { collapsedSessions } = prefs.value;
  const key = `${hostId}:${s.name}`;
  if (collapsedSessions.includes(key)) setPref('collapsedSessions', collapsedSessions.filter((k) => k !== key));
}

/** Opens a window just launched in a space as soon as it shows up in the tree (a task, from Trello or a worktree). */
export function openWindowWhenReady(hostId: string, sessionId: string, windowId: string): void {
  const started = Date.now();
  const tick = () => {
    const s = hosts.value.find((h) => h.id === hostId)?.sessions.find((x) => x.id === sessionId);
    if (s?.windows.some((w) => w.id === windowId)) {
      unfold(hostId, s);
      openWindow(hostId, windowId);
    } else if (Date.now() - started < 5000) setTimeout(tick, 200);
  };
  tick();
}

/** Opens the first window of a space as soon as it shows up in the tree (it was just created). */
export function openSessionWhenReady(hostId: string, sessionId: string): void {
  whenSessionReady(hostId, sessionId, (s) => {
    unfold(hostId, s);
    openWindow(hostId, (s.windows.find((x) => x.active) ?? s.windows[0]).id);
  });
}

/** The machine «Gestionar carpetas» of a dialog of several starts with, which has to be connected: the open window's, else the first such one. */
export function startingHost(): HostInfo | undefined {
  const r = route.value;
  const connected = hosts.value.filter((h) => h.status === 'ok');
  return connected.find((h) => r.name === 'window' && h.id === r.host) ?? connected[0];
}

/** «Nuevo espacio» of the list and of «Acciones», which is of no machine in particular: with several connected, the folders of all. */
export function newSpace(): void {
  const connected = hosts.value.filter((h) => h.status === 'ok');
  if (connected.length === 1) newSession(connected[0]);
  else if (connected.length) dialog.value = { kind: 'project', hosts: connected };
}

export function newSession(host: HostInfo, plain = false): void {
  // Hosts with folders (Settings › Carpetas): pick one, like `c <name>`.
  if (hubSettings.value?.folders[host.id]?.length && !plain) {
    dialog.value = { kind: 'project', hosts: [host] };
    return;
  }
  dialog.value = {
    kind: 'prompt',
    title: 'Nuevo espacio',
    label: `Espacio nuevo en ${host.name}`,
    value: '',
    placeholder: 'Nombre (vacío = automático)',
    confirm: 'Crear',
    noFocus: true, // the name is optional: no keyboard popping up on a phone
    onSubmit: async (name) => {
      const res = await hub.action<{ session: string }>(host.id, { op: 'newSession', name: name || undefined });
      if (res?.session) whenSessionReady(host.id, res.session, (s) => unfold(host.id, s));
    },
    extra: {
      label: 'Temporal',
      title: 'En una carpeta temporal, con el agente: se borra al cerrar el espacio',
      run: async () => {
        // No dialog to choose in: the agent this device launched last on the machine.
        const op: ActionOp = { op: 'tempSpace', skipPermissions: prefs.value.skipPermissions, agent: choosesAgent(host.id) ? agentProposal(host.id) : undefined };
        const res = await hub.action<{ session: string }>(host.id, op);
        rememberAction(host.id, op);
        if (res?.session) openSessionWhenReady(host.id, res.session);
      },
    },
  };
}

/** Opens a window just made from the panel, in place of the one open (if any). */
export function openNewWindow(hostId: string, res: { window: string; pane: string }): void {
  openWindow(hostId, res.window, res.pane, route.value.name === 'window');
}

const hasFolders = (host: HostInfo) => !!hubSettings.value?.folders[host.id]?.length;

/** What the ways to another window of a space are called: with no folder to open an agent in, they ask for a name and open a terminal. */
export const newWindowLabel = (host: HostInfo) => (hasFolders(host) ? 'Nuevo agente' : 'Nuevo terminal');

export function newWindow(host: HostInfo, session: SessionInfo, open = true, plain = false): void {
  // Hosts with folders: pick one, as «Nuevo espacio» does, and the window opens there.
  if (hasFolders(host) && !plain) {
    dialog.value = { kind: 'project', hosts: [host], session };
    return;
  }
  dialog.value = {
    kind: 'prompt',
    title: 'Nuevo terminal',
    label: `En ${session.name}`,
    value: '',
    placeholder: 'Nombre (vacío = automático)',
    confirm: 'Crear',
    onSubmit: async (name) => {
      const res = await hub.action<{ window: string; pane: string }>(host.id, { op: 'newWindow', session: session.id, name: name || undefined });
      if (open && res?.window) openNewWindow(host.id, res);
    },
    extra: {
      label: 'Temporal',
      title: choosesAgent(host.id) ? 'En una carpeta temporal, con el agente: se borra al cerrar el agente' : 'En una carpeta temporal: se borra al cerrar el terminal',
      run: async () => {
        const op: ActionOp = { op: 'tempSpace', session: session.id, skipPermissions: prefs.value.skipPermissions, agent: choosesAgent(host.id) ? agentProposal(host.id) : undefined };
        const res = await hub.action<{ window: string; pane: string }>(host.id, op);
        rememberAction(host.id, op);
        if (open && res?.window) openNewWindow(host.id, res);
      },
    },
  };
}

export function renameSession(host: HostInfo, session: SessionInfo): void {
  dialog.value = {
    kind: 'prompt',
    title: 'Renombrar espacio',
    value: session.name,
    confirm: 'Guardar',
    onSubmit: (name) => {
      if (name.trim()) void hub.action(host.id, { op: 'renameSession', session: session.id, name });
    },
  };
}

/** «Colores de las mascotas»: the dialog that chooses the palette of a space's mascots (the hub keeps it under the machine and the space's name). */
export function mascotPalettes(host: HostInfo, session: SessionInfo): void {
  dialog.value = { kind: 'mascotPalette', host: host.id, session: session.name };
}

export function renameWindow(host: HostInfo, window: WindowInfo): void {
  dialog.value = {
    kind: 'prompt',
    title: `Renombrar ${windowNoun(window.panes)}`,
    label: 'Vacío = nombre automático (proyecto de Claude o comando)',
    value: window.pinned ? window.name : '',
    placeholder: window.name,
    confirm: 'Guardar',
    onSubmit: (name) => void hub.action(host.id, { op: 'renameWindow', window: window.id, name }),
  };
}

/** The agents open in these panes, with how to resume each one once closed. */
function agentResumes(panes: { pane: PaneInfo; where: string }[]): ClaudeResume[] {
  return panes.flatMap(({ pane, where }) => {
    const command = resumeCommand(pane);
    if (!command) return [];
    return [{ label: [`${pane.icon || '🤖'} ${pane.path.split('/').pop() || pane.path}`, where].filter(Boolean).join(' · '), session: resumableSession(pane.agentSession), command }];
  });
}

/** What the close dialog adds when an agent is open in what is about to close: how many of each, by name. */
function agentWarning(panes: PaneInfo[]): string {
  const counts = countAgents(panes.map(markedAgentOf));
  const total = counts.reduce((n, c) => n + c.count, 0);
  if (!total) return '';
  return total === 1
    ? ` Tiene ${agentsPhrase(counts)} abierto: al cerrar se copia el comando para reanudarlo.`
    : ` Tiene ${agentsPhrase(counts)} abiertos: al cerrar se copian los comandos para reanudarlos.`;
}

/** The agents at work in these panes as a person says it («un Claude, un Antigravity y un Copilot»); a state with no known agent is Claude's, the only one whose hooks ran before the kit marked the pane. */
function workingAgents(panes: PaneInfo[]): string {
  return agentsPhrase(countAgents(panes.filter((p) => p.state === 'busy').map((p) => agentById(stateAgent(p)))));
}

export function killSession(host: HostInfo, session: SessionInfo, leave = false): void {
  const counted = windowCountText(session.windows);
  const resume = agentResumes(
    session.windows.flatMap((w) =>
      w.panes.map((pane) => ({
        pane,
        where: session.windows.length > 1 || w.panes.length > 1 ? `${windowNoun(w.panes)} ${w.index}${w.panes.length > 1 ? `, panel ${pane.index}` : ''}` : '',
      })),
    ),
  );
  dialog.value = {
    kind: 'confirm',
    title: `¿Cerrar el espacio «${session.name}»?`,
    message:
      (session.windows.length === 1
        ? `Se cerrará ${counted} y todo lo que se esté ejecutando en él.`
        : // «sus» does not go before «1 agente y 2 terminales».
          `Se cerrarán ${counted.startsWith('1 ') ? '' : 'sus '}${counted} y todo lo que se esté ejecutando en ellos.`) + agentWarning(session.windows.flatMap((w) => w.panes)),
    confirm: 'Cerrar espacio',
    danger: true,
    resume,
    // Only a space of one window offers its worktrees: closing more would ask about many at once.
    worktreesOf: session.windows.length === 1 ? { host: host.id, window: session.windows[0].id } : undefined,
    onSubmit: async (worktrees) => {
      await hub.action(host.id, { op: 'killSession', session: session.id, worktrees });
      if (leave) goHome();
    },
  };
}

export function killWindow(host: HostInfo, window: WindowInfo, leave = false): void {
  const resume = agentResumes(window.panes.map((pane) => ({ pane, where: window.panes.length > 1 ? `panel ${pane.index}` : '' })));
  const noun = windowNoun(window.panes);
  dialog.value = {
    kind: 'confirm',
    title: `¿Cerrar el ${noun} «${window.name}»?`,
    message:
      (window.panes.length > 1 ? `Tiene ${window.panes.length} paneles; se cerrarán todos.` : 'Se terminará lo que se esté ejecutando en él.') +
      agentWarning(window.panes),
    confirm: `Cerrar ${noun}`,
    danger: true,
    resume,
    worktreesOf: { host: host.id, window: window.id },
    onSubmit: async (worktrees) => {
      await hub.action(host.id, { op: 'killWindow', window: window.id, worktrees });
      if (leave) goHome();
    },
  };
}

export function killPane(host: HostInfo, window: WindowInfo, pane: PaneInfo): void {
  const last = window.panes.length === 1;
  const resume = agentResumes([{ pane, where: '' }]);
  dialog.value = {
    kind: 'confirm',
    title: `¿Cerrar el panel ${pane.index}?`,
    message: `${pane.command}${last ? ` · Es el único panel: se cerrará el ${windowNoun(window.panes)}.` : ''}${agentWarning([pane])}`,
    confirm: 'Cerrar panel',
    danger: true,
    resume,
    onSubmit: async () => {
      await hub.action(host.id, { op: 'killPane', pane: pane.id });
      if (last) goHome();
    },
  };
}

/** Restarts every pane of a window: fresh shell (.zshrc reloaded) and its agents resumed. */
export function reloadWindow(host: HostInfo, window: WindowInfo): void {
  const agents = window.panes.filter((p) => markedAgentOf(p) !== null);
  const busy = window.panes.filter((p) => p.state === 'busy');
  const many = window.panes.length > 1;
  let message = many
    ? `Se reinician sus ${window.panes.length} paneles con una shell nueva, que vuelve a cargar .zshrc.`
    : 'Se reinicia el panel con una shell nueva, que vuelve a cargar .zshrc.';
  if (agents.length) {
    const open = agentsPhrase(countAgents(agents.map(markedAgentOf)));
    message += ` ${agents.length > 1 ? 'Se vuelven' : 'Se vuelve'} a abrir ${open} con su conversación${many ? ` (panel ${agents.map((p) => p.index).join(', ')})` : ''}.`;
  }
  if (busy.length) message += ` ⚠️ Hay ${workingAgents(busy)} trabajando${many ? ` en ${busy.length > 1 ? 'los paneles' : 'el panel'} ${busy.map((p) => p.index).join(', ')}` : ''}: se interrumpirá lo que esté haciendo.`;
  dialog.value = {
    kind: 'confirm',
    title: `¿Recargar «${window.name}»?`,
    message,
    confirm: 'Recargar',
    danger: busy.length > 0,
    // Every agent the kit reloads takes a permission mode.
    permissions: agents.length > 0,
    onSubmit: () => void hub.action(host.id, { op: 'reloadWindow', window: window.id, skipPermissions: prefs.value.skipPermissions }),
  };
}

/**
 * A window's actions, from the list or from the window itself. `pane` is the one
 * split/zoomed (default: the window's active pane); `extra` goes before closing it.
 * The only window of a space stands for the space: its menu also renames and closes it.
 * `inView`: opened from the window's own header, whose ± button already shows its changed
 * files; from the list, the menu has that too.
 */
export function windowMenu(
  host: HostInfo,
  session: SessionInfo,
  window: WindowInfo,
  { pane, extra = [], leave = false, top, inView = false, hang }: { pane?: PaneInfo; extra?: MenuItem[]; leave?: boolean; top?: ComponentChildren; inView?: boolean; hang?: TeamRow } = {},
): void {
  const target = pane ?? window.panes.find((p) => p.active) ?? window.panes[0];
  const solo = isSolo(session);
  const noun = windowNoun(window.panes);
  // The space's own entries: in the menu of the row that is the space, and in that of a row that hangs
  // from its orchestrator when no card holds the space's menu.
  const withSpace = solo || hang?.spaceCarded === false;
  // The proposal of each active OpenSpec change of the pane's repository (its tasks open from the header).
  const proposals: MenuItem[] = target
    ? (target.changes ?? [])
        .filter((c) => c.proposal)
        .map((c) => ({ label: `Propuesta de ${c.name}`, icon: '☑', run: () => openFile({ host: host.id, window: window.id, pane: target.id }, `${c.path}/proposal.md`) }))
    : [];
  const items: MenuItem[] = [
    // In the window itself, where a phone has no keyboard shortcut nor the list's top bar.
    ...(inView ? [{ label: 'Buscar', icon: h(IconSearch, null), run: () => (paletteOpen.value = true) }] : []),
    ...(inView ? [] : [{ label: 'Ficheros cambiados', icon: '±', run: () => openChanges({ host: host.id, window: window.id, pane: target?.id }) }]),
    ...proposals,
    // Also where a finished worktree, whose changes are archived on its branch and have no header button, opens them; only while OpenSpec is on.
    ...(hubSettings.value?.openspec && target?.git ? [{ label: 'Cambios de OpenSpec', icon: '☑', run: () => openChange({ host: host.id, window: window.id, pane: target.id }, target.changes?.[0]?.name ?? '') }] : []),
    { label: noun === 'agente' ? 'Recargar agente (.zshrc y el agente)' : 'Recargar terminal (.zshrc)', icon: '↻', run: () => reloadWindow(host, window) },
    ...(withSpace
      ? [
          { label: 'Renombrar espacio', icon: '✎', run: () => renameSession(host, session) },
          { label: 'Colores de las mascotas', icon: h(IconPalette, null), run: () => mascotPalettes(host, session) },
        ]
      : []),
    { label: `Renombrar ${noun}`, icon: '✎', run: () => renameWindow(host, window) },
    { label: `${newWindowLabel(host)} en este espacio`, icon: '＋', run: () => newWindow(host, session) },
    { label: 'Dividir lado a lado  │', icon: '◫', run: () => target && void hub.action(host.id, { op: 'splitPane', pane: target.id, direction: 'h' }) },
    { label: 'Dividir arriba y abajo  ─', icon: '⊟', run: () => target && void hub.action(host.id, { op: 'splitPane', pane: target.id, direction: 'v' }) },
  ];
  if (window.panes.length > 1)
    items.push({ label: window.zoomed ? 'Quitar zoom' : 'Zoom al panel', icon: '⤢', run: () => target && void hub.action(host.id, { op: 'zoomPane', pane: target.id }) });
  if (hang) {
    // Its place is its orchestrator's: it is separated from it, not moved.
    const card = tasks.peek().find((t) => t.id === hang.card);
    if (card && canSeparate(card)) items.push({ label: TASK_ACTIONS.separate.label, icon: h(TASK_ACTIONS.separate.Icon, null), run: () => void taskCalls.separate(card) });
  } else if (solo) {
    // A single-row space moves as a space; any other window, among its space's windows.
    items.push(...spaceOrderItems(host, session));
  } else {
    items.push(...orderItems(session.windows.map((w) => w.id), shownWindows(host, session), window.id, (i) => moveWindow(host, session, window, i)));
  }
  items.push(...extra);
  if (!solo) items.push({ label: `Cerrar ${noun}`, icon: '✕', danger: true, run: () => killWindow(host, window, leave) });
  if (withSpace) items.push({ label: 'Cerrar espacio', icon: '✕', danger: true, run: () => killSession(host, session, leave) });
  // A one-window space is named as its row names it (oneWindowNames).
  const names = solo ? oneWindowNames(session, window) : { lead: window.name, other: session.name };
  const title = names.lead;
  const subtitle = [names.other, multiHost.value ? host.name : ''].filter(Boolean).join(' · ');
  dialog.value = { kind: 'menu', title: `${window.icon ? window.icon + ' ' : ''}${title}`, subtitle: subtitle || undefined, top, items };
}

export function sessionMenu(host: HostInfo, session: SessionInfo): void {
  const items: MenuItem[] = [
    { label: newWindowLabel(host), icon: '＋', run: () => newWindow(host, session) },
    { label: 'Renombrar espacio', icon: '✎', run: () => renameSession(host, session) },
    { label: 'Colores de las mascotas', icon: h(IconPalette, null), run: () => mascotPalettes(host, session) },
    ...spaceOrderItems(host, session),
    { label: 'Cerrar espacio', icon: '✕', danger: true, run: () => killSession(host, session) },
  ];
  dialog.value = { kind: 'menu', title: session.name, subtitle: host.name, items };
}

/**
 * «Subir», «Bajar» and «Poner arriba del todo» for the row `id` of the order `ids`, of which the
 * list shows `shown`, each disabled where it would not move it past a row shown; `move(index)` puts
 * it before the one now at `index` of the order.
 */
function orderItems(ids: readonly string[], shown: readonly string[], id: string, move: (index: number) => void): MenuItem[] {
  if (ids.length < 2) return [];
  const places = menuPlaces(ids, shown, id);
  const entry = (label: string, icon: string, place: number | null): MenuItem => ({ label, icon, disabled: place === null, run: () => place !== null && move(place) });
  return [entry('Subir', '↑', places.up), entry('Bajar', '↓', places.down), entry('Poner arriba del todo', '⤒', places.top)];
}

const listedIds = () => listedSpaces.value.map((s) => spaceRowId(s.host, s.session));
/** The spaces that show a card: those a row can be moved past. */
const shownSpaces = () => spaceCardList.value.map((c) => spaceRowId(c.host, c.session));
/** The windows the card of a space shows, none when it has no card. */
const shownWindows = (host: HostInfo, session: SessionInfo): string[] =>
  spaceCardList.value.find((c) => c.host.id === host.id && c.session.id === session.id)?.windows.map((w) => w.window.id) ?? [];

/** The order entries of a space: it moves along the whole list, whatever the machine. */
function spaceOrderItems(host: HostInfo, session: SessionInfo): MenuItem[] {
  return orderItems(listedIds(), shownSpaces(), spaceRowId(host, session), (i) => moveSpace(host, session, i));
}

/** A space's card dropped before the card now at `gap` of those shown (their count: last). */
export function dropSpace(host: HostInfo, session: SessionInfo, gap: number): void {
  const place = shownPlace(listedIds(), shownSpaces(), spaceRowId(host, session), gap);
  if (place !== null) moveSpace(host, session, place);
}

/** A window dropped before the one now at `gap` of those its card shows (their count: last). */
export function dropWindow(host: HostInfo, session: SessionInfo, window: WindowInfo, gap: number): void {
  const place = shownPlace(session.windows.map((w) => w.id), shownWindows(host, session), window.id, gap);
  if (place !== null) moveWindow(host, session, window, place);
}

/**
 * Moves a machine so it lands before the one now at `index` (the list's length:
 * last). The hub keeps the order for every device.
 */
export function moveHost(id: string, index: number): void {
  const ids = moveItem(hosts.value.map((h) => h.id), id, index);
  if (!ids) return;
  if (wsStatus.value !== 'open') return toast('Sin conexión con el servidor', 'error');
  applyHostOrder(ids);
  hub.send({ t: 'hostOrder', hosts: ids });
}

/**
 * Shows `next` in place of its machine at once and sends `op`, which writes the order into
 * the machine's tmux; the hub's broadcast confirms it. On failure (shown by hub.action) the
 * machine as it was comes back, unless a broadcast has already replaced the copy.
 */
function reorder(next: HostInfo, op: ActionOp): void {
  const before = hosts.value.find((h) => h.id === next.id);
  if (!before) return;
  hosts.value = hosts.value.map((h) => (h === before ? next : h));
  void hub.action(next.id, op).catch(() => {
    if (hosts.value.includes(next)) hosts.value = hosts.value.map((h) => (h === next ? before : h));
  });
}

/**
 * Moves a space so it lands before the one now at `index` of the list (their count: last). The
 * new order shows at once; on failure (shown by hub.moveSpace) the one before comes back,
 * unless the hub has sent another since.
 */
function moveSpace(host: HostInfo, session: SessionInfo, index: number): void {
  const space = { host: host.id, name: session.name };
  const move = spaceMoveTo(
    listedSpaces.value.map((s) => ({ host: s.host.id, name: s.session.name })),
    space,
    index,
  );
  if (!move) return;
  if (wsStatus.value !== 'open') return toast('Sin conexión con el servidor', 'error');
  const before = spaceOrder.value;
  const next = moveSpaceBefore(before, space, move.before);
  if (next) spaceOrder.value = next;
  void hub.moveSpace(host.id, session.name, move.before).catch(() => {
    if (spaceOrder.value === next) spaceOrder.value = before;
  });
}

/**
 * Moves a window so it lands before the one now at `index` of its space (their count: last),
 * on the indices the space has, as the hub swaps them.
 */
function moveWindow(host: HostInfo, session: SessionInfo, window: WindowInfo, index: number): void {
  const current = hosts.value.find((h) => h.id === host.id);
  const space = current?.sessions.find((s) => s.id === session.id);
  const ids = space && moveItem(space.windows.map((w) => w.id), window.id, index);
  if (!current || !space || !ids) return;
  if (wsStatus.value !== 'open') return toast('Sin conexión con el servidor', 'error');
  const windows = reindexed(space.windows, ids);
  const sessions = current.sessions.map((s) => (s === space ? { ...space, windows } : s));
  reorder({ ...current, sessions }, { op: 'orderWindows', session: space.id, windows: ids });
}

export function hostMenu(host: HostInfo): void {
  const items: MenuItem[] = [{ label: 'Nuevo espacio', icon: '＋', disabled: host.status !== 'ok', run: () => newSession(host) }];
  if (multiHost.value) {
    const i = hosts.value.findIndex((h) => h.id === host.id);
    items.push(
      { label: 'Subir en la lista', icon: '↑', disabled: i === 0, run: () => moveHost(host.id, i - 1) },
      { label: 'Bajar en la lista', icon: '↓', disabled: i === hosts.value.length - 1, run: () => moveHost(host.id, i + 2) },
      { label: 'Poner arriba del todo', icon: '⤒', disabled: i === 0, run: () => moveHost(host.id, 0) },
    );
  }
  const latest = latestRelease.value;
  if (latest && kitBehind(host, latest)) {
    items.push({ label: `Actualizar el kit a v${latest}`, icon: '⇡', disabled: kitUpdating.value, run: () => updateKits([host], latest) });
  }
  if (host.reboot) items.push({ label: 'Reiniciar la máquina', icon: '⏻', danger: true, run: () => rebootHost(host) });
  dialog.value = { kind: 'menu', title: host.name, items };
}

/**
 * Moves the kit of these machines to the release (the hub picks the version), one action
 * per machine so a sleeping one does not hold the others back. Failures come as their own
 * toast (hub.action shows them, with the machine's name); what worked, in one.
 */
export function updateKits(list: HostInfo[], latest: string): void {
  const names = list.map((h) => `${h.name} (${h.kit ?? 'sin versión'})`).join(', ');
  dialog.value = {
    kind: 'confirm',
    title: `¿Actualizar el kit a v${latest}?`,
    message: `${names}. Se recarga su configuración de tmux: no se cierra nada y los agentes abiertos no se reinician.`,
    confirm: 'Actualizar',
    onSubmit: async () => {
      kitUpdating.value = true;
      const results = await Promise.allSettled(list.map((h) => hub.action<{ version: string }>(h.id, { op: 'updateKit' }).then((r) => ({ host: h, ...r }))));
      kitUpdating.value = false;
      const done = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
      if (done.length) toast(`Kit ${done[0].version} en ${done.map((d) => d.host.name).join(', ')}`);
    },
  };
}

export function rebootHost(host: HostInfo): void {
  const windows = windowCountText(host.sessions.flatMap((s) => s.windows));
  const busy = host.sessions.flatMap((s) => s.windows.flatMap((w) => w.panes)).filter((p) => p.state === 'busy');
  let message =
    host.status === 'ok' && host.sessions.length
      ? `Se cerrarán sus ${host.sessions.length} espacios (${windows}) y todo lo que se esté ejecutando en ellos.`
      : 'Se reiniciará el sistema operativo.';
  if (busy.length) message += ` ⚠️ Hay ${workingAgents(busy)} trabajando en ${busy.length === 1 ? 'un panel' : `${busy.length} paneles`}.`;
  message += ' Volverá a aparecer en la lista cuando arranque.';
  dialog.value = {
    kind: 'confirm',
    title: `¿Reiniciar ${host.name}?`,
    message,
    confirm: 'Reiniciar',
    danger: true,
    onSubmit: async () => {
      await hub.action(host.id, { op: 'reboot' });
      toast(`Reiniciando ${host.name}…`);
    },
  };
}
