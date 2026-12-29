// Where a launch asked in a space says it: the card that waits for the owner and the task of the board.

import type { AgentLaunch, BoardTask } from '../../shared/types';
import { expect, machine, space, test, win, type Fleet } from './panel';

const mac = machine('mac', 200, [space('$1', 'api', 1, [win('@1', 1, 'endpoints', { agent: 'claude', state: 'busy' })])]);
const fleet = (more: Partial<Fleet>): Fleet => ({ hosts: [mac], order: [['mac', 'api']], ...more });

const launch = (asked: { space?: string }): AgentLaunch => ({
  id: 1,
  at: Date.now(),
  from: { host: 'mac', hostName: 'mac', window: '@1', pane: '%1', space: 'api', windowName: 'endpoints', agent: 'claude', serverPid: 200 },
  host: 'mac',
  hostName: 'mac',
  folder: 'payments',
  target: { folder: '/srv/payments' },
  title: 'Add the refunds',
  prompt: 'Add the refunds.',
  agent: 'claude',
  status: 'pending',
  ...asked,
});

const waiting = (asked: { space?: string }): BoardTask => ({
  id: 'refunds',
  origin: { kind: 'own', title: 'Add the refunds' },
  host: 'mac',
  target: { folder: '/srv/payments' },
  prompt: '',
  skipPermissions: false,
  agent: 'claude',
  column: 'inbox',
  addedAt: 1,
  warnings: [],
  ...asked,
});

test('says the space of a waiting launch between its machine and its folder', async ({ panel }) => {
  await panel.open(fleet({ launches: [launch({ space: 'shop' })] }));
  const card = panel.page.locator('.agent-card');

  await expect(card.locator('dt')).toHaveText(['De', 'Máquina', 'Espacio', 'Carpeta', 'Agente']);
  await expect(card.locator('dt:text-is("Espacio") + dd')).toHaveText('shop');
});

test('has no line for the space of a launch that names none', async ({ panel }) => {
  await panel.open(fleet({ launches: [launch({})] }));

  await expect(panel.page.locator('.agent-card dt')).toHaveText(['De', 'Máquina', 'Carpeta', 'Agente']);
});

test('says on the board the space a waiting task will open in, on its card and in its detail', async ({ panel }) => {
  await panel.open(fleet({ tasks: [waiting({ space: 'shop' })] }));
  await panel.page.evaluate(() => (location.hash = '#/tasks'));
  const card = panel.page.locator('[data-task="refunds"]');
  await expect(card).toContainText('Espacio «shop»');

  await card.locator('.tb-card-hit').click();

  await expect(panel.page.locator('.tb-places')).toContainText('Espacio «shop»');
});

test('has no line for the space of a waiting task that names none', async ({ panel }) => {
  await panel.open(fleet({ tasks: [waiting({})] }));
  await panel.page.evaluate(() => (location.hash = '#/tasks'));
  const card = panel.page.locator('[data-task="refunds"]');
  await expect(card).toContainText('payments');

  await card.locator('.tb-card-hit').click();

  await expect(panel.page.locator('.tb-places')).not.toContainText('Espacio');
  await expect(card).not.toContainText('Espacio');
});
