import { useEffect, useState } from 'preact/hooks';
import { columnName, DEFAULT_TASK_SETTINGS } from '../../../shared/board';
import type { TaskColumn } from '../../../shared/types';
import { isDesktop } from '../prefs';
import { closeTasks } from '../router';
import { hubSettings, taskDetail, taskLayer, tasks } from '../state';
import { boardView, openDetail, taskStates } from '../taskBoard';
import { useTaskQuestions } from '../taskReplies';
import { IconActivity, IconBack, IconClose, IconPause } from './icons';
import { NewTask } from './NewTask';
import { Starfield } from './Starfield';
import { ActionButton, TASK_ACTIONS } from './taskActions';
import { TaskCard } from './TaskCard';
import { TaskDetail } from './TaskDetail';
import { TaskExplorer } from './TaskExplorer';
import { TaskForm } from './TaskForm';
import { TaskLimits } from './TaskLimits';

// The «Tareas» mode: the board of tasks, with Inbox, Doing and Done. The hub keeps the tasks and
// runs the queue (server/src/board.ts); every panel shows them as the hub sends them, in the
// order shared/board.ts gives them.

const COLUMNS: TaskColumn[] = ['inbox', 'doing', 'done'];

const EMPTY: Record<TaskColumn, string> = {
  inbox: 'Nada en la cola. «Añadir» trae trabajo o te deja escribirlo.',
  doing: 'Nadie trabajando ahora mismo.',
  done: 'Nada terminado en los últimos 7 días.',
};

/** The board, over the whole screen: three columns on a computer, one at a time with tabs on a phone. */
export function Tasks() {
  const desktop = isDesktop.value;
  const [tab, setTab] = useState<TaskColumn>('inbox');
  const layer = taskLayer.value;
  useTaskQuestions();
  // What is open over the board goes with it.
  useEffect(
    () => () => {
      taskLayer.value = null;
      taskDetail.value = null;
    },
    [],
  );
  const settings = hubSettings.value?.tasks ?? DEFAULT_TASK_SETTINGS;
  const view = boardView.value;
  const open = tasks.value.find((t) => t.id === taskDetail.value);
  /** On a phone the detail covers the whole board, which is then out of reach. */
  const covered = !desktop && !!open;

  return (
    <div class="tb">
      <Starfield />
      <Header paused={settings.paused} inert={covered} />
      {!desktop && (
        <div class="tb-tabs" role="tablist" aria-label="Columnas" inert={covered}>
          {COLUMNS.map((c) => {
            const waits = view.waiting.filter((t) => t.column === c).length;
            return (
              <button key={c} type="button" role="tab" aria-selected={tab === c} class="tb-tab" onClick={() => setTab(c)}>
                <span>
                  {columnName(c)} <span class="tb-count">{view[c].length}</span>
                </span>
                {waits > 0 && <span class="tb-tab-waits">{waits === 1 ? '1 te espera' : `${waits} te esperan`}</span>}
              </button>
            );
          })}
        </div>
      )}
      <div class="tb-body">
        <div class="tb-columns scroll" inert={covered}>
          {(desktop ? COLUMNS : [tab]).map((c) => (
            <section key={c} class="tb-column">
              {desktop && (
                <h2 class="tb-column-head">
                  {columnName(c)} <span class="tb-count">{view[c].length}</span>
                </h2>
              )}
              <ul class="tb-list" aria-label={columnName(c)}>
                {view[c].map((t) => (
                  <TaskCard key={t.id} t={t} open={t.id === open?.id} covered={covered} />
                ))}
              </ul>
              {!view[c].length && <p class="tb-empty">{EMPTY[c]}</p>}
            </section>
          ))}
        </div>
        {open && <TaskDetail t={open} />}
      </div>
      {layer?.kind === 'new' && <NewTask close={() => (taskLayer.value = null)} />}
      {layer?.kind === 'explorer' && <TaskExplorer />}
      {layer?.kind === 'edit' && layer.task.origin.kind !== 'session' && <TaskForm origin={layer.task.origin} task={layer.task} close={() => (taskLayer.value = null)} />}
      {layer?.kind === 'limits' && <TaskLimits settings={settings} close={() => (taskLayer.value = null)} />}
    </div>
  );
}

/** The board's header: how many work, the paused queue, who waits, the queue's limits and «Añadir». */
function Header({ paused, inert }: { paused: boolean; inert: boolean }) {
  const desktop = isDesktop.value;
  const { doing, waiting } = boardView.value;
  const working = doing.filter((t) => taskStates.value.get(t.id)?.state === 'working').length;
  const text = `${working} trabajando${paused ? ', cola en pausa' : ''}`;
  const waits = waiting.length === 1 ? 'Te espera' : TASK_ACTIONS.waiting.label;
  return (
    <header class="wv-head" inert={inert}>
      {!desktop && (
        <button class="icon-btn" aria-label="Volver a la lista" onClick={closeTasks}>
          <IconBack />
        </button>
      )}
      <div class="wv-title">
        <div class="wv-name">Tareas</div>
        <div class="wv-sub">
          {desktop ? (
            <span>{text}</span>
          ) : (
            <span class="tb-sub" role="img" aria-label={text}>
              <IconActivity />
              {working}
              {paused && (
                <>
                  <IconPause />
                  en pausa
                </>
              )}
            </span>
          )}
        </div>
      </div>
      {waiting.length > 0 && (
        <button type="button" class="tb-need" aria-label={`${waits} ${waiting.length}: ver la más urgente`} onClick={() => openDetail(waiting[0].id)}>
          <TASK_ACTIONS.waiting.Icon />
          {desktop && <span>{waits}</span>}
          <span>{waiting.length}</span>
        </button>
      )}
      <button type="button" class="icon-btn" aria-label={TASK_ACTIONS.limits.label} title={TASK_ACTIONS.limits.label} onClick={() => (taskLayer.value = { kind: 'limits' })}>
        <TASK_ACTIONS.limits.Icon />
      </button>
      {/* Its name stays where the stylesheet hides its text, on a phone. */}
      <ActionButton action="add" class="btn-primary tb-add" aria-label="Añadir" onClick={() => (taskLayer.value = { kind: 'new' })} />
      {desktop && (
        <button type="button" class="icon-btn" aria-label="Cerrar el tablero" title="Volver a la lista" onClick={closeTasks}>
          <IconClose />
        </button>
      )}
    </header>
  );
}
