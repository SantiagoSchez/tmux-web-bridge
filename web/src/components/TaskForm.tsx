import { useState } from 'preact/hooks';
import { addedNotices } from '../../../shared/board';
import { DEFAULT_GITHUB_TEMPLATE, renderIssueTemplate } from '../../../shared/github';
import { DEFAULT_TEMPLATE, renderTemplate } from '../../../shared/trello';
import type { BoardTask, TaskAddResult, TaskEdit, TaskOrigin, TaskRequest } from '../../../shared/types';
import { itemWorktreeName, worktreeNameProblem } from '../../../shared/worktree';
import { api } from '../api';
import { rememberLaunch } from '../launchAgent';
import { prefs, setPref } from '../prefs';
import { hubSettings, toast } from '../state';
import { LaunchOptionFields, LaunchTargetFields, useLaunchFields } from './LaunchFields';
import { Sheet } from './Sheet';

// The form that turns a card or an issue into a task of the «Tareas» board, or changes a
// task still in the Inbox: machine, folder, prompt, worktree and permissions.

/** What the board knows a card or an issue by, for the form's memory: its board or its repository. */
export function originKey(o: TaskOrigin): string {
  return o.kind === 'trello' ? `trello:${o.board.id}` : `github:${o.repo}`;
}

/** A card or an issue as «Trello · board» or «GitHub · owner/name». */
export function originPlace(o: TaskOrigin): string {
  return o.kind === 'trello' ? `Trello · ${o.board.name}` : `GitHub · ${o.repo}`;
}

/** Its number as the board shows it: #12. */
export const originNumber = (o: TaskOrigin): number => (o.kind === 'trello' ? o.idShort : o.number);

/** The prompt of a new task, from the template of Ajustes › Trello or Ajustes › GitHub. */
function defaultPrompt(o: TaskOrigin): string {
  if (o.kind === 'trello') {
    return renderTemplate(hubSettings.value?.trelloPromptTemplate ?? DEFAULT_TEMPLATE, { url: o.url, name: o.title, shortLink: o.shortLink, board: o.board });
  }
  return renderIssueTemplate(hubSettings.value?.githubPromptTemplate ?? DEFAULT_GITHUB_TEMPLATE, { url: o.url, title: o.title, number: o.number, repo: o.repo });
}

/** The answer of a new task, as notices: its place in the queue, where it runs, or why it did not launch; then its warnings. */
function reportAdded(r: TaskAddResult, hostName: string): void {
  for (const n of addedNotices(r, hostName)) toast(n.text, n.kind === 'ok' ? 'info' : 'error');
}

/**
 * The task form. With `task`, it edits that Inbox task (and keeps its values); without it, it
 * adds one on `origin`, with the machine, folder and base remembered for its board or repository.
 * Its fields are the launch fields of every task the hub launches later (LaunchFields.tsx),
 * without a name: the task's window is named after its card or issue, or its worktree.
 */
export function TaskForm({
  origin,
  labels = [],
  task,
  back,
  close,
}: {
  origin: TaskOrigin;
  labels?: readonly { name: string }[];
  task?: BoardTask;
  /** Back to the explorer's step below (also a tap outside, Escape or a drag down); without it, those close the form. */
  back?: () => void;
  /** Closes the form and whatever it was opened from: after adding or saving the task. */
  close: () => void;
}) {
  const key = originKey(origin);
  const remembered = task ? { host: task.host, target: task.target, base: task.base } : prefs.value.taskLaunch[key];
  const f = useLaunchFields({
    named: false,
    // A new task only on a connected machine; an edited one keeps its own, which the queue waits for.
    connectedOnly: !task,
    host: remembered?.host,
    target: remembered?.target,
    // A remembered folder the machine no longer has is dropped; an edited task keeps its own.
    keepTarget: !!task,
    prompt: task?.prompt ?? defaultPrompt(origin),
    worktree: task ? !!task.worktree : prefs.value.taskWorktree,
    base: remembered?.base,
    skipPermissions: task?.skipPermissions ?? prefs.value.skipPermissions,
    // An edited task shows its own agent (one saved before agents were chosen launches Claude Code); a new one follows the folder.
    agent: task ? (task.agent ?? 'claude') : undefined,
  });
  const [wtName, setWtName] = useState(task?.worktree ?? itemWorktreeName({ number: originNumber(origin), title: origin.title, labels }));
  const [busy, setBusy] = useState(false);

  const problem = f.worktree ? worktreeNameProblem(wtName.trim()) : null;
  const ready = !!f.hostId && !!f.finalTarget && (!!f.prompt.trim() || f.worktree) && !problem;
  /** The base branch: the one picked ('' the project's), or the remembered one while the list is not read. */
  const base = f.base === undefined ? remembered?.base : f.base || undefined;

  const fields = (): TaskEdit => {
    const worktree = f.worktree ? wtName.trim() : undefined;
    return {
      host: f.hostId,
      target: f.finalTarget!,
      prompt: f.prompt.trim(),
      ...(worktree ? { worktree, ...(base ? { base } : {}) } : {}),
      skipPermissions: f.skip,
      agent: f.agent,
    };
  };

  const remember = () => {
    if (task) return;
    setPref('taskLaunch', { ...prefs.value.taskLaunch, [key]: { host: f.hostId, target: f.finalTarget!, base: f.worktree && base ? base : remembered?.base } });
    setPref('taskWorktree', f.worktree);
    rememberLaunch(f.hostId, f.finalTarget!, f.agent);
  };

  const add = async (run: TaskRequest['run']) => {
    if (!ready || busy) return;
    setBusy(true);
    try {
      const r = await api<TaskAddResult>('/api/tasks', { origin, ...fields(), run } satisfies TaskRequest);
      remember();
      close();
      reportAdded(r, f.host?.name ?? f.hostId);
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
      toast('Tarea cambiada: vuelve a esperar en su puesto del Inbox');
    } catch (err) {
      toast((err as Error).message, 'error');
      setBusy(false);
    }
  };

  return (
    <Sheet title={`#${originNumber(origin)} ${origin.title}`} subtitle={originPlace(origin)} class="task-form-sheet" back={back && { label: 'Volver', onClick: back }} onClose={back ?? close}>
      <form
        class="folder-picker"
        onSubmit={(e) => {
          e.preventDefault();
          void (task ? save() : add('queue'));
        }}
      >
        <LaunchTargetFields f={f} namePlaceholder="" />
        {f.host?.foldersError && <p class="settings-state small">No se han podido leer las carpetas: {f.host.foldersError}</p>}
        <LaunchOptionFields
          f={f}
          worktreeLabel="En un worktree nuevo"
          worktreeName={
            <>
              <label class="folder-name">
                <span class="dim small">Worktree (y rama)</span>
                <input class="text-input mono" value={wtName} autocapitalize="off" autocomplete="off" spellcheck={false} onInput={(e) => setWtName(e.currentTarget.value)} />
              </label>
              {problem && <p class="settings-state small">{problem}</p>}
            </>
          }
        />
        <div class="sheet-actions">
          <a class="btn" href={origin.url} target="_blank" rel="noreferrer">
            {origin.kind === 'trello' ? 'Abrir en Trello' : 'Abrir en GitHub'}
          </a>
          {task ? (
            <button type="submit" class="btn btn-primary" disabled={!ready || busy}>
              {busy ? 'Guardando…' : 'Guardar'}
            </button>
          ) : (
            <>
              <button type="submit" class="btn" disabled={!ready || busy} title="La última del Inbox: la cola la lanza cuando haya hueco">
                A la cola
              </button>
              <button type="button" class="btn btn-primary" disabled={!ready || busy} title="La lanza ahora, sin mirar los límites" onClick={() => void add('now')}>
                {busy ? 'Un momento…' : 'Ejecutar ya'}
              </button>
            </>
          )}
        </div>
      </form>
    </Sheet>
  );
}
