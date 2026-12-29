// What the launch fields (components/LaunchFields.tsx, BaseBranch.tsx, MachineLoad.tsx) ask of
// whoever shows them: the panel answers from its own session (panelLaunchSource.ts), and the page
// other programs show in a frame, which has none, from what their messages bring. Types only, so
// that reaching it brings nothing of either.

import type { AgentId } from '../../shared/agents';
import type { LaunchPlace } from '../../shared/launch-agents';
import type { LaunchStart, LoadOf } from '../../shared/launch-choices';
import type { BranchList, ExtHostTargets, ExtLaunchTarget, ExtTargets } from '../../shared/types';

/** What a form starts from, where only the answer with the machines says it. */
export interface LateStart extends LaunchStart {
  temp?: boolean;
  worktree?: boolean;
  skipPermissions?: boolean;
}

export interface LaunchSource {
  /** The machines with their folders, and `start` from a source that learns with them what the form starts from. */
  targets(): Promise<ExtTargets & { start?: LateStart }>;
  /** The branches of `origin` of a target's repository. */
  branches(host: string, target: ExtLaunchTarget): Promise<BranchList>;
  /** A machine's tasks in course against its limit, or undefined where it is not known. */
  loadOf: LoadOf;
  /** The machines known before `targets` answers, to show the place of what is being edited. */
  hosts(): readonly Pick<ExtHostTargets, 'id' | 'name' | 'status'>[];
  /** The agent proposed for a folder of a machine, or for the machine alone. */
  agentProposal(host: string, place?: LaunchPlace): AgentId;
  /** The machine whose agent is proposed while no folder is chosen. */
  proposingMachine(): string | undefined;
  /** `targets` could not be read. */
  failed(message: string): void;
}
