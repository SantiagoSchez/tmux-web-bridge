import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { AgentId } from '../../../shared/agents';
import { isTempTarget, machineOption } from '../../../shared/board';
import { launchPlace } from '../../../shared/launch-agents';
import {
  chooseFolder,
  folderNotes,
  isSavedFolder,
  launchBase,
  launchFolders,
  NO_CHOICE,
  placeOn,
  savedFolders,
  startingChoice,
  type LaunchStart,
  type SavedPlace,
} from '../../../shared/launch-choices';
import type { Automation, ScheduledMessage, ExtHostTargets, TaskTarget } from '../../../shared/types';
import type { DictationField } from '../dictationField';
import type { LaunchSource } from '../launchSource';
import { AgentPicker } from './AgentPicker';
import { BaseBranchSelect } from './BaseBranch';
import { MachineLoad } from './MachineLoad';
import { PromptField } from './PromptField';
import { Select, type SelectOption } from './Select';

// The fields of a task the hub launches on its own later (an automation, a scheduled
// message, a task of the «Agentes» board): its name, folder, machine and prompt, and its
// options (the agent, new worktree, its base branch, skipping permissions). Each form puts its own
// «when» between the two groups. The folder is chosen first, in one list over every machine, then
// one of the machines that have it (shared/launch-choices.ts). What the fields read and report
// comes through a LaunchSource, so they can be shown with no session of the panel's.

/** Where the task opens: an added folder, or `sub`, one inside a folder with subfolders. */
export type LaunchTarget = { folder: string; sub?: string };

/**
 * What a form starts from: a new task, or the one being edited. Its place is `saved` (what is
 * edited: chosen as it is, by hand, also when its machine is not connected or lost the folder) or
 * `remembered`; `first` proposes the first folder when there is nothing else («Nueva tarea»).
 */
export interface LaunchInit extends LaunchStart {
  /** false: the form has no name field (a task of the board is named after its card or issue). */
  named?: boolean;
  name?: string;
  prompt?: string;
  worktree?: boolean;
  base?: string;
  skipPermissions?: boolean;
  /** The agent a saved task launches, shown when editing it; missing in a new one, which follows the folder. */
  agent?: AgentId;
  /** Offers «Carpeta temporal» beside the folders, and hides the worktree fields while it is chosen: only a task of the board goes in one. */
  temp?: boolean;
}

/** What the form of an automation or a scheduled message starts from: the saved one, or nothing for a new one. */
export function launchInit(item: Partial<Automation> | ScheduledMessage = {}): LaunchInit {
  const { name, host, target, prompt, worktree, base, skipPermissions, agent } = item;
  const saved: SavedPlace | undefined = host && target ? { host, target } : undefined;
  return { name, saved, prompt, worktree, base, skipPermissions, agent };
}

/** The fields as the form saves them. */
export interface LaunchValue {
  name: string;
  host: string;
  target: LaunchTarget;
  prompt: string;
  worktree: boolean;
  base?: string;
  skipPermissions: boolean;
  agent: AgentId;
}

/**
 * The state of the launch fields, the machines and folders its `source` answers, and the value to save once they are
 * complete: `value` is for a folder (null while the temporary folder is chosen, which only a form with `temp` offers, and
 * reads `finalTarget` and `worktreeOn` instead). The place is a row of the folder list and a machine, and the target is
 * that row's on that machine. The machine proposed is worked out when a row is chosen or first shown, never as the loads change.
 */
export function useLaunchFields(init: LaunchInit, source: LaunchSource) {
  const [name, setName] = useState(init.name ?? '');
  /** What the form starts from: `init`, with what the source says when its machines arrive. */
  const [start, setStart] = useState(init);
  const saved = start.saved;
  // What is edited starts on its place before the machines are read.
  const [choice, setChoice] = useState(() => (saved ? startingChoice(savedFolders(source.hosts(), saved), { saved }, source.loadOf) : NO_CHOICE));
  const [prompt, setPrompt] = useState(init.prompt ?? '');
  const [worktree, setWorktree] = useState(init.worktree ?? false);
  /** What the base branch list shows: '' is the project's base; undefined, the list is not read. */
  const [base, setBase] = useState<string | undefined>(undefined);
  const [skip, setSkip] = useState(init.skipPermissions ?? false);
  /** The agent picked by hand, or the one a saved task has; undefined: the selector follows the folder. */
  const [picked, setPicked] = useState<AgentId | undefined>(init.agent);
  const [targets, setTargets] = useState<ExtHostTargets[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    source.targets().then(
      ({ hosts: list, start: late }) => {
        const from = { ...init, ...late };
        if (late) {
          setStart(from);
          setWorktree(from.worktree ?? false);
          setSkip(from.skipPermissions ?? false);
        }
        setTargets(list);
        setChoice(startingChoice(launchFolders(list, !!from.temp, from.saved), from, source.loadOf));
      },
      (err: Error) => {
        setFailed(true);
        source.failed(err.message);
      },
    );
  }, []);

  // Until the targets arrive, and when their request fails, the list holds only the place of what is being edited.
  const known = targets ? undefined : source.hosts();
  const rows = useMemo(() => (targets ? launchFolders(targets, !!start.temp, saved) : saved ? savedFolders(known!, saved) : []), [targets, known]);
  const row = rows.find((r) => r.key === choice.row);
  const place = placeOn(row, choice.host);
  const hostId = place?.host ?? '';
  const finalTarget: TaskTarget | undefined = place?.target;
  const isTemp = !!finalTarget && isTempTarget(finalTarget);
  // The worktree is a folder's: while the temporary one is chosen its box, name and base are hidden and nothing of them is saved.
  const worktreeOn = worktree && !isTemp;
  const folderTarget = finalTarget && !isTempTarget(finalTarget) ? finalTarget : undefined;
  // Until the owner touches the selector, it shows the agent last launched in the folder, else on the machine, else the machine's.
  // With no folder chosen there is no place: it is the agent of the machine «Nuevo espacio» would take.
  const proposer = hostId || (source.proposingMachine() ?? '');
  const agent = picked ?? source.agentProposal(proposer, finalTarget && launchPlace(finalTarget));
  const onSavedFolder = isSavedFolder(row, saved);
  const finalBase = launchBase(base, start.base, row, saved);
  const value: LaunchValue | null =
    (start.named === false || name.trim()) && hostId && folderTarget && prompt.trim()
      ? { name: name.trim(), host: hostId, target: folderTarget, prompt: prompt.trim(), worktree, base: worktree ? finalBase : undefined, skipPermissions: skip, agent }
      : null;
  const setFolder = (key: string) => setChoice((now) => chooseFolder(rows, now, key, source.loadOf));
  const setMachine = (host: string) => setChoice((now) => ({ ...now, host, byHand: true }));

  return { source, init: start, name, setName, hostId, prompt, setPrompt, worktree, worktreeOn, setWorktree, base, setBase, finalBase, onSavedFolder, skip, setSkip, agent, picked, setAgent: setPicked, targets, rows, row, place, setFolder, setMachine, finalTarget, isTemp, value, failed };
}

export type LaunchFields = ReturnType<typeof useLaunchFields>;

/** Name, folder, machine and prompt. */
export function LaunchTargetFields({ f, namePlaceholder, dictation }: { f: LaunchFields; namePlaceholder: string; dictation: DictationField }) {
  return (
    <>
      {f.init.named !== false && (
        <label class="folder-name">
          <span class="dim small">Nombre</span>
          <input class="text-input" value={f.name} placeholder={namePlaceholder} onInput={(e) => f.setName(e.currentTarget.value)} />
        </label>
      )}
      <LaunchPlaceFields f={f} />
      <PromptField label="Prompt" rows={4} value={f.prompt} onChange={f.setPrompt} dictation={dictation} />
    </>
  );
}

/** The folder, with a note on the folders the list lacks, then the machine, with its path and load. `foldersWhere` names where folders are added, to who is not in the panel. */
export function LaunchPlaceFields({ f, foldersWhere }: { f: LaunchFields; foldersWhere?: string }) {
  const folders: SelectOption[] = [
    { value: '', label: f.targets ? 'Elige una carpeta…' : f.failed ? 'No se han podido leer las carpetas' : 'Cargando…', disabled: true },
    ...f.rows.map((r) => ({ value: r.key, label: r.label, detail: r.detail, group: r.group })),
  ];
  const machines: SelectOption[] = f.row
    ? f.row.places.map((p) => ({ value: p.host, ...machineOption(p.hostName, p.connected, f.source.loadOf(p.host)) }))
    : [{ value: '', label: 'Elige primero la carpeta', disabled: true }];
  return (
    <>
      <label class="folder-name">
        <span class="dim small">Carpeta</span>
        <Select class="text-input" name="Carpeta" value={f.row?.key ?? ''} options={folders} onChange={f.setFolder} />
      </label>
      {f.targets &&
        folderNotes(f.targets, foldersWhere).map((note) => (
          <p key={note} class="settings-state small">
            {note}
          </p>
        ))}
      <div class="folder-name">
        <label class="folder-name">
          <span class="dim small">Máquina</span>
          <Select class="text-input" name="Máquina" value={f.hostId} options={machines} disabled={!f.row} onChange={f.setMachine} />
        </label>
        {f.place?.path && <p class="launch-path dim small">{f.place.path}</p>}
        {/* The closed drop-down colours its count but cannot say what it means: the chosen machine's is said again here. */}
        <p class="machine-load-line small" aria-live="polite">
          {f.place && <MachineLoad source={f.source} host={f.place.host} />}
        </p>
      </div>
    </>
  );
}

/** The new worktree box and, while it is checked, the worktree's name and its base branch. */
export function LaunchWorktreeFields({
  f,
  label,
  name,
  remembered,
  projectOption,
}: {
  f: LaunchFields;
  label: ComponentChildren;
  /** The field that names the worktree, in the forms that let the owner name it. */
  name?: ComponentChildren;
  /** The base branch proposed, while origin has it, and on the folder it was saved for also when not (see BaseBranchSelect). */
  remembered?: string;
  projectOption?: boolean;
}) {
  return (
    <>
      {!f.isTemp && (
        <label class="kb-check">
          <input type="checkbox" checked={f.worktree} onChange={(e) => f.setWorktree(e.currentTarget.checked)} />
          {label}
        </label>
      )}
      {f.worktreeOn && name}
      {f.worktreeOn && <BaseBranchSelect source={f.source} hostId={f.hostId} target={f.finalTarget} remembered={remembered} value={f.base} onChange={f.setBase} projectOption={projectOption} saved={f.onSavedFolder} />}
    </>
  );
}

/** «Saltarse los permisos», or as `label` words it. */
export function LaunchSkipPermissions({ f, label = 'Saltarse los permisos' }: { f: LaunchFields; label?: string }) {
  return (
    <label class="kb-check">
      <input type="checkbox" checked={f.skip} onChange={(e) => f.setSkip(e.currentTarget.checked)} />
      {label}
    </label>
  );
}

/**
 * New worktree (with its base branch), the agent and skipping permissions; `worktreeLabel` says what the
 * worktree box does, and `worktreeName`, shown while it is checked, lets the form name it.
 */
export function LaunchOptionFields({ f, worktreeLabel, worktreeName }: { f: LaunchFields; worktreeLabel: ComponentChildren; worktreeName?: ComponentChildren }) {
  return (
    <>
      <LaunchWorktreeFields f={f} label={worktreeLabel} name={worktreeName} remembered={f.init.base} projectOption />
      <div class="launch-choices">
        <AgentPicker value={f.agent} onChange={f.setAgent} />
        <LaunchSkipPermissions f={f} />
      </div>
    </>
  );
}
