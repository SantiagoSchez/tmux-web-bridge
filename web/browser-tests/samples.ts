// What the test client answers with: a hub with several machines, one out of reach and one over its
// limit, folders that several machines have, folders with subfolders, long names and many branches.

import type { BranchList, ExtHostTargets, ExtTargets, SavedFolder, TaskAddResult, TaskRequest } from '../../shared/types';

const folder = (path: string, children?: string[]): SavedFolder & { missing: boolean; children: string[] } => ({
  name: path.slice(path.lastIndexOf('/') + 1),
  path,
  ...(children && { subfolders: true }),
  missing: false,
  children: children ?? [],
});

const LONG = '/home/dev/quarterly-reporting-dashboard-for-the-finance-department-v2';

export const HOSTS: ExtHostTargets[] = [
  {
    id: 'linux-box',
    name: 'linux-box',
    status: 'ok',
    agent: 'claude',
    running: 3,
    limit: 10,
    spaces: [],
    folders: [folder('/home/dev/shop'), folder('/home/dev/blog'), folder('/home/dev/clients', ['acme-web', 'globex-api']), folder(LONG)],
  },
  { id: 'mac', name: 'mac', status: 'ok', agent: 'claude', running: 2, limit: 4, spaces: [], folders: [folder('/Users/dev/shop'), folder('/Users/dev/notes')] },
  { id: 'studio', name: 'studio-workstation-in-the-back-room', status: 'ok', agent: 'agy', running: 12, limit: 10, spaces: [], folders: [folder('/srv/api')] },
  { id: 'old-nas', name: 'old-nas', status: 'error', error: 'Sin conexión', spaces: [] },
];

export const TARGETS: ExtTargets = { hosts: HOSTS, tempTasks: true, agents: ['claude', 'agy', 'copilot'] };

/** What a hub with dictation on adds to the answer for a read and write token. */
export const DICTATION = { permit: 'Zm9ydHktdGhyZWUtY2hhcmFjdGVycy1vZi1wZXJtaXQ', button: 'toggle', shortcut: 'ctrl+shift+Space' } as const;

/** What a hub from before the queue per machine and the other agents answers. */
export const OLDER_TARGETS: ExtTargets = { hosts: HOSTS.map(({ agent: _, running: __, limit: ___, ...host }) => host) };

export const BRANCHES: BranchList = {
  repo: true,
  base: 'master',
  branches: ['develop', 'master', 'release/2.0', ...Array.from({ length: 30 }, (_, i) => `feature/${100 + i}-something-long-enough-to-need-the-whole-row`)],
};

/** The hub's answer to a task added to the queue. */
export const queued = (request: Partial<TaskRequest>): TaskAddResult => ({
  task: { id: 't1', column: 'inbox', warnings: [], ...request } as unknown as TaskAddResult['task'],
  place: 2,
});
