import { useEffect, useMemo, useState } from 'preact/hooks';
import { DEFAULT_GITHUB_TEMPLATE, renderIssueTemplate } from '../../../shared/github';
import { folderGroups } from '../../../shared/launch';
import { DEFAULT_TEMPLATE, renderTemplate } from '../../../shared/trello';
import type { BoardTask, ExtHostTargets, ExtTargets, TaskAddResult, TaskEdit, TaskOrigin, TaskRequest } from '../../../shared/types';
import { itemWorktreeName, worktreeNameProblem } from '../../../shared/worktree';
import { api } from '../api';
import { prefs, setPref } from '../prefs';
import { hubSettings, toast } from '../state';
import { BaseBranchSelect } from './BaseBranch';
import { SkipPermissions } from './Dialogs';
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

/** A folder of «Nuevo espacio» as the key of the form's folder list (see folderGroups). */
const folderKey = (t: { folder: string; sub?: string }) => (t.sub ? `sub:${t.folder}\n${t.sub}` : `folder:${t.folder}`);

/** The prompt of a new task, from the template of Ajustes › Trello or Ajustes › GitHub. */
function defaultPrompt(o: TaskOrigin): string {
  if (o.kind === 'trello') {
    return renderTemplate(hubSettings.value?.trelloPromptTemplate ?? DEFAULT_TEMPLATE, { url: o.url, name: o.title, shortLink: o.shortLink, board: o.board });
  }
  return renderIssueTemplate(hubSettings.value?.githubPromptTemplate ?? DEFAULT_GITHUB_TEMPLATE, { url: o.url, title: o.title, number: o.number, repo: o.repo });
}

/** The answer of a new task, as a notice: its place in the queue, where it runs, or why it did not launch. */
function reportAdded(r: TaskAddResult, hostName: string): void {
  const t = r.task;
  if (r.place !== undefined) toast(`En la cola de ${hostName}: puesto ${r.place} del Inbox`);
  else if (t.column === 'doing' && t.window) toast(`Lanzada en ${hostName} › ${t.window.space}`);
  else if (t.error) toast(`No se ha podido lanzar: ${t.error}`, 'error');
  for (const w of t.warnings) toast(w, 'error');
}

/**
 * The task form. With `task`, it edits that Inbox task (and keeps its values); without it, it
 * adds one on `origin`, with the machine, folder and base remembered for its board or repository.
 */
export function TaskForm({ origin, labels = [], task, back, close }: { origin: TaskOrigin; labels?: readonly { name: string }[]; task?: BoardTask; back?: () => void; close: () => void }) {
  const key = originKey(origin);
  const remembered = task ? { host: task.host, folder: folderKey(task.target), base: task.base } : prefs.value.taskLaunch[key];
  const [targets, setTargets] = useState<ExtHostTargets[] | null>(null);
  const [hostId, setHostId] = useState('');
  const [folder, setFolder] = useState('');
  const [prompt, setPrompt] = useState(task?.prompt ?? defaultPrompt(origin));
  const [inWorktree, setInWorktree] = useState(task ? !!task.worktree : prefs.value.taskWorktree);
  const [wtName, setWtName] = useState(task?.worktree ?? itemWorktreeName({ number: originNumber(origin), title: origin.title, labels }));
  const [base, setBase] = useState<string | undefined>(undefined);
  const [skip, setSkip] = useState(task?.skipPermissions);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<ExtTargets>('/api/targets').then(
      ({ hosts }) => {
        setTargets(hosts);
        // The remembered machine while it is connected; else the first connected one.
        const first = hosts.find((h) => h.id === remembered?.host && h.status === 'ok') ?? hosts.find((h) => h.status === 'ok');
        if (!first) return;
        setHostId(first.id);
        if (first.id === remembered?.host) setFolder(remembered.folder);
      },
      (err: Error) => toast(err.message, 'error'),
    );
  }, []);

  const host = targets?.find((h) => h.id === hostId);
  const groups = useMemo(() => (host ? folderGroups(host, false) : []), [host]);
  const dest = groups.flatMap((g) => g.items).find((d) => d.key === folder)?.target;
  const problem = inWorktree ? worktreeNameProblem(wtName.trim()) : null;
  const ready = !!dest && (!!prompt.trim() || inWorktree) && !problem && (!inWorktree || base !== undefined);

  const fields = (): TaskEdit => {
    const worktree = inWorktree ? wtName.trim() : undefined;
    return {
      host: hostId,
      target: dest!,
      prompt: prompt.trim(),
      ...(worktree ? { worktree, ...(base ? { base } : {}) } : {}),
      skipPermissions: skip ?? prefs.value.skipPermissions,
    };
  };

  const remember = () => {
    if (task) return;
    setPref('taskLaunch', { ...prefs.value.taskLaunch, [key]: { host: hostId, folder, base: inWorktree && base ? base : remembered?.base } });
    setPref('taskWorktree', inWorktree);
  };

  const add = async (run: TaskRequest['run']) => {
    if (!ready || busy) return;
    setBusy(true);
    try {
      const r = await api<TaskAddResult>('/api/tasks', { origin, ...fields(), run } satisfies TaskRequest);
      remember();
      close();
      reportAdded(r, host?.name ?? hostId);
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
    <Sheet title={`#${originNumber(origin)} ${origin.title}`} subtitle={originPlace(origin)} back={back && { label: 'Volver', onClick: back }} onClose={close}>
      <form
        class="folder-picker"
        onSubmit={(e) => {
          e.preventDefault();
          void (task ? save() : add('queue'));
        }}
      >
        {!targets ? (
          <p class="dim pad">Cargando máquinas…</p>
        ) : (
          <>
            <label class="folder-name">
              <span class="dim small">Máquina</span>
              <select
                class="text-input"
                value={hostId}
                onChange={(e) => {
                  setHostId(e.currentTarget.value);
                  setFolder('');
                }}
              >
                {!hostId && <option value="">Ninguna máquina conectada</option>}
                {targets.map((h) => (
                  <option key={h.id} value={h.id} disabled={h.status !== 'ok'}>
                    {h.status === 'ok' ? h.name : `${h.name} (sin conexión)`}
                  </option>
                ))}
              </select>
            </label>
            <label class="folder-name">
              <span class="dim small">Carpeta</span>
              <select class="text-input" value={folder} onChange={(e) => setFolder(e.currentTarget.value)}>
                <option value="" disabled>
                  Elige una carpeta…
                </option>
                {groups.map((g) => (
                  <optgroup key={g.label} label={g.label}>
                    {g.items.map((d) => (
                      <option key={d.key} value={d.key}>
                        {d.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            {host?.foldersError && <p class="settings-state small">No se han podido leer las carpetas: {host.foldersError}</p>}
            {host && !host.foldersError && !groups.length && <p class="settings-state small">Esta máquina no tiene carpetas en Ajustes › Carpetas.</p>}
          </>
        )}
        <label class="folder-name">
          <span class="dim small">Prompt</span>
          <textarea class="text-input" rows={3} value={prompt} onInput={(e) => setPrompt(e.currentTarget.value)} />
        </label>
        <label class="kb-check">
          <input type="checkbox" checked={inWorktree} onChange={(e) => setInWorktree(e.currentTarget.checked)} />
          En un worktree nuevo
        </label>
        {inWorktree && (
          <label class="folder-name">
            <span class="dim small">Worktree (y rama)</span>
            <input class="text-input mono" value={wtName} autocapitalize="off" autocomplete="off" spellcheck={false} onInput={(e) => setWtName(e.currentTarget.value)} />
          </label>
        )}
        {problem && <p class="settings-state small">{problem}</p>}
        {inWorktree && <BaseBranchSelect hostId={hostId} target={dest} remembered={remembered?.base} value={base} onChange={setBase} />}
        <div class="sheet-actions">
          {skip === undefined ? (
            <SkipPermissions />
          ) : (
            <label class="kb-check skip-permissions" title="Sin marcar, Claude arranca en auto mode">
              <input type="checkbox" checked={skip} onChange={(e) => setSkip(e.currentTarget.checked)} />
              Saltarse los permisos
            </label>
          )}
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
