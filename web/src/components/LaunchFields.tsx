import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { AgentId } from '../../../shared/agents';
import { isTempTarget, machineOption } from '../../../shared/board';
import { launchPlace } from '../../../shared/launch-agents';
import { folderChoices, targetKey } from '../../../shared/launch-choices';
import type { ExtHostTargets, ExtTargets, TaskTarget } from '../../../shared/types';
import { api } from '../api';
import { agentProposal } from '../launchAgent';
import { toast } from '../state';
import { loadOf } from '../taskBoard';
import { AgentPicker } from './AgentPicker';
import { BaseBranchSelect } from './BaseBranch';
import { MachineLoad } from './MachineLoad';
import { Select, type SelectOption } from './Select';

// The fields of a task the hub launches on its own later (an automation, a scheduled
// message, a task of the «Tareas» board): its name, machine, folder and prompt, and its
// options (the agent, new worktree, its base branch, skipping permissions). Each form puts its own
// «when» between the two groups.

/** Where the task opens: an added folder, or `sub`, one inside a folder with subfolders. */
export type LaunchTarget = { folder: string; sub?: string };

/** What a form starts from: a new task, or the one being edited. */
export interface LaunchInit {
  /** false: the form has no name field (a task of the board is named after its card or issue). */
  named?: boolean;
  name?: string;
  host?: string;
  /** The temporary folder only where `temp` is set. */
  target?: TaskTarget;
  prompt?: string;
  worktree?: boolean;
  base?: string;
  skipPermissions?: boolean;
  /** The agent a saved task launches, shown when editing it; missing in a new one, which follows the folder. */
  agent?: AgentId;
  /** false: a folder the machine no longer offers is not kept (a remembered choice, not a saved task). */
  keepTarget?: boolean;
  /** Offers «Carpeta temporal» beside the folders, and hides the worktree fields while it is chosen: only a task of the board goes in one. */
  temp?: boolean;
  /** Only connected machines can be chosen, and a remembered one is offered only while connected. */
  connectedOnly?: boolean;
  /** With no folder chosen, or with one the machine no longer offers, its first folder is (else the temporary one). */
  proposeFirst?: boolean;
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
 * The state of the launch fields, the machines and folders read from /api/targets, and the value to save once they are
 * complete: `value` is for a folder (null while the temporary folder is chosen, which only a form with `temp` offers, and
 * reads `finalTarget` and `worktreeOn` instead).
 */
export function useLaunchFields(init: LaunchInit) {
  const [name, setName] = useState(init.name ?? '');
  const [hostId, setHostId] = useState(init.host ?? '');
  const [target, setTarget] = useState(init.target ? targetKey(init.target) : '');
  const [prompt, setPrompt] = useState(init.prompt ?? '');
  const [worktree, setWorktree] = useState(init.worktree ?? false);
  /** '' is the project's base; undefined, the list is not read (the saved one is kept). */
  const [base, setBase] = useState<string | undefined>(undefined);
  const [skip, setSkip] = useState(init.skipPermissions ?? false);
  /** The agent picked by hand, or the one a saved task has; undefined: the selector follows the folder. */
  const [picked, setPicked] = useState<AgentId | undefined>(init.agent);
  const [targets, setTargets] = useState<ExtHostTargets[] | null>(null);

  useEffect(() => {
    api<ExtTargets>('/api/targets').then(
      ({ hosts: list }) => {
        setTargets(list);
        const first = list.find((h) => h.status === 'ok')?.id ?? (init.connectedOnly ? '' : (list[0]?.id ?? ''));
        if (!hostId) setHostId(first);
        else if (init.connectedOnly && !list.some((h) => h.id === hostId && h.status === 'ok')) {
          setHostId(first);
          setTarget('');
        }
      },
      (err: Error) => toast(err.message, 'error'),
    );
  }, []);

  const host = targets?.find((h) => h.id === hostId);
  const choices = useMemo(() => folderChoices(host, !!init.temp), [host]);
  const chosen = choices.find((c) => c.key === target);
  // A task kept with a folder this machine no longer offers still saves with it.
  const keptTarget = init.keepTarget !== false && !chosen && init.target && target === targetKey(init.target) && hostId === init.host ? init.target : undefined;
  const finalTarget: TaskTarget | undefined = chosen?.target ?? keptTarget;
  const isTemp = !!finalTarget && isTempTarget(finalTarget);
  useEffect(() => {
    if (!init.proposeFirst || chosen || !choices.length) return;
    setTarget((choices.find((c) => !isTempTarget(c.target)) ?? choices[0]!).key);
  }, [choices, target]);
  // The worktree is a folder's: while the temporary one is chosen its box, name and base are hidden and nothing of them is saved.
  const worktreeOn = worktree && !isTemp;
  const folderTarget = finalTarget && !isTempTarget(finalTarget) ? finalTarget : undefined;
  // Until the owner touches the selector, it shows the agent last launched in the folder, else on the machine, else the machine's.
  const agent = picked ?? agentProposal(hostId, finalTarget && launchPlace(finalTarget));
  const value: LaunchValue | null =
    (init.named === false || name.trim()) && hostId && folderTarget && prompt.trim()
      ? { name: name.trim(), host: hostId, target: folderTarget, prompt: prompt.trim(), worktree, base: worktree ? (base === undefined ? init.base : base || undefined) : undefined, skipPermissions: skip, agent }
      : null;

  return { init, name, setName, hostId, setHostId, target, setTarget, prompt, setPrompt, worktree, worktreeOn, setWorktree, base, setBase, skip, setSkip, agent, picked, setAgent: setPicked, targets, host, choices, keptTarget, finalTarget, isTemp, value };
}

export type LaunchFields = ReturnType<typeof useLaunchFields>;

/** Name, machine, folder and prompt. */
export function LaunchTargetFields({ f, namePlaceholder }: { f: LaunchFields; namePlaceholder: string }) {
  return (
    <>
      {f.init.named !== false && (
        <label class="folder-name">
          <span class="dim small">Nombre</span>
          <input class="text-input" value={f.name} placeholder={namePlaceholder} onInput={(e) => f.setName(e.currentTarget.value)} />
        </label>
      )}
      <LaunchPlaceFields f={f} />
      <label class="folder-name">
        <span class="dim small">Prompt</span>
        <textarea class="text-input" rows={4} value={f.prompt} onInput={(e) => f.setPrompt(e.currentTarget.value)} />
      </label>
    </>
  );
}

/** Machine and folder, with a note on a machine that has no folders. */
export function LaunchPlaceFields({ f }: { f: LaunchFields }) {
  const groups = [...new Set(f.choices.map((c) => c.group))];
  const machines: SelectOption[] = [
    ...(f.targets && !f.hostId ? [{ value: '', label: 'Ninguna máquina conectada' }] : []),
    ...(f.targets ?? []).map((h) => ({ value: h.id, label: machineOption(h.name, h.status === 'ok', loadOf(h.id)), disabled: f.init.connectedOnly && h.status !== 'ok' })),
  ];
  const folders: SelectOption[] = [
    { value: '', label: f.targets ? 'Elige una carpeta…' : 'Cargando…', disabled: true },
    ...(f.keptTarget ? [{ value: f.target, label: isTempTarget(f.keptTarget) ? 'Carpeta temporal' : (f.keptTarget.sub ?? f.keptTarget.folder) }] : []),
    ...groups.flatMap((g) => f.choices.filter((c) => c.group === g).map((c) => ({ value: c.key, label: c.label, group: g }))),
  ];
  return (
    <>
      <div class="folder-name">
        <label class="folder-name">
          <span class="dim small">Máquina</span>
          <Select
            class="text-input"
            value={f.hostId}
            options={machines}
            onChange={(v) => {
              f.setHostId(v);
              f.setTarget('');
            }}
          />
        </label>
        {/* A list's options cannot be coloured everywhere: the chosen machine's count is said again here. */}
        <p class="machine-load-line small" aria-live="polite">
          {f.host && <MachineLoad host={f.host.id} />}
        </p>
      </div>
      <label class="folder-name">
        <span class="dim small">Carpeta</span>
        <Select class="text-input" value={f.target} options={folders} onChange={f.setTarget} />
      </label>
      {f.host && f.host.status === 'ok' && !f.choices.some((c) => !isTempTarget(c.target)) && <p class="settings-state small">Esta máquina no tiene carpetas en Ajustes › Carpetas.</p>}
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
  /** The base branch proposed, while origin has it (see BaseBranchSelect). */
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
      {f.worktreeOn && <BaseBranchSelect hostId={f.hostId} target={f.finalTarget} remembered={remembered} value={f.base} onChange={f.setBase} projectOption={projectOption} />}
    </>
  );
}

/** «Saltarse los permisos». */
export function LaunchSkipPermissions({ f }: { f: LaunchFields }) {
  return (
    <label class="kb-check">
      <input type="checkbox" checked={f.skip} onChange={(e) => f.setSkip(e.currentTarget.checked)} />
      Saltarse los permisos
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
