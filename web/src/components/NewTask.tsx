import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { launchPlace } from '../../../shared/launch-agents';
import { isTempTarget } from '../../../shared/board';
import { rememberedBase, storedTaskLaunch, worktreeBaseKey } from '../../../shared/launch-choices';
import type { TaskAddResult, TaskRequest } from '../../../shared/types';
import { worktreeNameProblem } from '../../../shared/worktree';
import { api } from '../api';
import { usePromptDictation } from '../dictation';
import { rememberLaunch } from '../launchAgent';
import { panelLaunchSource } from '../panelLaunchSource';
import { finePointer, prefs, setPref } from '../prefs';
import { taskLayer, toast } from '../state';
import { newTaskDraft, newTaskSending } from '../taskDrafts';
import { AgentPicker } from './AgentPicker';
import { IconClose, IconOpenOutside } from './icons';
import { LaunchPlaceFields, LaunchSkipPermissions, LaunchWorktreeFields, useLaunchFields } from './LaunchFields';
import { PromptField } from './PromptField';
import { Sheet } from './Sheet';
import { ActionButton } from './taskActions';
import { reportAdded, textWorktreeName } from './TaskForm';

// «Nueva tarea»: a task of the board written by hand, with no card, issue or email. It proposes
// the folder of the last one written on this device, on the least loaded machine that has it, and
// keeps what was written until it is added.

/** What the place of the last task written by hand is remembered by (`prefs.taskLaunch`). */
const OWN = 'own';

export function NewTask({ close }: { close: () => void }) {
  const [draft] = useState(() => newTaskDraft.peek());
  const remembered = storedTaskLaunch(prefs.value.taskLaunch[OWN]);
  const f = useLaunchFields({
    named: false,
    temp: true,
    first: true,
    // The text left unsent keeps its folder and its machine while a connected one has them.
    remembered: draft?.place ? { ...draft.place, keepMachine: true } : remembered,
    prompt: draft?.prompt,
    worktree: draft?.worktree ?? prefs.value.taskWorktree,
    skipPermissions: draft?.skip ?? prefs.value.skipPermissions,
    agent: draft?.agent,
  }, panelLaunchSource);
  const dictation = usePromptDictation(f.prompt, f.setPrompt);
  const [handName, setHandName] = useState(draft?.name);
  const wtName = handName ?? textWorktreeName(f.prompt);
  // The base branch is the folder's, shared with «Nuevo worktree».
  const target = f.finalTarget && !isTempTarget(f.finalTarget) ? f.finalTarget : undefined;
  const baseKey = target ? worktreeBaseKey(f.hostId, target) : '';
  const baseProposed = draft?.base?.key === baseKey ? draft.base.branch : rememberedBase(prefs.value.worktreeBases, f.row, f.hostId);
  const busy = newTaskSending.value;
  const form = useRef<HTMLFormElement>(null);

  const problem = f.worktreeOn && (handName !== undefined || wtName) ? worktreeNameProblem(wtName.trim()) : null;
  // A new worktree waits for its base branch: none is offered for a folder outside git.
  const ready = !!f.finalTarget && !!f.prompt.trim() && !problem && !(f.worktreeOn && f.base === undefined) && !dictation.waiting;

  useLayoutEffect(() => {
    newTaskDraft.value = f.prompt.trim()
      ? {
          prompt: f.prompt,
          // With no folder chosen (not read yet, or none on a connected machine), the one the text already had.
          place: f.place && f.row ? { host: f.hostId, target: f.place.target, name: f.row.name } : draft?.place,
          worktree: f.worktree,
          name: handName,
          base: f.base ? { key: baseKey, branch: f.base } : draft?.base,
          skip: f.skip,
          agent: f.picked,
        }
      : null;
  });

  // With a keyboard at hand, the text is where the form starts; a phone's would cover half of it.
  useLayoutEffect(() => {
    if (finePointer.value) form.current?.querySelector('textarea')?.focus();
  }, []);

  const add = async (run: TaskRequest['run']) => {
    if (!ready || newTaskSending.peek()) return;
    const prompt = f.prompt.trim();
    const worktree = f.worktreeOn ? wtName.trim() : undefined;
    const base = worktree ? f.base || undefined : undefined;
    const request: TaskRequest = {
      origin: { kind: 'own' },
      host: f.hostId,
      target: f.finalTarget!,
      prompt,
      ...(worktree ? { worktree, ...(base ? { base } : {}) } : {}),
      skipPermissions: f.skip,
      agent: f.agent,
      run,
    };
    newTaskSending.value = true;
    try {
      const r = await api<TaskAddResult>('/api/tasks', request);
      setPref('taskLaunch', { ...prefs.value.taskLaunch, [OWN]: { host: request.host, target: request.target, name: f.row!.name } });
      if (base) setPref('worktreeBases', { ...prefs.value.worktreeBases, [baseKey]: base });
      // The box is hidden for the temporary folder: the choice it had before stays.
      if (!f.isTemp) setPref('taskWorktree', f.worktree);
      rememberLaunch(request.host, launchPlace(request.target), f.agent);
      // A text written while it was being added, in the form closed and opened again, stays.
      if (newTaskDraft.peek()?.prompt.trim() === prompt) {
        newTaskDraft.value = null;
        if (taskLayer.peek()?.kind === 'new') close();
      }
      reportAdded(r, f.place!.hostName);
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      newTaskSending.value = false;
    }
  };

  return (
    <Sheet title="Nueva tarea" class="tb-new" action={{ label: 'Cerrar', icon: <IconClose size={18} />, onClick: close }} onClose={close}>
      <form class="folder-picker tb-new-form" ref={form} onSubmit={(e) => e.preventDefault()}>
        <PromptField label="Qué hay que hacer" rows={4} value={f.prompt} placeholder="Explícaselo como se lo escribirías en el terminal" onChange={f.setPrompt} dictation={dictation} />
        <div class="folder-name">
          <span class="dim small">Quién la hace</span>
          <AgentPicker label="Quién la hace" value={f.agent} onChange={f.setAgent} />
        </div>
        <LaunchPlaceFields f={f} />
        <LaunchWorktreeFields
          f={f}
          label="En un worktree nuevo"
          remembered={baseProposed}
          name={
            <>
              <label class="folder-name">
                <span class="dim small">Worktree (y rama)</span>
                <input class="text-input mono" value={wtName} autocapitalize="off" autocomplete="off" spellcheck={false} onInput={(e) => setHandName(e.currentTarget.value)} />
              </label>
              {problem && <p class="settings-state small">{problem}</p>}
            </>
          }
        />
        <LaunchSkipPermissions f={f} />
        <div class="sheet-actions">
          <ActionButton action="queue" disabled={!ready || busy} title="La última de la cola: se lanza cuando haya hueco" onClick={() => void add('queue')} />
          <ActionButton action="run" class="btn-primary" disabled={!ready || busy} title="La lanza ahora, sin mirar los límites" label={busy ? 'Un momento…' : undefined} onClick={() => void add('now')} />
        </div>
        <button type="button" class="link-btn tb-bring" onClick={() => (taskLayer.value = { kind: 'explorer', place: prefs.value.taskPlace ?? undefined })}>
          <IconOpenOutside />
          <span>Traer una tarjeta de Trello o un issue de GitHub</span>
        </button>
      </form>
    </Sheet>
  );
}
