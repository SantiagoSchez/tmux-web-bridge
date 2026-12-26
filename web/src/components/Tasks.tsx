import { useEffect, useState } from 'preact/hooks';
import { columnName, inboxOrder, isTempTarget, TASK_LIMIT_MAX, TASK_LIMIT_MIN, DEFAULT_TASK_SETTINGS } from '../../../shared/board';
import type { BoardTask, TaskColumn, TaskSettings, WindowInfo } from '../../../shared/types';
import { agentById } from '../../../shared/agents';
import { stateAgent } from '../../../shared/mascots';
import { api } from '../api';
import { isDesktop, prefs } from '../prefs';
import { closeTasks, openWindow } from '../router';
import { findWindow, hosts, hubSettings, spacePaletteOf, stateLabel, taskLayer, tasks, toast, wsStatus } from '../state';
import { ago } from '../time';
import { hub } from '../ws';
import { originLink, originNumber, originPlace, TaskForm } from './TaskForm';
import { TaskExplorer } from './TaskExplorer';
import { IconBack, IconClose, IconPlus } from './icons';
import { StateIcon } from './Mascot';
import { Starfield } from './Starfield';

// The «Tareas» mode: the board of tasks on Trello cards and GitHub issues, with Inbox, Doing
// and Done, the queue's limits and its pause. The hub keeps the tasks and runs the queue
// (server/src/board.ts); every panel shows them as the hub sends them.

const COLUMNS: TaskColumn[] = ['inbox', 'doing', 'done'];

/** A column's tasks in the order it shows them: the Inbox as the queue takes it, Doing by launch, Done the latest first. */
function columnTasks(list: BoardTask[], c: TaskColumn): BoardTask[] {
  if (c === 'inbox') return inboxOrder(list);
  if (c === 'doing') return list.filter((t) => t.column === 'doing').sort((a, b) => (a.doingAt ?? 0) - (b.doingAt ?? 0));
  return list.filter((t) => t.column === 'done').sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
}

/** A call to a task's route; what fails is a notice. */
async function act(path: string, body?: unknown, method?: 'PATCH' | 'DELETE'): Promise<BoardTask | null> {
  try {
    return await api<BoardTask>(path, body, method);
  } catch (err) {
    toast((err as Error).message, 'error');
    return null;
  }
}

/** The board, over the whole screen: three columns on a computer, one at a time with tabs on a phone. */
export function Tasks() {
  const desktop = isDesktop.value;
  const list = tasks.value;
  const [tab, setTab] = useState<TaskColumn>('inbox');
  const layer = taskLayer.value;
  // What is open over the board goes with it.
  useEffect(() => () => void (taskLayer.value = null), []);
  const settings = hubSettings.value?.tasks ?? DEFAULT_TASK_SETTINGS;
  const doing = list.filter((t) => t.column === 'doing').length;

  return (
    <div class="tb">
      <Starfield />
      <header class="wv-head">
        {!desktop && (
          <button class="icon-btn" aria-label="Volver a la lista" onClick={closeTasks}>
            <IconBack />
          </button>
        )}
        <div class="wv-title">
          <div class="wv-name">Tareas</div>
          <div class="wv-sub">
            <span>
              {doing} en curso{settings.paused ? ' · cola en pausa' : ''}
            </span>
          </div>
        </div>
        <button class="btn btn-primary tb-add" onClick={() => (taskLayer.value = { kind: 'explorer', place: prefs.value.taskPlace ?? undefined })}>
          <IconPlus /> Añadir
        </button>
        {desktop && (
          <button class="icon-btn" aria-label="Cerrar el tablero" title="Volver a la lista" onClick={closeTasks}>
            <IconClose />
          </button>
        )}
      </header>
      <Limits settings={settings} />
      {!desktop && (
        <div class="tb-tabs" role="tablist" aria-label="Columnas">
          {COLUMNS.map((c) => (
            <button key={c} role="tab" aria-selected={tab === c} class={`pchip ${tab === c ? 'on' : ''}`} onClick={() => setTab(c)}>
              {columnName(c)} <span class="dim">{columnTasks(list, c).length}</span>
            </button>
          ))}
        </div>
      )}
      <div class="tb-columns scroll">
        {(desktop ? COLUMNS : [tab]).map((c) => (
          <section key={c} class="tb-column" aria-label={columnName(c)}>
            {desktop && (
              <h2 class="tb-column-head">
                {columnName(c)} <span class="dim">{columnTasks(list, c).length}</span>
              </h2>
            )}
            <ul class="tb-list">
              {columnTasks(list, c).map((t) => (
                <TaskCard key={t.id} t={t} place={c === 'inbox' ? inboxOrder(list).indexOf(t) + 1 : 0} edit={() => (taskLayer.value = { kind: 'edit', task: t })} />
              ))}
            </ul>
            {!columnTasks(list, c).length && <p class="dim small tb-empty">{EMPTY[c]}</p>}
          </section>
        ))}
      </div>
      {layer?.kind === 'explorer' && <TaskExplorer />}
      {layer?.kind === 'edit' && <TaskForm origin={layer.task.origin} task={layer.task} close={() => (taskLayer.value = null)} />}
    </div>
  );
}

const EMPTY: Record<TaskColumn, string> = {
  inbox: 'Nada en la cola. «Añadir» trae una tarjeta de Trello o un issue de GitHub.',
  doing: 'Ninguna tarea en curso.',
  done: 'Nada hecho en los últimos 7 días.',
};

/** The queue's limits and its pause, the same on every device: the hub keeps them, and ignores a limit out of range. */
function Limits({ settings }: { settings: TaskSettings }) {
  const send = (patch: Partial<TaskSettings>) => {
    if (wsStatus.value !== 'open') return toast('Sin conexión con el servidor central: no se ha cambiado', 'error');
    hub.send({ t: 'settings', settings: { tasks: { ...settings, ...patch } } });
  };
  return (
    <div class="tb-limits">
      <LimitField label="En curso, como mucho" value={settings.maxRunning} onSave={(v) => send({ maxRunning: v })} />
      <LimitField label="Por máquina" value={settings.maxPerMachine} onSave={(v) => send({ maxPerMachine: v })} />
      <label class="kb-check">
        <input type="checkbox" checked={settings.paused} onChange={(e) => send({ paused: e.currentTarget.checked })} />
        Pausar la cola
      </label>
    </div>
  );
}

/** A limit: a whole number from 1 to 20, sent when it changes; anything else goes back to the hub's value. */
function LimitField({ label, value, onSave }: { label: string; value: number; onSave: (v: number) => void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const commit = () => {
    const v = Number(text);
    if (Number.isInteger(v) && v >= TASK_LIMIT_MIN && v <= TASK_LIMIT_MAX) {
      if (v !== value) onSave(v);
      return;
    }
    toast(`Un número entero de ${TASK_LIMIT_MIN} a ${TASK_LIMIT_MAX}`, 'error');
    setText(String(value));
  };
  return (
    <label class="tb-limit">
      <span class="dim small">{label}</span>
      <input
        class="text-input"
        type="number"
        inputMode="numeric"
        min={TASK_LIMIT_MIN}
        max={TASK_LIMIT_MAX}
        value={text}
        onInput={(e) => setText(e.currentTarget.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && commit()}
      />
    </label>
  );
}

/** Where a task's window stands, as the list shows it, or why it cannot be shown. */
function windowState(t: BoardTask): { text: string; mascot?: WindowInfo; palette?: number; open?: () => void } {
  const host = hosts.value.find((h) => h.id === t.host);
  if (!t.window) return { text: 'Sin ventana' };
  if (!host || host.status !== 'ok') return { text: `${host?.name ?? t.host} no está conectada` };
  const found = t.windowLost ? null : findWindow(t.host, t.window.window);
  if (!found) return { text: 'No se encuentra la ventana' };
  const pane = found.window.panes.find((p) => p.id === t.window!.pane);
  const state = pane?.state ?? found.window.state;
  const w = t.window;
  return { text: state ? stateLabel(state, pane?.state ? stateAgent(pane) : found.window.agent) : 'Abierta', mascot: found.window.state ? found.window : undefined, palette: spacePaletteOf(t.host, found.session.name), open: () => openWindow(t.host, w.window, pane ? w.pane : null) };
}

/** One task: what it is about, where it runs and how it is going, and what can be done with it in its column. */
function TaskCard({ t, place, edit }: { t: BoardTask; place: number; edit: () => void }) {
  const hostName = hosts.value.find((h) => h.id === t.host)?.name ?? t.host;
  const folder = isTempTarget(t.target) ? 'Carpeta temporal' : t.target.sub ?? t.target.folder.replace(/\/+$/, '').split('/').pop();
  const win = t.column === 'doing' ? windowState(t) : null;
  const path = `/api/tasks/${t.id}`;
  const link = originLink(t.origin, false);

  const status =
    t.column === 'inbox' ? (
      t.launching ? (
        <p class="tb-status">Lanzando…</p>
      ) : t.error ? (
        <p class="tb-status tb-error">{t.error}</p>
      ) : (
        <p class="tb-status dim">{t.waiting ? `Espera: ${t.waiting}` : `Puesto ${place} de la cola`}</p>
      )
    ) : t.column === 'doing' ? (
      <p class="tb-status">
        {win?.mascot && (
          <>
            <StateIcon agent={win.mascot.agent} state={win.mascot.state} icon={win.mascot.icon} palette={win.palette} />{' '}
          </>
        )}
        {win?.text}
      </p>
    ) : (
      <p class="tb-status dim">Hecha {t.doneAt ? ago(t.doneAt) : ''}</p>
    );

  return (
    <li class={`tb-task ${t.column}`}>
      <div class="tb-task-main" role={win?.open ? 'button' : undefined} tabIndex={win?.open ? 0 : undefined} onClick={win?.open} onKeyDown={(e) => e.key === 'Enter' && win?.open?.()}>
        <div class="tb-task-title">
          {originNumber(t.origin) !== null && <span class="trello-num">#{originNumber(t.origin)} </span>}
          {t.origin.title}
        </div>
        <div class="tb-task-where dim small">
          {[originPlace(t.origin), hostName, folder, t.worktree && `worktree ${t.worktree}`, agentById(t.agent)?.name].filter(Boolean).join(' · ')}
        </div>
        {status}
        {t.warnings.length > 0 && (
          <ul class="tb-warnings small">
            {t.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        )}
      </div>
      <div class="tb-actions">
        {link && (
          <a class="btn btn-small" href={link.href} target="_blank" rel="noreferrer">
            {link.label}
          </a>
        )}
        {t.column === 'inbox' && !t.launching && (
          <>
            <button class="btn btn-small" onClick={edit}>
              Editar
            </button>
            <button class="btn btn-small" onClick={() => void act(path, undefined, 'DELETE')}>
              Quitar
            </button>
            <button class="btn btn-small btn-primary" onClick={() => void act(`${path}/run`, {}).then((r) => r?.error && toast(`No se ha podido lanzar: ${r.error}`, 'error'))}>
              {t.error ? 'Reintentar' : 'Ejecutar ya'}
            </button>
          </>
        )}
        {t.column === 'doing' && (
          <button class="btn btn-small btn-primary" onClick={() => void act(`${path}/move`, { to: 'done' })}>
            Hecha
          </button>
        )}
        {t.column === 'done' && (
          <>
            <button class="btn btn-small" onClick={() => void act(path, undefined, 'DELETE')}>
              Quitar
            </button>
            <button class="btn btn-small" onClick={() => void act(`${path}/move`, { to: 'doing' })}>
              Volver a Doing
            </button>
          </>
        )}
      </div>
    </li>
  );
}
