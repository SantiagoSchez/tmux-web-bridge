import { useState } from 'preact/hooks';
import { addedNotices, ownTitle } from '../../../shared/board';
import { DEFAULT_GITHUB_TEMPLATE, renderIssueTemplate } from '../../../shared/github';
import { DEFAULT_TEMPLATE, renderTemplate } from '../../../shared/trello';
import { launchPlace } from '../../../shared/launch-agents';
import { storedTaskLaunch } from '../../../shared/launch-choices';
import type { BoardTask, TaskAddResult, TaskEdit, TaskOrigin, TaskRequest } from '../../../shared/types';
import { itemWorktreeName, worktreeNameProblem } from '../../../shared/worktree';
import { api } from '../api';
import { usePromptDictation } from '../dictation';
import { rememberLaunch } from '../launchAgent';
import { panelLaunchSource } from '../panelLaunchSource';
import { prefs, setPref } from '../prefs';
import { hubSettings, toast } from '../state';
import { LaunchOptionFields, LaunchTargetFields, useLaunchFields } from './LaunchFields';
import { Sheet } from './Sheet';
import { ActionButton, ActionLabel } from './taskActions';

// The form that turns a card or an issue into a task of the «Agentes» board, or changes a
// task still in the Inbox, one written by hand included: folder, machine, prompt, worktree and permissions.

/** The origins the form takes: a session is never edited, and is added by no one. */
type FormOrigin = Exclude<TaskOrigin, { kind: 'session' }>;

/** What a task's place is remembered by, for the form's memory: its board, its repository or its account, or `own` for one written by hand. */
export function originKey(o: FormOrigin): string {
  switch (o.kind) {
    case 'trello':
      return `trello:${o.board.id}`;
    case 'github':
      return `github:${o.repo}`;
    case 'mail':
      return `mail:${o.account}`;
    case 'own':
      return 'own';
    case 'agent':
      return 'agent';
  }
}

/**
 * Which one of its service an origin is: its board, its repository, its account or, for a session, its `space`; «Escrita
 * por ti» for a task written by hand, and for one an agent launched, its orchestrator's window, `by`, while the card
 * keeps it. Undefined for a session whose space is unknown.
 */
function originName(o: TaskOrigin, space?: string, by?: string): string | undefined {
  switch (o.kind) {
    case 'trello':
      return o.board.name;
    case 'github':
      return o.repo;
    case 'mail':
      return o.account;
    case 'own':
      return 'Escrita por ti';
    case 'agent':
      return `Lanzada por ${by ? `«${by}»` : 'un agente'}`;
    case 'session':
      return space;
  }
}

/** The service an origin is written with; a task written by hand has none. */
const SERVICES: Record<TaskOrigin['kind'], string | null> = { trello: 'Trello', github: 'GitHub', mail: 'Correo', own: null, agent: null, session: 'Agente' };

/** Where a task comes from, whole: «Trello · board», «GitHub · owner/name», «Correo · account», «Agente · space», «Escrita por ti» or «Lanzada por «plan»». */
export function originPlace(o: TaskOrigin, space?: string, by?: string): string {
  return [SERVICES[o.kind], originName(o, space, by)].filter(Boolean).join(' · ');
}

/** Its number as the board shows it: #12. An email, a task written by hand and a session have none. */
export function originNumber(o: TaskOrigin): number | null {
  switch (o.kind) {
    case 'trello':
      return o.idShort;
    case 'github':
      return o.number;
    case 'mail':
    case 'own':
    case 'agent':
    case 'session':
      return null;
  }
}

/** The button that opens the origin on its own site. Null for a task written by hand and a session, which have nowhere else to open. */
function originLink(o: TaskOrigin): { href: string; label: string } | null {
  switch (o.kind) {
    case 'trello':
      return { href: o.url, label: 'Abrir en Trello' };
    case 'github':
      return { href: o.url, label: 'Abrir en GitHub' };
    case 'mail':
      return { href: o.url, label: 'Abrir el correo' };
    case 'own':
    case 'agent':
    case 'session':
      return null;
  }
}

/**
 * The prompt of a new task, from the template of Ajustes › Trello or Ajustes › GitHub. An email
 * has none: the panel never adds one, it only edits a task the mail client added, which keeps its prompt.
 */
function defaultPrompt(o: FormOrigin): string {
  switch (o.kind) {
    case 'trello':
      return renderTemplate(hubSettings.value?.trelloPromptTemplate ?? DEFAULT_TEMPLATE, { url: o.url, name: o.title, shortLink: o.shortLink, board: o.board });
    case 'github':
      return renderIssueTemplate(hubSettings.value?.githubPromptTemplate ?? DEFAULT_GITHUB_TEMPLATE, { url: o.url, title: o.title, number: o.number, repo: o.repo });
    case 'mail':
    case 'own': // its prompt is what the owner writes
    case 'agent': // only edited: it keeps the prompt its launch brought
      return '';
  }
}

/** The worktree of a task written by hand, named after its text; '' while it has none. */
export function textWorktreeName(prompt: string): string {
  const title = ownTitle(prompt);
  return title ? itemWorktreeName({ title }) : '';
}

/** The answer of a new task, as notices: its place in the queue, where it runs, or why it did not launch; then its warnings. */
export function reportAdded(r: TaskAddResult, hostName: string): void {
  for (const n of addedNotices(r, hostName)) toast(n.text, n.kind === 'ok' ? 'info' : 'error');
}

/**
 * The task form. With `task`, it edits that Inbox task (and keeps its values); without it, it
 * adds one on `origin`, with the folder and base remembered for its board or repository, on the
 * least loaded machine that has the folder.
 * Its fields are the launch fields of every task the hub launches later (LaunchFields.tsx),
 * without a name: the hub names the task's window (after its card or issue, its worktree, or the
 * title of the launch when another agent asked for it).
 */
export function TaskForm({
  origin,
  labels = [],
  task,
  back,
  close,
}: {
  origin: FormOrigin;
  labels?: readonly { name: string }[];
  task?: BoardTask;
  /** Back to the explorer's step below (also a tap outside, Escape or a drag down); without it, those close the form. */
  back?: () => void;
  /** Closes the form and whatever it was opened from: after adding or saving the task. */
  close: () => void;
}) {
  const key = originKey(origin);
  const number = originNumber(origin);
  const link = originLink(origin);
  const remembered = task ? undefined : storedTaskLaunch(prefs.value.taskLaunch[key]);
  const keptBase = task ? task.base : remembered?.base;
  const f = useLaunchFields({
    named: false,
    // Only a task of the board can go in a temporary folder (not an automation or a scheduled message).
    temp: true,
    // An edited task keeps its own place, which the queue waits for.
    saved: task && { host: task.host, target: task.target },
    remembered,
    prompt: task?.prompt ?? defaultPrompt(origin),
    worktree: task ? !!task.worktree : prefs.value.taskWorktree,
    base: keptBase,
    skipPermissions: task?.skipPermissions ?? prefs.value.skipPermissions,
    // An edited task shows its own agent (one saved before agents were chosen launches Claude Code); a new one follows the folder.
    agent: task?.agent,
  }, panelLaunchSource);
  const dictation = usePromptDictation(f.prompt, f.setPrompt);
  const own = origin.kind === 'own';
  const itemName = () => itemWorktreeName({ number: originNumber(origin) ?? undefined, title: origin.title, labels });
  /**
   * The name written by hand. A task written by hand has none until the owner writes one: its
   * worktree follows its text, also when the task was saved with the name its text gave.
   */
  const [handName, setHandName] = useState<string | undefined>(() => {
    if (!own) return task?.worktree ?? itemName();
    return task?.worktree === textWorktreeName(task?.prompt ?? '') ? undefined : task?.worktree;
  });
  const wtName = handName ?? textWorktreeName(f.prompt);
  const [busy, setBusy] = useState(false);

  // With no text yet there is no name to complain about.
  const problem = f.worktreeOn && (handName !== undefined || wtName) ? worktreeNameProblem(wtName.trim()) : null;
  // A task written by hand is its text: a new worktree alone is not enough.
  const ready = !!f.finalTarget && (!!f.prompt.trim() || (f.worktreeOn && !own)) && !problem && !dictation.waiting;
  const fields = (): TaskEdit => {
    const worktree = f.worktreeOn ? wtName.trim() : undefined;
    return {
      host: f.hostId,
      target: f.finalTarget!,
      prompt: f.prompt.trim(),
      ...(worktree ? { worktree, ...(f.finalBase ? { base: f.finalBase } : {}) } : {}),
      skipPermissions: f.skip,
      agent: f.agent,
    };
  };

  const remember = () => {
    if (task) return;
    setPref('taskLaunch', { ...prefs.value.taskLaunch, [key]: { host: f.hostId, target: f.finalTarget!, name: f.row!.name, base: f.worktreeOn && f.finalBase ? f.finalBase : keptBase } });
    // The box is hidden for the temporary folder: the choice it had before stays.
    if (!f.isTemp) setPref('taskWorktree', f.worktree);
    rememberLaunch(f.hostId, launchPlace(f.finalTarget!), f.agent);
  };

  const add = async (run: TaskRequest['run']) => {
    // An agent's task is only edited here: the hub alone adds one.
    if (!ready || busy || origin.kind === 'agent') return;
    setBusy(true);
    try {
      const r = await api<TaskAddResult>('/api/tasks', { origin, ...fields(), run } satisfies TaskRequest);
      remember();
      close();
      reportAdded(r, f.place!.hostName);
    } catch (err) {
      toast((err as Error).message, 'error');
      setBusy(false);
    }
  };

  const save = async () => {
    if (!ready || busy || !task) return;
    setBusy(true);
    try {
      await api<BoardTask>(`/api/tasks/${task.id}`, fields(), 'PATCH');
      close();
      toast('Tarea cambiada: vuelve a esperar en su puesto de la cola');
    } catch (err) {
      toast((err as Error).message, 'error');
      setBusy(false);
    }
  };

  return (
    <Sheet title={number === null ? origin.title : `#${number} ${origin.title}`} subtitle={originPlace(origin, undefined, task?.parent?.windowName)} class="task-form-sheet" back={back && { label: 'Volver', onClick: back }} onClose={back ?? close}>
      <form
        class="folder-picker"
        onSubmit={(e) => {
          e.preventDefault();
          void (task ? save() : add('queue'));
        }}
      >
        <LaunchTargetFields f={f} namePlaceholder="" dictation={dictation} />
        <LaunchOptionFields
          f={f}
          worktreeLabel="En un worktree nuevo"
          worktreeName={
            <>
              <label class="folder-name">
                <span class="dim small">Worktree (y rama)</span>
                <input class="text-input mono" value={wtName} autocapitalize="off" autocomplete="off" spellcheck={false} onInput={(e) => setHandName(e.currentTarget.value)} />
              </label>
              {problem && <p class="settings-state small">{problem}</p>}
            </>
          }
        />
        <div class="sheet-actions">
          {link && (
            <a class="btn btn-act" href={link.href} target="_blank" rel="noreferrer">
              <ActionLabel action="open" label={link.label} />
            </a>
          )}
          {task ? (
            <ActionButton action="save" type="submit" class="btn-primary" disabled={!ready || busy} label={busy ? 'Guardando…' : undefined} />
          ) : (
            <>
              <ActionButton action="queue" type="submit" disabled={!ready || busy} title="La última de la cola: se lanza cuando haya hueco" />
              <ActionButton action="run" class="btn-primary" disabled={!ready || busy} title="La lanza ahora, sin mirar los límites" label={busy ? 'Un momento…' : undefined} onClick={() => void add('now')} />
            </>
          )}
        </div>
      </form>
    </Sheet>
  );
}
