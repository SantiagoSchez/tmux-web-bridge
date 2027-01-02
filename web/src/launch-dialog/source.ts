// The launch fields' side of the dialog (launchSource.ts): everything comes from the client's
// messages, and the machines' loads and agents come in the targets.

import { signal } from '@preact/signals';
import { defaultAgent } from '../../../shared/agents';
import { folderKey } from '../../../shared/launch';
import { TEMP_KEY } from '../../../shared/launch-choices';
import { dialogDictation, launchMemory, rememberedAgent, rememberedKey, savedPlace, type LaunchContext, type LaunchMemory } from '../../../shared/launch-dialog';
import type { BranchList, ExtHostTargets, ExtTargets } from '../../../shared/types';
import type { LateStart, LaunchSource } from '../launchSource';
import { ClientError, request } from './client';

/** What the client gave in `context`, its memory already read. */
export interface PageContext {
  item: NonNullable<LaunchContext['item']>;
  memory: LaunchMemory;
  /** The hub's dictation, which comes with the machines. */
  dictation: ExtTargets['dictation'];
}

export function pageSource(destination: boolean) {
  const context = signal<PageContext | null>(null);
  /** Why the machines could not be read. */
  const failure = signal<ClientError | null>(null);
  let hosts: ExtHostTargets[] = [];
  const host = (id: string) => hosts.find((h) => h.id === id);

  const source: LaunchSource = {
    targets: async () => {
      try {
        const data = await request<Partial<LaunchContext> | undefined>({ what: 'context' });
        const targets = data?.targets;
        if (!targets || !Array.isArray(targets.hosts)) throw new ClientError('No han llegado las máquinas.');
        hosts = targets.hosts;
        const memory = launchMemory(data.remembered);
        context.value = { item: data.item ?? {}, memory, dictation: dialogDictation(targets.dictation) };
        const { place } = memory;
        const temp = targets.tempTasks === true;
        // A destination is shown as it was saved; a task starts from the folder of the last one, on the machine with room.
        const start: LateStart = destination
          ? { temp, saved: savedPlace(place) }
          : {
              temp,
              remembered: place && { host: place.host, target: rememberedKey(place), name: place.name },
              worktree: memory.worktree,
              skipPermissions: memory.skipPermissions,
            };
        return { ...targets, start };
      } catch (err) {
        failure.value = err as ClientError;
        throw err;
      }
    },
    branches: (id, target) => request<BranchList>({ what: 'branches', host: id, target }),
    loadOf: (id) => {
      const { running, limit } = host(id) ?? {};
      return running !== undefined && limit !== undefined ? { running, limit } : undefined;
    },
    hosts: () => hosts,
    // With a machine and no folder it is the temporary one; with no machine, no folder is chosen, and it is the first connected machine's.
    agentProposal: (id, place) => {
      const kept = id ? rememberedAgent(context.peek()?.memory.agents ?? {}, id, place ? folderKey(place) : TEMP_KEY) : undefined;
      return kept ?? (host(id) ?? hosts.find((h) => h.status === 'ok' && h.agent))?.agent ?? defaultAgent.id;
    },
    proposingMachine: () => undefined,
    // Said by `failure`, which keeps the client's button.
    failed: () => {},
  };
  return { source, context, failure };
}
