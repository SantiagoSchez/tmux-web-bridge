import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { AgentId } from '../../../shared/agents';
import type { ExtHostTargets, ExtTargets } from '../../../shared/types';
import { api } from '../api';
import { agentProposal } from '../launchAgent';
import { toast } from '../state';
import { AgentPicker } from './AgentPicker';
import { BaseBranchSelect } from './BaseBranch';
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
  target?: LaunchTarget;
  prompt?: string;
  worktree?: boolean;
  base?: string;
  skipPermissions?: boolean;
  /** The agent a saved task launches, shown when editing it; missing in a new one, which follows the folder. */
  agent?: AgentId;
  /** false: a folder the machine no longer offers is not kept (a remembered choice, not a saved task). */
  keepTarget?: boolean;
  /** Only connected machines can be chosen, and a remembered one is offered only while connected. */
  connectedOnly?: boolean;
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

/** A folder of a machine where a task can open: an added one, or one inside an added folder with subfolders. */
interface FolderChoice {
  key: string;
  label: string;
  group: string;
  target: LaunchTarget;
}

function folderChoices(h: ExtHostTargets | undefined): FolderChoice[] {
  const out: FolderChoice[] = [];
  for (const f of h?.folders ?? []) {
    if (f.missing) continue;
    if (f.subfolders) for (const c of f.children) out.push({ key: `${f.path}\n${c}`, label: c, group: `${f.name} (carpetas)`, target: { folder: f.path, sub: c } });
    else out.push({ key: `${f.path}\n`, label: f.name, group: 'Carpetas', target: { folder: f.path } });
  }
  return out;
}

const targetKey = (t: LaunchTarget) => `${t.folder}\n${t.sub ?? ''}`;

/** The state of the launch fields, the machines and folders read from /api/targets, and the value to save once they are complete. */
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
  const choices = useMemo(() => folderChoices(host), [host]);
  const chosen = choices.find((c) => c.key === target);
  // A task kept with a folder this machine no longer offers still saves with it.
  const keptTarget = init.keepTarget !== false && !chosen && init.target && target === targetKey(init.target) && hostId === init.host ? init.target : undefined;
  const finalTarget = chosen?.target ?? keptTarget;
  // Until the owner touches the selector, it shows the agent last launched in the folder, else on the machine, else the machine's.
  const agent = picked ?? agentProposal(hostId, finalTarget);
  const value: LaunchValue | null =
    (init.named === false || name.trim()) && hostId && finalTarget && prompt.trim()
      ? { name: name.trim(), host: hostId, target: finalTarget, prompt: prompt.trim(), worktree, base: worktree ? (base === undefined ? init.base : base || undefined) : undefined, skipPermissions: skip, agent }
      : null;

  return { init, name, setName, hostId, setHostId, target, setTarget, prompt, setPrompt, worktree, setWorktree, base, setBase, skip, setSkip, agent, setAgent: setPicked, targets, host, choices, keptTarget, finalTarget, value };
}

export type LaunchFields = ReturnType<typeof useLaunchFields>;

/** Name, machine, folder and prompt. */
export function LaunchTargetFields({ f, namePlaceholder }: { f: LaunchFields; namePlaceholder: string }) {
  const groups = [...new Set(f.choices.map((c) => c.group))];
  const machines: SelectOption[] = [
    ...(f.targets && !f.hostId ? [{ value: '', label: 'Ninguna máquina conectada' }] : []),
    ...(f.targets ?? []).map((h) => ({ value: h.id, label: h.status === 'ok' ? h.name : `${h.name} (sin conexión)`, disabled: f.init.connectedOnly && h.status !== 'ok' })),
  ];
  const folders: SelectOption[] = [
    { value: '', label: f.targets ? 'Elige una carpeta…' : 'Cargando…', disabled: true },
    ...(f.keptTarget ? [{ value: f.target, label: f.keptTarget.sub ?? f.keptTarget.folder }] : []),
    ...groups.flatMap((g) => f.choices.filter((c) => c.group === g).map((c) => ({ value: c.key, label: c.label, group: g }))),
  ];
  return (
    <>
      {f.init.named !== false && (
        <label class="folder-name">
          <span class="dim small">Nombre</span>
          <input class="text-input" value={f.name} placeholder={namePlaceholder} onInput={(e) => f.setName(e.currentTarget.value)} />
        </label>
      )}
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
      <label class="folder-name">
        <span class="dim small">Carpeta</span>
        <Select class="text-input" value={f.target} options={folders} onChange={f.setTarget} />
      </label>
      {f.host && f.host.status === 'ok' && !f.choices.length && <p class="settings-state small">Esta máquina no tiene carpetas en Ajustes › Carpetas.</p>}
      <label class="folder-name">
        <span class="dim small">Prompt</span>
        <textarea class="text-input" rows={4} value={f.prompt} onInput={(e) => f.setPrompt(e.currentTarget.value)} />
      </label>
    </>
  );
}

/**
 * New worktree (with its base branch), the agent and skipping permissions; `worktreeLabel` says what the
 * worktree box does, and `worktreeName`, shown while it is checked, lets the form name it.
 */
export function LaunchOptionFields({ f, worktreeLabel, worktreeName }: { f: LaunchFields; worktreeLabel: ComponentChildren; worktreeName?: ComponentChildren }) {
  return (
    <>
      <label class="kb-check">
        <input type="checkbox" checked={f.worktree} onChange={(e) => f.setWorktree(e.currentTarget.checked)} />
        {worktreeLabel}
      </label>
      {f.worktree && worktreeName}
      {f.worktree && <BaseBranchSelect hostId={f.hostId} target={f.finalTarget} remembered={f.init.base} value={f.base} onChange={f.setBase} projectOption />}
      <div class="launch-choices">
        <AgentPicker value={f.agent} onChange={f.setAgent} />
        <label class="kb-check">
          <input type="checkbox" checked={f.skip} onChange={(e) => f.setSkip(e.currentTarget.checked)} />
          Saltarse los permisos
        </label>
      </div>
    </>
  );
}
