import type { RefObject } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { isTempTarget, taskWindow, waitsForOwner, type TaskState } from '../../../shared/board';
import { stateAgent } from '../../../shared/mascots';
import type { BoardTask } from '../../../shared/types';
import { openWindow } from '../router';
import { hosts, spacePaletteOf } from '../state';
import { openDetail, otherState, queuePlaces, taskStates } from '../taskBoard';
import { ago, clock, duration } from '../time';
import { IconBranch, IconMachine } from './icons';
import { Mascot, type MascotPoseName } from './Mascot';
import { ActionButton, taskCalls } from './taskActions';
import { originNumber, originPlace } from './TaskForm';
import { OTHER_WAITS, talkOf, TaskAsk } from './TaskReply';
import { ChangeLines } from './Tree';

// A task on the board: what it is about, where it runs, how it is going and the one action its
// state calls for. What taskView and these pieces say of a task, its detail says too.

/** How each state is named, its colour (a variable of the theme) and its mascot's pose. */
const STATES: Record<TaskState, { label: (machine: string) => string; color: string; pose: MascotPoseName }> = {
  launching: { label: () => 'Lanzando', color: '--teal', pose: 'rest' },
  queued: { label: () => 'En cola', color: '--overlay1', pose: 'rest' },
  failed: { label: () => 'No se ha podido lanzar', color: '--red', pose: 'rest' },
  question: { label: () => 'Te pregunta', color: '--mauve', pose: 'question' },
  permission: { label: () => 'Pide permiso', color: '--peach', pose: 'attention' },
  // It tells neither that the agent works nor that it stopped, and its mascot only stands.
  answered: { label: () => 'Ya no pregunta nada', color: '--overlay1', pose: 'rest' },
  finished: { label: () => 'Turno terminado', color: '--green', pose: 'done' },
  seen: { label: () => 'Turno terminado', color: '--green', pose: 'idle' },
  working: { label: () => 'Trabajando', color: '--yellow', pose: 'busy' },
  lost: { label: () => 'No se encuentra la ventana', color: '--peach', pose: 'rest' },
  offline: { label: (machine) => `${machine} no está conectada`, color: '--overlay1', pose: 'rest' },
};

/** A task in Doing whose window shows no agent state (no kit, or a shell in it). */
const OPEN = { label: () => 'Abierta', color: '--overlay1', pose: 'rest' } as const;

function lasted(since: number) {
  const ms = clock.value - since;
  return ms < 60_000 ? 'ahora' : duration(ms);
}

/**
 * Everything the card and the detail show of a task, read from the hub's snapshot. `paneId`: another
 * agent of its window than the card's, to tell of that one (the detail may be on it, design D21).
 */
export function taskView(t: BoardTask, paneId?: string) {
  const host = hosts.value.find((h) => h.id === t.host);
  const machine = host?.name ?? t.host;
  const own = taskWindow(t, host);
  const aside = own?.window.panes.find((p) => p.id === paneId && p.id !== own.pane?.id);
  const found = own && aside ? { ...own, pane: aside } : own;
  const status = aside ? otherState(t, aside.id) : (taskStates.value.get(t.id) ?? null);
  const done = t.column === 'done';
  const since = done ? t.doneAt : (status?.since ?? (status?.state === 'queued' ? t.addedAt : undefined));
  const look = done ? { label: () => 'Hecha', color: '--green', pose: 'done' as const } : status ? STATES[status.state] : OPEN;
  // The card's pane stands for its window's state and agent; another one says only its own.
  const running = aside
    ? aside.state ? stateAgent(aside) : aside.agent
    : found && (found.pane?.state ?? found.window.state) ? (found.pane?.state ? stateAgent(found.pane) : found.window.agent) : null;
  // A session is wherever its agent is, and once that cannot be seen, where one was last.
  const session = t.origin.kind === 'session';
  const git = found?.pane ? found.pane.git : t.git;
  const space = found?.session.name ?? t.window?.space;
  const folderName = (path: string) => path.replace(/\/+$/, '').split('/').pop();
  return {
    host,
    machine,
    found,
    state: status?.state ?? null,
    label: look.label(machine),
    color: look.color,
    /** How long it has been in that state («12 min»), or how long ago it was done («hace 3 h»); empty when unknown. */
    elapsed: since === undefined ? '' : done ? ago(since) : lasted(since),
    needs: !!status && waitsForOwner(status.state),
    /** Its place in its machine's queue, and why it waits when the queue says so; null for a task that is not queued. */
    queue: status?.state === 'queued' ? [`Puesto ${queuePlaces.value.get(t.id)} de la cola de ${machine}`, t.waiting && `Espera: ${t.waiting}`].filter(Boolean).join(' · ') : null,
    agent: running ?? t.agent,
    palette: space ? spacePaletteOf(t.host, space) : 1,
    pose: look.pose,
    /** Only what is going on moves: a task in Doing whose window shows an agent. */
    still: t.column !== 'doing' || look.pose === 'rest',
    folder: isTempTarget(t.target) ? 'Carpeta temporal' : (t.target.sub ?? folderName((session && found?.pane?.path) || t.target.folder)),
    branch: t.worktree ?? git?.worktree ?? git?.branch,
    origin: session
      ? [originPlace(t.origin), space].filter(Boolean).join(' · ')
      : [originPlace(t.origin), originNumber(t.origin) === null ? null : `#${originNumber(t.origin)}`].filter(Boolean).join(' '),
    /** The window «Ver ventana» opens, while it is there. */
    openWindow: t.column === 'doing' && found && t.window ? () => openWindow(t.host, t.window!.window, found.pane?.id ?? null) : undefined,
  };
}

export type TaskView = ReturnType<typeof taskView>;

/** The task's mascot: moving in Doing, still in the Inbox and in Done, and wherever it is `unseen`. */
export function TaskMascot({ view, unseen = false }: { view: TaskView; unseen?: boolean }) {
  return <Mascot agent={view.agent} state={view.pose} palette={view.palette} still={view.still || unseen} />;
}

/**
 * Whether the element is scrolled wholly out of its column, or of the strip of the columns, read while
 * `watch`: a moving mascot costs the main thread every frame, on screen or off it. Not an
 * IntersectionObserver: while one observes, Chrome runs the main thread for every frame of any
 * animation, the starfield's too.
 */
function useScrolledOut(ref: RefObject<HTMLElement | null>, watch: boolean) {
  const [out, setOut] = useState(false);
  // After every render, since a card that changes place or grows moves those around it.
  useLayoutEffect(() => {
    if (!watch) return;
    const el = ref.current!;
    // The column scrolls up and down, and the strip sideways.
    const boxes = [el.closest('.tb-column-scroll')!, el.closest('.tb-columns')!];
    const look = () => {
      const a = el.getBoundingClientRect();
      setOut(
        boxes.some((box) => {
          const b = box.getBoundingClientRect();
          return a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right;
        }),
      );
    };
    look();
    // The columns change size with the window, and a list when another of its cards grows by itself.
    const sizes = new ResizeObserver(look);
    for (const box of boxes) {
      box.addEventListener('scroll', look, { passive: true });
      sizes.observe(box);
    }
    sizes.observe(el.closest('.tb-list')!);
    return () => {
      for (const box of boxes) box.removeEventListener('scroll', look);
      sizes.disconnect();
    };
  });
  return out;
}

/** Gives a focus back: a keyboard's is brought into view in its column, and after a tap the board stays as it was. */
export function focusAgain(el: HTMLElement) {
  el.focus({ preventScroll: true });
  if (el.matches(':focus-visible')) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/** The machine, the folder and, when the hub knows it, the branch. */
export function TaskPlaces({ view }: { view: TaskView }) {
  return (
    <p class="tb-places">
      <span>
        <IconMachine />
        {view.machine}, {view.folder}
      </span>
      {view.branch && (
        <span>
          <IconBranch />
          {view.branch}
        </span>
      )}
    </p>
  );
}

/** One card. Tapping it opens its task's detail; `open` while the detail shows it, `covered` while it is out of sight however its column is scrolled. */
export function TaskCard({ t, open, covered }: { t: BoardTask; open: boolean; covered: boolean }) {
  const own = taskView(t);
  const talk = talkOf(t, own, 'card');
  // An answer half written holds the whole card on its agent, not only its box.
  const view = talk.view;
  const root = useRef<HTMLLIElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const scrolledOut = useScrolledOut(top, !view.still && !covered);

  // What is answered, or an action, takes its own control away, and a card that changes place is
  // moved: the focus it had stays on it.
  const focused = root.current?.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
  useLayoutEffect(() => {
    if (!focused || document.activeElement !== document.body) return;
    const back = focused.isConnected ? focused : root.current?.querySelector<HTMLElement>('.tb-card-hit');
    if (back) focusAgain(back);
  });

  return (
    <li ref={root} class={`tb-card ${t.column} ${own.needs ? 'needs' : ''}`} style={`--c:var(${view.color})`} data-task={t.id}>
      <button type="button" class="tb-card-hit" aria-label={`${t.origin.title}. ${view.label}`} aria-current={open || undefined} onClick={() => openDetail(t.id)} />
      <div class="tb-card-top" ref={top}>
        <TaskMascot view={view} unseen={scrolledOut || covered} />
        <div class="tb-card-body">
          <h3 class="tb-card-title">{t.origin.title}</h3>
          <p class="tb-card-line">
            <span class="tb-card-state">{view.label}</span>
            {view.elapsed && <span>{view.elapsed}</span>}
          </p>
          {view.state === 'failed' && <p class="tb-card-meta">{t.error}</p>}
          {view.queue && <p class="tb-card-meta">{view.queue}</p>}
          <p class="tb-card-meta">{view.origin}</p>
          <TaskPlaces view={view} />
          {t.column === 'doing' && <ChangeLines pane={view.found?.pane} always />}
          {t.warnings.length > 0 && (
            <ul class="tb-warnings">
              {t.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {talk.other && <p class={`tb-other ${talk.other}`}>{OTHER_WAITS[talk.other]}</p>}
      <TaskAsk t={t} talk={talk} />
      <OwnAction t={t} view={own} />
    </li>
  );
}

/** The action a task's state calls for, on the card itself; the rest are in its detail. */
function OwnAction({ t, view }: { t: BoardTask; view: TaskView }) {
  const action = view.state === 'queued' ? 'run' : view.state === 'failed' ? 'retry' : view.state === 'finished' || view.state === 'seen' ? 'done' : null;
  if (!action) return null;
  return (
    <div class="tb-card-acts">
      <ActionButton action={action} class={action === 'run' ? '' : 'btn-primary'} onClick={() => (action === 'done' ? taskCalls.done(t) : taskCalls.run(t))} />
    </div>
  );
}
