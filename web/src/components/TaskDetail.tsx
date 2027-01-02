import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { agentById } from '../../../shared/agents';
import { detailView, openWithAgent } from '../../../shared/board';
import type { BoardTask } from '../../../shared/types';
import { dictating } from '../dictation';
import { isDesktop } from '../prefs';
import { openWindow } from '../router';
import { dialog, paletteOpen, sheet, taskDetail, taskLayer, taskTalk } from '../state';
import { boardDrawn, boardView, detailStep } from '../taskBoard';
import { hub } from '../ws';
import { AskedMessages, LastMessage } from './CardMessages';
import { DetailFamily, OpenedBy } from './Family';
import { IconBranch, IconClose, IconFolder, IconMachine } from './icons';
import { PaneShot, usePreviews } from './PaneShot';
import { dropdownOpen } from './Select';
import { ActionButton, TASK_ACTIONS } from './taskActions';
import { taskCalls } from './taskCalls';
import { focusAgain, TaskMascot, taskView, type TaskView } from './TaskCard';
import { TaskLinks } from './TaskLinks';
import { TaskMenuButton } from './TaskMenu';
import { OTHER_WAITS, talkOf, TaskAsk, TaskWrite } from './TaskReply';
import { ChangeLines } from './Tree';

// The detail of a task: a panel at the right of the «Agentes» board on a computer, over the whole
// board on a phone. Its bar goes through those that wait for the owner; under it, how the task is
// going, what its agent asks, the actions of its column, its screen and what was asked for, and at
// the foot the box to write to it.

/** What the card says of where it runs, whole, and the folder when it is not named as that. */
function TaskPlaces({ view }: { view: TaskView }) {
  return (
    <p class="tb-places">
      <span>
        <IconMachine />
        {view.machine}&nbsp;· {view.where}
      </span>
      {view.asked && <span>Espacio «{view.asked}»</span>}
      {view.folder !== view.where && (
        <span>
          <IconFolder />
          {view.folder}
        </span>
      )}
      {view.branch && (
        <span>
          <IconBranch />
          {view.branch}
        </span>
      )}
    </p>
  );
}

/**
 * What on the board stands for a task: its card's button or its row in a team; while its row is
 * folded away or behind «Ver hechos», the card that holds it.
 */
export function cardOrRow(id: string): HTMLElement | null {
  const hit = (of: string) => `.tb-columns .tb-card[data-task="${CSS.escape(of)}"] > .tb-card-hit`;
  const own = document.querySelector<HTMLElement>(`${hit(id)}, .tb-columns .tb-team-row[data-task="${CSS.escape(id)}"]`);
  const place = boardDrawn.value.places.get(id);
  return own ?? (place?.in === 'team' ? document.querySelector<HTMLElement>(hit(place.card)) : null);
}

/** The open task's detail. It stays mounted while another task is shown in it. `under` the conversation, it is out of reach. */
export function TaskDetail({ t, under }: { t: BoardTask; under?: boolean }) {
  const card = taskView(t);
  const root = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const shown = useRef(t.id);
  shown.current = t.id;
  /** The task an arrow opened: its title and state are announced. */
  const [stepped, setStepped] = useState<string | null>(null);
  /** The pane whose finished turn it shows, of one task (talkPane): it stays there once the turn counts as seen. */
  const turn = useRef<{ task: string; pane?: string }>({ task: t.id });
  // Its state, the question, the boxes and the terminal are of one agent of the window (design D21).
  // What is of the task, as its actions, stays as the card has it.
  const talk = talkOf(t, card, 'detail', turn.current.task === t.id ? turn.current.pane : undefined);
  // Written as it renders, not in an effect: the render that finds the turn seen must have it already.
  turn.current = { task: t.id, pane: talk.finished };
  const view = talk.view;
  const agent = agentById(view.agent)?.name;
  const pane = view.found && (view.found.pane ?? view.found.window.panes.find((p) => p.active));
  const other = talk.other;

  // Looking at a finished turn here counts as seeing it, as in its window (design D24): the hub is
  // told which pane this is, and again when its turn finishes, since it looks only when told.
  const at = detailView(t, view.host, talk.pane?.id);
  const unseen = !!view.found?.window.panes.some((p) => p.id === at?.pane && p.state === 'done');
  useEffect(() => hub.setView(at), [at?.host, at?.session, at?.window, at?.pane, unseen]);
  useEffect(() => () => hub.setView(null), []);

  // An action takes its own button away: the focus it had stays in the detail, on no other action.
  const held = !!root.current?.contains(document.activeElement);
  useLayoutEffect(() => {
    if (held && document.activeElement === document.body) root.current?.focus({ preventScroll: true });
  });

  // Opening it, or another card's, takes the focus here; an arrow keeps it. A layout effect, as
  // its Escape below: later, it would take the focus from a field already written in.
  useLayoutEffect(() => {
    if (!document.activeElement?.closest('.tb-walk')) close.current?.focus({ preventScroll: true });
  }, [t.id]);

  // Closing it gives the focus back to the card of the task it showed.
  useLayoutEffect(
    () => () => {
      if (document.activeElement !== document.body && !root.current?.contains(document.activeElement)) return;
      requestAnimationFrame(() => {
        const element = cardOrRow(shown.current);
        if (element) focusAgain(element);
      });
    },
    [],
  );

  useLayoutEffect(() => {
    // Caught on its way down: what is over the board closes on the way up, and is still there to see.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || dropdownOpen() || dialog.value || sheet.value || paletteOpen.value || taskLayer.value || taskTalk.value || dictating.value) return;
      // The box of a free answer closes itself.
      if (document.querySelector('.sheet-backdrop, .limit-tip') || (e.target instanceof Element && e.target.closest('.tb-own.closable'))) return;
      taskDetail.value = null;
    };
    addEventListener('keydown', onKey, true);
    return () => removeEventListener('keydown', onKey, true);
  }, []);

  return (
    <div ref={root} class={`tb-detail ${card.mail ? 'mail' : ''}`} role="dialog" tabIndex={-1} inert={under} aria-label={t.origin.title} style={`--c:var(${view.color})`}>
      <div class="tb-detail-bar">
        <Walk id={t.id} onStep={setStepped} />
        <TaskMenuButton key={t.id} t={t} view={card} />
        <button ref={close} type="button" class="icon-btn tb-detail-close" aria-label="Cerrar el detalle" title="Cerrar" onClick={() => (taskDetail.value = null)}>
          <IconClose />
        </button>
      </div>
      <p class="visually-hidden" role="status">
        {stepped === t.id ? `${t.origin.title}. ${view.label}` : ''}
      </p>
      {/* Its own for each task: it starts at the top, with what was asked for as the task's column has it. */}
      <div key={t.id} class="tb-detail-scroll scroll">
        <header class="tb-detail-head">
          <TaskMascot view={view} />
          <div class="tb-card-body">
            <h2 class="tb-detail-title">{t.origin.title}</h2>
            <p class="tb-card-line">
              <span class="tb-card-state">{view.label}</span>
              {view.elapsed && <span>{view.elapsed}</span>}
            </p>
            {/* Its orchestrator, on the line below, says where one an agent launched comes from. */}
            <p class="tb-card-meta">{[agent, t.origin.kind === 'agent' && t.parent ? null : view.origin].filter(Boolean).join(' · ')}</p>
            {/* Over the board on a phone, the detail would hide what it just filtered. */}
            <OpenedBy t={t} onShow={() => !isDesktop.value && (taskDetail.value = null)} />
            <TaskPlaces view={view} />
            <TaskLinks t={t} />
          </div>
        </header>
        <div class="tb-detail-body scroll">
          {/* There before it has anything to say, so that a screen reader is told when it does. */}
          <p class={other ? `tb-other ${other}` : 'visually-hidden'} role="status">
            {other && OTHER_WAITS[other]}
          </p>
          <TaskAsk t={t} talk={talk} />
          <AskedMessages t={t} />
          <LastMessage t={t} />
          <Actions t={t} view={card} />
          {card.state === 'failed' && <p class="tb-card-meta">{t.error}</p>}
          {card.queue && <p class="tb-card-meta">{card.queue}</p>}
          {t.warnings.length > 0 && (
            <ul class="tb-warnings">
              {t.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
          {t.column === 'doing' && <ChangeLines pane={view.found?.pane} always />}
          <DetailFamily t={t} />
          {view.openWindow && (
            <section>
              <h3>Su terminal</h3>
              {/* With no pane to show, the window is still there to open. */}
              {pane ? <TaskScreen key={pane.id} pane={`${t.host}:${pane.id}`} label={view.see} onOpen={view.openWindow} /> : <ActionButton action="window" label={view.see} onClick={view.openWindow} />}
            </section>
          )}
          {t.prompt && (
            // In Doing its screen is what matters: what was asked for waits folded.
            <details open={t.column !== 'doing'}>
              <summary>Lo que se le pidió</summary>
              <p class="tb-prompt">{t.prompt}</p>
            </details>
          )}
        </div>
      </div>
      {/* Decided here, so that a focus the box takes away with it stays in the detail. */}
      {t.column === 'doing' && !talk.asking && <TaskWrite key={`write-${t.id}`} t={t} talk={talk} agent={agent} />}
    </div>
  );
}

/**
 * The arrows through the tasks that wait, and the open one's place among them or, when it does not
 * wait, how many do. They go first in the bar, so what is written after them never moves them.
 */
function Walk({ id, onStep }: { id: string; onStep: (id: string) => void }) {
  const { waiting } = boardView.value;
  const count = waiting.length;
  if (!count) return null;
  const at = waiting.findIndex((t) => t.id === id);
  return (
    <div class="tb-walk" role="group" aria-label="Tareas que te esperan">
      {([-1, 1] as const).map((step) => {
        const to = detailStep(id, step);
        const { label, Icon } = TASK_ACTIONS[step < 0 ? 'previous' : 'next'];
        return (
          // Disabled for a screen reader and the eye, but not with `disabled`, which would drop the focus.
          <button
            key={step}
            type="button"
            class="icon-btn"
            aria-label={`${label} que te espera`}
            title={label}
            aria-disabled={!to}
            onClick={(e) => {
              if (!to) return;
              e.currentTarget.focus();
              onStep(to);
              taskDetail.value = to;
            }}
          >
            <Icon />
          </button>
        );
      })}
      <span class="tb-pos">
        {at < 0 ? (
          count === 1 ? 'Te espera 1' : `Te esperan ${count}`
        ) : (
          <>
            <span aria-hidden="true">
              {at + 1}/{count}
            </span>
            <span class="visually-hidden">{`${at + 1} de ${count} que te esperan`}</span>
          </>
        )}
      </span>
    </div>
  );
}

/** The actions of the task's column that the detail shows; marking it as done is only in its «⋯» menu. */
function Actions({ t, view }: { t: BoardTask; view: TaskView }) {
  const remove = <ActionButton action="remove" onClick={() => taskCalls.remove(t)} />;
  // A session goes back only to a window that is there, and a window with an agent keeps its task.
  const goesBack = t.origin.kind !== 'session' || !!view.found;
  const open = t.column === 'done' && openWithAgent(t, view.host);
  return (
    <div class="tb-detail-acts">
      {t.column === 'inbox' && !t.launching && (
        <>
          <ActionButton action={view.state === 'failed' ? 'retry' : 'run'} class="btn-primary" onClick={() => taskCalls.run(t)} />
          <ActionButton action="edit" onClick={() => (taskLayer.value = { kind: 'edit', task: t })} />
          {remove}
        </>
      )}
      {t.column === 'done' && (
        <>
          {goesBack && <ActionButton action="back" class="btn-primary" onClick={() => taskCalls.back(t)} />}
          {!open && remove}
        </>
      )}
      {open && (
        <>
          <ActionButton action="window" label={view.see} onClick={() => openWindow(t.host, t.window!.window, view.found?.pane?.id ?? null)} />
          <p class="tb-card-meta">Su agente sigue abierto: ciérralo antes de quitar la tarea.</p>
        </>
      )}
    </div>
  );
}

/** The screen of the task's pane, read while the detail shows it and only to look at: nothing is sent to it. `onOpen` opens its window; `label` says so. */
function TaskScreen({ pane, label, onOpen }: { pane: string; label: string; onOpen: () => void }) {
  const { Icon } = TASK_ACTIONS.window;
  const preview = usePreviews(pane)[pane];
  const box = useRef<HTMLDivElement>(null);
  const text = preview?.text.replace(/\n+$/, '');
  /** Its last lines tell what goes on: it follows them unless the owner scrolled up. */
  const follows = useRef(true);
  useLayoutEffect(() => {
    if (box.current && follows.current) box.current.scrollTop = box.current.scrollHeight;
  }, [text]);
  return (
    <div class="tb-screen">
      <button type="button" class="icon-btn tb-screen-open" aria-label={label} title={label} onClick={onOpen}>
        <Icon />
      </button>
      <div
        ref={box}
        class="tb-screen-box"
        role="region"
        aria-label="Pantalla de su terminal"
        tabIndex={0}
        style={preview && { '--cols': preview.width, '--rows': preview.height }}
        onScroll={(e) => {
          const el = e.currentTarget;
          follows.current = el.scrollHeight - el.scrollTop - el.clientHeight < 8;
        }}
      >
        {preview ? <PaneShot preview={{ ...preview, text: text! }} /> : <span class="dim small">Leyendo la pantalla…</span>}
      </div>
    </div>
  );
}
