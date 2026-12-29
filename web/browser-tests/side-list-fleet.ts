// Two machines with a team across them: «plan» opened «tests», in its own space, and «endpoints», on
// the other machine, which opened «review».

import { card, machine, space, win, type Fleet } from './panel';

export function teamFleet(): Fleet {
  const linux = machine('linux-box', 100, [
    space('$1', 'shop', 1, [
      win('@1', 1, 'plan', { agent: 'claude', state: 'busy' }),
      win('@2', 2, 'tests', { agent: 'claude', state: 'done' }),
    ]),
    space('$2', 'docs', 3, [win('@3', 1, 'guide'), win('@4', 2, 'review', { agent: 'claude', state: 'busy' })]),
  ]);
  const mac = machine('mac', 200, [
    space('$1', 'api', 2, [win('@1', 1, 'endpoints', { agent: 'claude', state: 'question', worktree: 'payments-api' })]),
    space('$2', 'web', 4, [win('@2', 1, 'home')]),
  ]);
  return {
    hosts: [linux, mac],
    order: [
      ['linux-box', 'shop'],
      ['mac', 'api'],
      ['linux-box', 'docs'],
      ['mac', 'web'],
    ],
    tasks: [
      card('plan', linux, '@1'),
      card('tests', linux, '@2', 'plan'),
      card('endpoints', mac, '@1', 'plan'),
      card('review', linux, '@4', 'endpoints'),
    ],
  };
}
