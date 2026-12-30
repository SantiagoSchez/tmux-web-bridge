// What the panel tells of a launch nobody was watching: the last run of an automation, in its
// settings, and a scheduled message, in «Programados».

import type { AutomationInfo, AutomationRun, ScheduledMessage } from '../../shared/types';
import { expect, machine, space, test, win, type Panel } from './panel';

const NOTICE = 'twb no ha reconocido el agente en la ventana: comprueba en ella que ha arrancado';
const AT = new Date(2026, 10, 20, 10, 0).getTime();

const hosts = [machine('linux-box', 100, [space('$1', 'shop', 1, [win('@1', 1, 'notes')])])];
const fleet = { hosts, order: [['linux-box', 'shop']] as [string, string][] };

const automation = (name: string, run: Partial<AutomationRun>): AutomationInfo => ({
  id: name,
  name,
  enabled: true,
  host: 'linux-box',
  target: { folder: '/srv/shop' },
  prompt: 'sube las dependencias',
  worktree: false,
  skipPermissions: false,
  agent: 'claude',
  schedule: { kind: 'days', time: '03:00', days: [1, 2, 3, 4, 5] },
  nextRun: null,
  runs: [{ at: AT, status: 'launched', ...run }],
});

/** Opens Ajustes › Automatizaciones with what the hub answers of them. */
async function automations(panel: Panel, list: AutomationInfo[], run?: AutomationRun): Promise<void> {
  await panel.open(fleet);
  await panel.page.route('**/api/automations', (route) => route.fulfill({ json: list }));
  if (run) await panel.page.route('**/api/automations/*/run', (route) => route.fulfill({ json: run }));
  await panel.page.getByRole('button', { name: 'Más' }).click();
  await panel.page.locator('.menu .menu-item').filter({ hasText: 'Ajustes' }).click();
  await panel.page.getByRole('tab', { name: 'Automatizaciones' }).click();
}

const lastRun = (panel: Panel, name: string) => panel.page.locator('.automation').filter({ hasText: name }).locator('.auto-run');

test('says of the last run of an automation that it is being launched, and keeps the warning of one that was', async ({ panel }) => {
  await automations(panel, [automation('Deps', { status: 'launching', manual: true }), automation('Tests', { notice: NOTICE })]);

  await expect(lastRun(panel, 'Deps')).toContainText('Lanzándose');
  await expect(lastRun(panel, 'Tests')).toContainText('Lanzada');
  await expect(lastRun(panel, 'Tests')).toContainText(NOTICE);
});

test('says the warning a run launched by hand came with', async ({ panel }) => {
  await automations(panel, [automation('Deps', {})], { at: AT, status: 'launched', manual: true, notice: NOTICE });

  await panel.page.getByRole('button', { name: 'Ejecutar ahora' }).click();

  await expect(panel.page.locator('.toast-text')).toHaveText(`«Deps» lanzada: ${NOTICE}`);
});

test('keeps the warning of a scheduled message on its row, with when it was launched', async ({ panel }) => {
  const message: ScheduledMessage = {
    id: 'm1',
    name: 'Informe',
    host: 'linux-box',
    target: { folder: '/srv/shop' },
    prompt: 'haz el informe',
    worktree: false,
    skipPermissions: false,
    agent: 'claude',
    at: AT,
    status: 'launched',
    ranAt: AT,
    notice: NOTICE,
  };
  await panel.open({ ...fleet, scheduled: [message] });

  const row = panel.page.locator('.sched-row').filter({ hasText: 'Informe' });
  await expect(row.locator('.sched-status')).toContainText('Lanzado el ');
  await expect(row.locator('.sched-status')).toContainText(NOTICE);
});
