import { useLayoutEffect, useRef } from 'preact/hooks';
import { trailInk } from '../../../shared/board-jump';
import { isTempTarget, taskWindow, waitsForOwner } from '../../../shared/board';
import { stateAgent } from '../../../shared/mascots';
import { linkRow } from '../../../shared/task-links';
import { windowNoun } from '../../../shared/vocabulary';
import type { BoardTask } from '../../../shared/types';
import { focusFollows } from '../boardJump';
import { mailed } from '../boardMail';
import { pressCard } from '../boardSettle';
import { prefs } from '../prefs';
import { openWindow } from '../router';
import { useScrolledOut } from '../scrolledOut';
import { hosts, spacePaletteOf, tasks } from '../state';
import { openDetail, otherState, queuePlaces, taskStates } from '../taskBoard';
import { OPEN, otherLines, STATES, type OtherLine } from '../taskLooks';
import { ago, clock, duration } from '../time';
import { AskedMessages, LastMessage } from './CardMessages';
import { CardOrigin, CardTeam } from './Family';
import { IconBranch, IconMachine } from './icons';
import { Mascot, type MascotPoseName } from './Mascot';
import { ActionButton, TASK_ACTIONS } from './taskActions';
import { taskCalls } from './taskCalls';
import { originNumber, originPlace } from './TaskForm';
import { TaskLinks } from './TaskLinks';
import { TaskMenuButton } from './TaskMenu';
import { OTHER_WAITS, talkOf, TaskAsk } from './TaskReply';
import { ChangeLines } from './Tree';

// A task on the board: what it is about, where it runs, how it is going, its links, the one action
// its state calls for and, behind «⋯», the rest. What taskView and these pieces say of a task, its
// detail says too.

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
  const whole = originPlace(t.origin, space);
  const number = originNumber(t.origin);
  const folder = isTempTarget(t.target) ? 'Carpeta temporal' : (t.target.sub ?? folderName((session && found?.pane?.path) || t.target.folder));
  return {
    host,
    machine,
    found,
    state: status?.state ?? null,
    label: look.label(machine),
    color: look.color,
    /** How long it has been in that state («12 min»), or how long ago it was done («hace 3 h»); empty when unknown. */
    elapsed: since === undefined ? '' : done ? ago(since) : lasted(since),
    needs: !!status && waitsForOwner(status),
    /** It waits for a message of its agent alone, which tints what stands for it in blue and not as its state. */
    mail: status?.writes !== undefined && !waitsForOwner({ state: status.state }),
    /** Its place in its machine's queue, and why it waits when the queue says so; null for a task that is not queued. */
    queue: status?.state === 'queued' ? [`Puesto ${queuePlaces.value.get(t.id)} de la cola de ${machine}`, t.waiting && `Espera: ${t.waiting}`].filter(Boolean).join(' · ') : null,
    agent: running ?? t.agent,
    palette: space ? spacePaletteOf(t.host, space) : 1,
    pose: look.pose,
    /** Only what is going on moves: a task in Doing whose window shows an agent. */
    still: t.column !== 'doing' || look.pose === 'rest',
    folder,
    /** What the card and the detail say beside the machine: its space, its window's or the last one it
     *  was in; a task that has not launched has none, and says the folder it will open in. */
    where: space ?? folder,
    /** The space a launch named (`twb-agent.sh`), while its task has no window that says where it runs. */
    asked: space === undefined ? t.space : undefined,
    branch: t.worktree ?? git?.worktree ?? git?.branch,
    /** Where it comes from, whole, as its detail says it: «GitHub · acme/shop #42». */
    origin: number === null ? whole : `${whole} #${number}`,
    /** What the button that opens its window says: «Ver agente», or «Ver terminal» once it holds none. */
    see: `Ver ${windowNoun(found?.window.panes ?? [])}`,
    /** The window «Ver agente» opens, while it is there. */
    openWindow: t.column === 'doing' && found && t.window ? () => openWindow(t.host, t.window!.window, found.pane?.id ?? null) : undefined,
  };
}

export type TaskView = ReturnType<typeof taskView>;

/** Whether a task's machine does not answer, which dims what stands for it, whatever its stage (design D13). */
export function isAway(t: BoardTask, view: TaskView): boolean {
  return t.column !== 'done' && view.host?.status !== 'ok';
}

/** The task's mascot: moving in Doing, still in the Inbox and in Done, and wherever it is `unseen`. */
export function TaskMascot({ view, unseen = false }: { view: TaskView; unseen?: boolean }) {
  return <Mascot agent={view.agent} state={view.pose} palette={view.palette} still={view.still || unseen} />;
}

/** Gives a focus back: a keyboard's is brought into view in its column, and after a tap the board stays as it was. */
export function focusAgain(el: HTMLElement) {
  el.focus({ preventScroll: true });
  if (el.matches(':focus-visible')) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/** The section at the end of a card whose window has other agents: they tell, and do nothing. */
function AlsoInWindow({ lines, palette, still }: { lines: OtherLine[]; palette: number; still: boolean }) {
  if (!lines.length) return null;
  return (
    <div class="tb-also">
      <h4>En otros paneles</h4>
      <ul>
        {lines.map((l) => (
          <li key={l.pane}>
            {/* An ornament, which the text already says; with the mascots off, not even an emoji. */}
            {prefs.value.mascots && (
              <span aria-hidden="true">
                <Mascot agent={l.agent} state={l.pose} palette={palette} still={still} />
              </span>
            )}
            <span>{l.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One card. Tapping it opens its task's detail; `open` while the detail shows it, `covered` while it is out of sight however its column is scrolled. */
export function TaskCard({ t, open, covered }: { t: BoardTask; open: boolean; covered: boolean }) {
  const own = taskView(t);
  const talk = talkOf(t, own, 'card');
  // An answer half written holds the whole card on its agent, not only its box.
  const view = talk.view;
  const others = otherLines(t, own, talk.pane?.id);
  const away = isAway(t, own);
  const root = useRef<HTMLLIElement>(null);
  const top = useRef<HTMLDivElement>(null);
  /** «Marcar como leída» with no link to share a row with: it takes the corner of the card's last lines. */
  const corner = own.state === 'finished' && !linkRow(t).length;
  const scrolledOut = useScrolledOut(top, (!view.still || others.length > 0) && !covered && !away);
  const unseen = scrolledOut || covered || away;

  // What is answered, or an action, takes its own control away, and a card that changes place is
  // moved: the focus it had stays on it.
  const focused = root.current?.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
  useLayoutEffect(() => {
    // Where what had it changes place, the focus goes with it (boardJump.ts).
    if (!focused || document.activeElement !== document.body || focusFollows()) return;
    const back = focused.isConnected ? focused : root.current?.querySelector<HTMLElement>('.tb-card-hit');
    if (back) focusAgain(back);
  });

  return (
    <li
      ref={root}
      class={`tb-card ${t.column} ${own.needs ? 'needs' : ''} ${own.mail ? 'mail' : ''} ${away ? 'away' : ''} ${corner ? 'seen-corner' : ''}`}
      style={`--c:var(${view.color})`}
      data-task={t.id}
      data-ink={trailInk(view.agent, view.palette).join(' ')}
      data-mailed={mailed.value.has(t.id) || undefined}
      onPointerDown={(e) => {
        // A press on a line of its team, or on the message under a row, holds that line's agent too: a
        // row would leave from under it, and a gap would become a row.
        const line = (e.target as Element).closest<HTMLElement>('.tb-team-row, .tb-team-gap, [data-of]');
        const agent = line?.dataset.task ?? line?.dataset.gap ?? line?.dataset.of;
        // And the orchestrators between the line and this card: one that started to work would take
        // the line to a card of its own, and the gap of one in «Te esperan» holds none of them.
        const ids = [t.id];
        for (let up = agent; up !== undefined && !ids.includes(up); up = tasks.peek().find((x) => x.id === up)?.parent?.task) ids.push(up);
        pressCard(ids, e.pointerType);
      }}
    >
      <button type="button" class="tb-card-hit" aria-label={`${t.origin.title}. ${view.label}`} aria-current={open || undefined} onClick={() => openDetail(t.id)} />
      <TaskMenuButton t={t} view={own} />
      <div class="tb-card-top" ref={top}>
        <TaskMascot view={view} unseen={unseen} />
        <div class="tb-card-body">
          <h3 class="tb-card-title">{t.origin.title}</h3>
          <p class="tb-card-line">
            <span class="tb-card-state">{view.label}</span>
            {view.elapsed && <span>{view.elapsed}</span>}
          </p>
        </div>
      </div>
      {/* Below the mascot too, as wide as the card: where it runs takes one line each, cut when it does not fit. */}
      <div class="tb-card-under">
        <CardOrigin t={t} />
        {view.state === 'failed' && <p class="tb-card-meta">{t.error}</p>}
        {view.queue && <p class="tb-card-meta">{view.queue}</p>}
        {/* A task in Doing says it as its state, and a queued one as why it waits; the rest, here. */}
        {away && view.state !== 'offline' && !(view.state === 'queued' && t.waiting === `${view.machine} no está conectada`) && (
          <p class="tb-card-meta">{view.machine} no está conectada</p>
        )}
        <p class="tb-card-place">
          <IconMachine />
          <span class="tb-card-machine">{view.machine}</span>
          <span class="tb-card-space">{view.where}</span>
        </p>
        {view.asked && <p class="tb-card-meta">Espacio «{view.asked}»</p>}
        {view.branch && (
          <p class="tb-card-place">
            <IconBranch />
            <span>{view.branch}</span>
          </p>
        )}
        {t.column === 'doing' && <ChangeLines pane={view.found?.pane} always said={linkRow(t).map((l) => l.text)} />}
        {t.warnings.length > 0 && (
          <ul class="tb-warnings">
            {t.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        )}
      </div>
      {/* On a row of their own, as wide as the card: the links and the action its state calls for, both while they fit. */}
      <div class="tb-card-foot">
        <TaskLinks t={t} />
        <OwnAction t={t} view={own} />
      </div>
      {talk.other && <p class={`tb-other ${talk.other}`}>{OTHER_WAITS[talk.other]}</p>}
      <TaskAsk t={t} talk={talk} />
      <AskedMessages t={t} />
      <LastMessage t={t} />
      <CardTeam t={t} covered={covered} />
      <AlsoInWindow lines={others} palette={own.palette} still={unseen} />
    </li>
  );
}

/** The action a task's state calls for, on the card itself; the rest are behind «⋯» and in its detail. */
function OwnAction({ t, view }: { t: BoardTask; view: TaskView }) {
  const action = view.state === 'queued' ? 'run' : view.state === 'failed' ? 'retry' : view.state === 'finished' ? 'seen' : null;
  if (!action) return null;
  if (action === 'seen') {
    // No text: its name is the tip and what a screen reader says.
    const { label, Icon } = TASK_ACTIONS.seen;
    return (
      <div class="tb-card-acts seen">
        <button type="button" class="icon-btn tb-card-seen" aria-label={label} title={label} onClick={() => taskCalls.seen(t)}>
          <Icon />
        </button>
      </div>
    );
  }
  return (
    <div class="tb-card-acts">
      <ActionButton action={action} class={action === 'retry' ? 'btn-primary' : ''} onClick={() => taskCalls.run(t)} />
    </div>
  );
}
