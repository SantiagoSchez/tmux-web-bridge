import type { RefObject } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { BOARD_COLUMNS, columnName, DEFAULT_TASK_SETTINGS } from '../../../shared/board';
import type { BoardColumn } from '../../../shared/types';
import { heldCount, useBoardJumps } from '../boardJump';
import { isDesktop, reducedMotion } from '../prefs';
import { leaveTasks } from '../router';
import { hubSettings, taskDetail, taskLayer, tasks, taskTalk } from '../state';
import { boardFilter, boardView, openDetail, shownTasks, sought, taskStates } from '../taskBoard';
import { useTaskQuestions } from '../taskReplies';
import { BoardFilterBar, filterName } from './BoardFilter';
import { ClearDone } from './ClearDone';
import { IconActivity, IconBack, IconClose, IconPause } from './icons';
import { NewTask } from './NewTask';
import { Starfield } from './Starfield';
import { AgentTalk } from './AgentTalk';
import { ActionButton, TASK_ACTIONS } from './taskActions';
import { TaskCard } from './TaskCard';
import { TaskDetail } from './TaskDetail';
import { TaskExplorer } from './TaskExplorer';
import { TaskForm } from './TaskForm';
import { TaskLimits } from './TaskLimits';

// The «Agentes» mode: the board of tasks, in columns by what each agent does. The hub keeps the tasks and
// runs the queue (server/src/board.ts); every panel shows them as the hub sends them, in the
// order shared/board.ts gives them.

const EMPTY: Record<BoardColumn, string> = {
  queued: 'Nada en la cola. «Añadir» trae trabajo o te deja escribirlo.',
  working: 'Nadie trabajando ahora mismo.',
  needsOwner: 'Nadie te espera.',
  resting: 'Ningún agente parado.',
  done: 'Ninguna tarjeta. Lo que termina se queda aquí 7 días.',
};

/** What a column with no card says instead when agents in its state are in the teams of other cards. */
const IN_TEAMS: Partial<Record<BoardColumn, (n: number) => string>> = {
  queued: (n) => (n === 1 ? '1 agente en cola, en su equipo.' : `${n} agentes en cola, en sus equipos.`),
  resting: (n) => (n === 1 ? '1 agente en reposo, en su equipo.' : `${n} agentes en reposo, en sus equipos.`),
  done: (n) => (n === 1 ? '1 agente hecho, en su equipo.' : `${n} agentes hechos, en sus equipos.`),
};

/** The board, over the whole screen: its columns side by side on a computer, one at a time with tabs on a phone. */
export function Tasks() {
  const desktop = isDesktop.value;
  const { strip, tab, show, onScroll } = useColumnStrip(desktop);
  const layer = taskLayer.value;
  const root = useRef<HTMLDivElement>(null);
  useBoardJumps(root);
  useShowSought(root, desktop, tab, show);
  useTaskQuestions();
  // What is open over the board goes with it, and its filter: a board that opens half empty would hide work.
  useEffect(
    () => () => {
      taskLayer.value = null;
      taskDetail.value = null;
      taskTalk.value = null;
      boardFilter.value = null;
    },
    [],
  );
  const settings = hubSettings.value?.tasks ?? DEFAULT_TASK_SETTINGS;
  const view = boardView.value;
  const open = tasks.value.find((t) => t.id === taskDetail.value);
  const talk = taskTalk.value;
  /** On a phone the detail and the conversation cover the whole board, which is then out of reach. */
  const covered = !desktop && (!!open || !!talk);

  return (
    <div ref={root} class="tb">
      <Starfield />
      <Header paused={settings.paused} inert={covered} />
      {/* A phone's header has no room left: the filter takes a row under it. */}
      {!desktop && (
        <div class="tb-filter-row" inert={covered}>
          <BoardFilterBar />
        </div>
      )}
      {/* There before it has anything to say, so that a screen reader is told when the board is filtered. */}
      <p class="visually-hidden" role="status">
        {boardFilter.value ? `Tablero filtrado: ${filterName()}` : ''}
      </p>
      {!desktop && (
        <div class="tb-tabs" role="tablist" aria-label="Columnas" inert={covered}>
          {BOARD_COLUMNS.map((c) => (
            <button
              key={c}
              id={`tb-tab-${c}`}
              type="button"
              role="tab"
              aria-selected={tab === c}
              aria-controls={`tb-panel-${c}`}
              class={`tb-tab ${c === 'needsOwner' && view.waiting.length ? 'hot' : ''}`}
              onClick={() => show(c)}
            >
              <span class="tb-tab-name">{columnName(c)}</span>
              <span class="tb-count">{view[c].length + heldCount(c)}</span>
            </button>
          ))}
        </div>
      )}
      <div class="tb-body">
        <div ref={strip} class="tb-columns" inert={covered} onScroll={onScroll}>
          {BOARD_COLUMNS.map((c) => {
            /** On a phone, out of the strip's view. */
            const away = !desktop && c !== tab;
            // A card held in another column may be the one that waits: «Te esperan» is then empty, and does not say that nobody does.
            const empty = !view[c].length && !(c === 'needsOwner' && view.waiting.length);
            // «Limpiar» hands the focus to what scrolls in «Hechas» when it goes (ClearDone.tsx): with the
            // section focused instead, Page Down would not scroll the cards.
            return (
              <section
                key={c}
                id={`tb-panel-${c}`}
                class="tb-column"
                role={desktop ? undefined : 'tabpanel'}
                aria-labelledby={desktop ? undefined : `tb-tab-${c}`}
                inert={away}
              >
                {desktop && (
                  <div class="tb-column-top">
                    <h2 class="tb-column-head">
                      {columnName(c)} <span class="tb-count">{view[c].length + heldCount(c)}</span>
                    </h2>
                    {c === 'done' && <ClearDone />}
                  </div>
                )}
                {!desktop && c === 'done' && <ClearDone />}
                <div
                  class="tb-column-scroll scroll"
                  role={c === 'done' ? 'group' : undefined}
                  aria-label={c === 'done' ? columnName(c) : undefined}
                  tabIndex={c === 'done' ? -1 : undefined}
                >
                  <ul class="tb-list" aria-label={columnName(c)}>
                    {view[c].map((t) => (
                      <TaskCard key={t.id} t={t} open={t.id === open?.id} covered={covered || away} />
                    ))}
                  </ul>
                  {empty && <p class="tb-empty">{(view.inTeams[c] && IN_TEAMS[c]?.(view.inTeams[c])) || EMPTY[c]}</p>}
                </div>
              </section>
            );
          })}
        </div>
        {open && <TaskDetail t={open} under={!!talk} />}
        {talk && <AgentTalk key={talk.task} talk={talk} />}
      </div>
      {layer?.kind === 'new' && <NewTask close={() => (taskLayer.value = null)} />}
      {layer?.kind === 'explorer' && <TaskExplorer />}
      {layer?.kind === 'edit' && layer.task.origin.kind !== 'session' && <TaskForm origin={layer.task.origin} task={layer.task} close={() => (taskLayer.value = null)} />}
      {layer?.kind === 'limits' && <TaskLimits settings={settings} close={() => (taskLayer.value = null)} />}
    </div>
  );
}

/** How long what the board took the owner to stays marked. */
const MARKED_MS = 1600;

/**
 * Takes the owner to what a gap or «Del equipo de» asked for (showOnBoard): on a phone to the tab
 * of its column first, then down the column to it, with the focus and a mark for a moment.
 */
function useShowSought(root: RefObject<HTMLDivElement | null>, desktop: boolean, tab: BoardColumn, show: (c: BoardColumn) => void) {
  const asked = sought.value;
  useLayoutEffect(() => {
    if (!asked) return;
    const id = CSS.escape(asked.id);
    const found = root.current!.querySelector<HTMLElement>(asked.what === 'card' ? `.tb-columns .tb-card[data-task="${id}"]` : `.tb-columns [data-gap="${id}"]`);
    const column = found?.closest<HTMLElement>('.tb-column');
    const name = column?.id.slice('tb-panel-'.length) as BoardColumn | undefined;
    // A column out of a phone's view takes no focus: its tab comes first, and this runs again.
    if (name && !desktop && name !== tab) return show(name);
    sought.value = null;
    if (found && column) reveal(found, column);
  }, [asked, tab]);
}

function reveal(found: HTMLElement, column: HTMLElement) {
  const behavior = reducedMotion() ? 'auto' : 'smooth';
  (found.querySelector<HTMLElement>(':scope > .tb-card-hit') ?? found).focus({ preventScroll: true });
  const scroller = found.closest<HTMLElement>('.tb-column-scroll')!;
  const box = found.getBoundingClientRect();
  const view = scroller.getBoundingClientRect();
  // In the middle of its column; one taller than it, from its top.
  scroller.scrollBy({ top: box.top - view.top - Math.max(8, (view.height - box.height) / 2), behavior });
  // A computer's columns may not all fit: the strip goes sideways too, as little as it takes.
  const strip = column.parentElement!;
  const at = column.getBoundingClientRect();
  const seen = strip.getBoundingClientRect();
  const left = Math.min(0, at.left - seen.left) || Math.max(0, at.right - seen.right);
  if (left && isDesktop.peek()) strip.scrollBy({ left, behavior });
  mark(found);
}

const marks = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

/** Marked by an attribute, which no render writes over; taken off first, so that its pulse starts again. */
function mark(el: HTMLElement) {
  clearTimeout(marks.get(el));
  delete el.dataset.found;
  void el.offsetWidth;
  el.dataset.found = '';
  marks.set(el, setTimeout(() => delete el.dataset.found, MARKED_MS));
}

/**
 * The columns as a phone has them: side by side in a strip the browser scrolls sideways, one at a
 * time (design D25). The tab follows the strip, and a tap on a tab takes it to its column. A
 * computer shows them all, and the strip scrolls only when they do not fit.
 */
function useColumnStrip(desktop: boolean) {
  const [tab, setTab] = useState<BoardColumn>('queued');
  const strip = useRef<HTMLDivElement>(null);
  /** Its width when it was last placed: the scroll of a strip that has just changed size says nothing of the owner. */
  const width = useRef(0);
  /** The column a tap on a tab is taking it to: those it passes on the way take no tab. */
  const heading = useRef<number | null>(null);
  const shown = useRef(0);
  shown.current = BOARD_COLUMNS.indexOf(tab);

  // Placed at the tab's column when the layout changes, and again when a rotation or a resize
  // changes the width of a phone's.
  useLayoutEffect(() => {
    const el = strip.current!;
    if (desktop) {
      const column = el.children[shown.current];
      el.scrollLeft += column.getBoundingClientRect().left - el.getBoundingClientRect().left - parseFloat(getComputedStyle(el).paddingLeft);
      return;
    }
    const place = () => {
      width.current = el.clientWidth;
      heading.current = null;
      el.scrollLeft = shown.current * el.clientWidth;
    };
    place();
    const sizes = new ResizeObserver(() => el.clientWidth !== width.current && place());
    sizes.observe(el);
    // A finger or a wheel takes the strip over from a tab's way there. Passive: neither waits for this.
    const take = () => (heading.current = null);
    el.addEventListener('pointerdown', take, { passive: true });
    el.addEventListener('wheel', take, { passive: true });
    return () => {
      sizes.disconnect();
      el.removeEventListener('pointerdown', take);
      el.removeEventListener('wheel', take);
    };
  }, [desktop]);

  /** The tab is that of the column that takes half the strip or more. */
  const onScroll = () => {
    const el = strip.current!;
    if (desktop || el.clientWidth !== width.current) return;
    const along = el.scrollLeft / el.clientWidth;
    if (heading.current === null) setTab(BOARD_COLUMNS[Math.max(0, Math.min(BOARD_COLUMNS.length - 1, Math.round(along)))]);
    else if (Math.abs(along - heading.current) * el.clientWidth < 2) heading.current = null;
  };

  const show = (c: BoardColumn) => {
    const el = strip.current!;
    const to = BOARD_COLUMNS.indexOf(c);
    const left = to * el.clientWidth;
    heading.current = Math.abs(el.scrollLeft - left) < 2 ? null : to;
    setTab(c);
    el.scrollTo({ left, behavior: reducedMotion() ? 'auto' : 'smooth' });
  };

  return { strip, tab, show, onScroll };
}

/** The board's header: how many work, the paused queue, who waits, the queue's limits and «Añadir». */
function Header({ paused, inert }: { paused: boolean; inert: boolean }) {
  const desktop = isDesktop.value;
  const { waiting } = boardView.value;
  const working = shownTasks.value.filter((t) => taskStates.value.get(t.id)?.state === 'working').length;
  const text = `${working} trabajando${paused ? ', cola en pausa' : ''}`;
  const waits = waiting.length === 1 ? 'Te espera' : TASK_ACTIONS.waiting.label;
  return (
    <header class="wv-head" inert={inert}>
      {!desktop && (
        <button class="icon-btn" aria-label="Volver a la lista" onClick={leaveTasks}>
          <IconBack />
        </button>
      )}
      <div class="wv-title">
        <div class="wv-name">Agentes</div>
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
      {desktop && <BoardFilterBar />}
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
        <button type="button" class="icon-btn" aria-label="Cerrar el tablero" title="Volver a la lista" onClick={leaveTasks}>
          <IconClose />
        </button>
      )}
    </header>
  );
}
