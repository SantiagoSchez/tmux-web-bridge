import { h, type ComponentChildren } from 'preact';
import { settingsBlocks } from '../../shared/settings-sections';
import type { PanelShortcutId } from '../../shared/shortcuts';
import type { AutomationInfo, AutomationRun, HostInfo, SessionInfo, WindowInfo } from '../../shared/types';
import { api } from './api';
import { auth } from './auth';
import { openChanges, openExplorer } from './components/Files';
import { IconActivity, IconAgents, IconFileDiff, IconFolder, IconGear, IconGrid, IconNotes, IconPlus, IconScheduled, IconSidebar, IconSidebarRight } from './components/icons';
import { newSpace, newWindow, newWindowLabel } from './menus';
import { isDesktop, toggleScratchpads, toggleSidebar } from './prefs';
import { openTasks, route, toggleGrid } from './router';
import { dialog, hosts, settingsTab, sheet, toast } from './state';
import { windowNoun } from '../../shared/vocabulary';

// What the panel can do, as the search's «Acciones» lists it: a new action of the panel gets its
// entry here, calling the function that already does it.

export interface PanelAction {
  id: string;
  label: string;
  /** Shown small under the label, and searched with it (the space of «Nuevo agente en este espacio»). */
  hint?: string;
  icon: ComponentChildren;
  /** The configurable shortcut that does the same, shown beside it. */
  shortcut?: PanelShortcutId;
  run: () => void;
}

export interface ActionContext {
  /** The open window and the pane it works on; null with none open. */
  open: { host: HostInfo; session: SessionInfo; window: WindowInfo; pane?: string } | null;
  automations: readonly AutomationInfo[];
}

export const RUN_LABEL: Record<AutomationRun['status'], string> = { launching: '⏳ Lanzándose', launched: '▶ Lanzada', skipped: '⏭ Saltada', error: '⚠ Falló', sending: '✉ Mensaje en espera', sent: '✓ Mensaje entregado' };

/** Runs an automation now and says how it went: «Ejecutar ahora» of the settings and «Acciones» of the search. False when the hub could not be asked. */
export async function runAutomation(a: Pick<AutomationInfo, 'id' | 'name'>): Promise<boolean> {
  try {
    const r = await api<AutomationRun>(`/api/automations/${a.id}/run`, {});
    toast(r.status === 'launched' ? `«${a.name}» lanzada${r.notice ? `: ${r.notice}` : ''}` : `«${a.name}»: ${r.message ?? RUN_LABEL[r.status]}`, r.status === 'error' ? 'error' : 'info');
    return true;
  } catch (err) {
    toast((err as Error).message, 'error');
    return false;
  }
}

const hostName = (id: string) => hosts.value.find((x) => x.id === id)?.name ?? id;

/** Where an automation works: the folder it launches in, or the window of the agent it writes to. */
const placeName = (a: AutomationInfo) => (a.does === 'message' ? a.to.windowName : (a.target.sub ?? a.target.folder));

function confirmRun(a: AutomationInfo): void {
  dialog.value = {
    kind: 'confirm',
    title: `¿Ejecutar «${a.name}»?`,
    message: `Se lanza ahora en ${hostName(a.host)} › ${placeName(a)}.`,
    confirm: 'Ejecutar',
    onSubmit: () => void runAutomation(a),
  };
}

/** The actions of the panel as it is now: those of the open window only with one open, the folds only on a computer. */
export function panelActions({ open, automations }: ActionContext): PanelAction[] {
  const actions: PanelAction[] = [];
  if (hosts.value.some((host) => host.status === 'ok')) actions.push({ id: 'newSession', label: 'Nuevo espacio', icon: h(IconPlus, null), run: newSpace });
  if (open) {
    const { host, session, window, pane } = open;
    const origin = { host: host.id, window: window.id, pane };
    actions.push(
      { id: 'newWindow', label: `${newWindowLabel(host)} en este espacio`, hint: session.name, icon: h(IconPlus, null), run: () => newWindow(host, session) },
      { id: 'changes', label: 'Ficheros cambiados', icon: h(IconFileDiff, null), run: () => openChanges(origin) },
      { id: 'explorer', label: `Explorar la carpeta del ${windowNoun(window.panes)}`, icon: h(IconFolder, null), run: () => openExplorer(origin, '.') },
    );
  }
  actions.push(
    { id: 'quickNote', label: 'Nota rápida', icon: h(IconNotes, null), shortcut: 'quickNote', run: () => (dialog.value = { kind: 'quickNote' }) },
    // Opens it: chosen while it is already open, it stays.
    { id: 'grid', label: 'Cuadrícula', icon: h(IconGrid, null), run: () => route.value.name !== 'grid' && toggleGrid() },
    { id: 'activity', label: 'Actividad', icon: h(IconActivity, null), run: () => (sheet.value = 'activity') },
    { id: 'tasks', label: 'Agentes', icon: h(IconAgents, null), shortcut: 'tasks', run: openTasks },
  );
  if (isDesktop.value)
    actions.push(
      { id: 'foldList', label: 'Plegar la lista', icon: h(IconSidebar, null), shortcut: 'foldList', run: toggleSidebar },
      { id: 'foldPads', label: 'Plegar los scratchpads', icon: h(IconSidebarRight, null), shortcut: 'foldPads', run: toggleScratchpads },
    );
  for (const block of settingsBlocks(auth.value?.method === 'password'))
    for (const s of block.sections)
      actions.push({
        id: `settings:${s.id}`,
        label: `Ajustes › ${s.label}`,
        icon: h(IconGear, null),
        run: () => {
          settingsTab.value = s.id;
          sheet.value = 'settings';
        },
      });
  // Last: they come after the rest, once the hub answers, and must not move what is already listed.
  for (const a of automations)
    actions.push({ id: `automation:${a.id}`, label: `Ejecutar «${a.name}»`, hint: `${hostName(a.host)} › ${placeName(a)}`, icon: h(IconScheduled, null), run: () => confirmRun(a) });
  return actions;
}
