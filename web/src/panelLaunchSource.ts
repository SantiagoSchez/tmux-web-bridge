// The panel's side of the launch fields (launchSource.ts): its requests, the board's loads, the
// agents this device remembers and its notices.

import type { BranchList, ExtTargets } from '../../shared/types';
import { api } from './api';
import { agentProposal, proposingMachine } from './launchAgent';
import type { LaunchSource } from './launchSource';
import { hosts, toast } from './state';
import { loadOf } from './taskBoard';
import { hub } from './ws';

// Each one is called through a function of its own: none of what it reads is needed to load this module.
export const panelLaunchSource: LaunchSource = {
  targets: () => api<ExtTargets>('/api/targets'),
  // The note below the field says what failed: no toast of its own.
  branches: (host, target) => hub.action<BranchList>(host, { op: 'listBranches', target }, { quiet: true }),
  loadOf: (host) => loadOf(host),
  hosts: () => hosts.value,
  agentProposal: (host, place) => agentProposal(host, place),
  proposingMachine: () => proposingMachine(hosts.value.filter((h) => h.status === 'ok').map((h) => h.id)),
  failed: (message) => toast(message, 'error'),
};
