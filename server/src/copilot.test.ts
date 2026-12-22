import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { copilotMeters, copilotPlanName, copilotWarnings, creditsAsDollars, parseCopilotUsage, type CopilotUsage } from '../../shared/copilot.js';
import type { PushPayload } from '../../shared/types.js';
import { CopilotUsageWatch } from './copilot-usage.js';
import type { HostMonitor } from './host.js';

/** An answer of copilot_internal/user, trimmed to what is read, as GitHub gave it for a plan past its included credits. */
function answer(premium: Record<string, unknown>, extra: Record<string, unknown> = {}): string {
  return JSON.stringify({
    login: 'dev-user',
    copilot_plan: 'individual_max',
    quota_reset_date: '2027-01-01',
    quota_reset_date_utc: '2027-01-01T00:00:00.000Z',
    quota_snapshots: {
      chat: { unlimited: true, entitlement: 0, credits_used: 0 },
      premium_interactions: { entitlement: 20000, credits_used: 31365, overage_entitlement: 19900, overage_permitted: true, remaining: -11366, unlimited: false, ...premium },
    },
    ...extra,
  });
}

const RESET = Date.parse('2027-01-01T00:00:00Z') / 1000;

test('the usage of the month: included credits, those used, the additional budget and the reset', () => {
  assert.deepEqual(parseCopilotUsage(answer({})), {
    kind: 'ok',
    login: 'dev-user',
    usage: { plan: 'individual_max', entitlement: 20000, used: 31365, budget: 19900, unlimited: false, resetsAt: RESET },
  });
  // No additional usage allowed: no budget.
  const strict = parseCopilotUsage(answer({ credits_used: 1200, overage_permitted: false, overage_entitlement: 0 }));
  assert.equal(strict.kind === 'ok' && strict.usage.budget, 0);
  // Without credits_used, what remains says it.
  const older = parseCopilotUsage(answer({ credits_used: undefined, remaining: 500 }));
  assert.equal(older.kind === 'ok' && older.usage.used, 19500);
  // Only the date of the reset: midnight UTC.
  const dateOnly = parseCopilotUsage(answer({}, { quota_reset_date_utc: undefined }));
  assert.equal(dateOnly.kind === 'ok' && dateOnly.usage.resetsAt, RESET);
});

test('a machine with nothing to ask with is no error; a refusal or an answer without the usage is one', () => {
  for (const why of ['no-copilot', 'no-tools', 'no-login']) assert.deepEqual(parseCopilotUsage(`{"twb":"${why}"}\n`), { kind: 'none' });
  assert.deepEqual(parseCopilotUsage('{"message":"Bad credentials","status":"401"}'), { kind: 'error', message: 'GitHub: Bad credentials' });
  assert.equal(parseCopilotUsage('{"login":"dev-user","quota_snapshots":{}}').kind, 'error');
  assert.equal(parseCopilotUsage('<html>').kind, 'error');
});

test('the plans by the names people give them', () => {
  assert.equal(copilotPlanName('individual_max'), 'Max');
  assert.equal(copilotPlanName('individual_pro_plus'), 'Pro+');
  assert.equal(copilotPlanName('business'), 'Business');
  assert.equal(copilotPlanName('something_new'), 'something_new');
  assert.equal(copilotPlanName(undefined), undefined);
});

const usage = (used: number, budget = 19900): CopilotUsage => ({ plan: 'individual_max', entitlement: 20000, used, budget, unlimited: false, resetsAt: RESET });

test('the meters: the included credits past 100 % once spent, and the additional usage over the budget, in dollars', () => {
  assert.equal(creditsAsDollars(11366), '$113.66');
  assert.deepEqual(
    copilotMeters(usage(31365)).map((m) => [m.label, m.pct, m.detail]),
    [
      ['Mes', 157, '20.000 / 20.000 créditos'],
      ['Extra', 57, '$113.65 / $199.00'],
    ],
  );
  assert.deepEqual(copilotMeters(usage(5000)).map((m) => [m.label, m.pct]), [['Mes', 25], ['Extra', 0]]);
  // No budget: no Extra; an unlimited plan: no meter.
  assert.deepEqual(copilotMeters(usage(5000, 0)).map((m) => m.label), ['Mes']);
  assert.deepEqual(copilotMeters({ ...usage(5000), unlimited: true }), []);
});

test('the warnings of the month: most of the included credits, all of them, most of the budget', () => {
  assert.deepEqual(copilotWarnings(usage(17999)), []);
  assert.deepEqual(copilotWarnings(usage(18000)), ['included90']);
  assert.deepEqual(copilotWarnings(usage(31365)), ['included90', 'included100']);
  assert.deepEqual(copilotWarnings(usage(20000 + 17910)), ['included90', 'included100', 'extra90']);
  assert.deepEqual(copilotWarnings(usage(25000, 0)), ['included90', 'included100']);
});

/** A machine that answers the script with `out`, connected or not. */
function machine(id: string, out: () => string, status: 'ok' | 'error' = 'ok'): HostMonitor {
  return { id, name: id, snapshot: { status }, exec: { shell: async () => out() } } as unknown as HostMonitor;
}

test('the hub keeps one account per login with the machines that use it, and warns once per month and threshold, after a restart too', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'copilot-usage-'));
  try {
    let out = answer({ credits_used: 18500 });
    const sent: PushPayload[] = [];
    let clock = Date.parse('2026-12-22T12:00:00Z');
    const hosts = [machine('dev-box', () => out), machine('laptop', () => out), machine('mac', () => '{"twb":"no-copilot"}'), machine('off', () => out, 'error')];
    const make = () => new CopilotUsageWatch({ hosts: () => hosts, push: { send: async (p) => (sent.push(p), 1) }, dataDir: dir, now: () => clock });

    const watch = make();
    await watch.readDue();
    const info = watch.info();
    assert.equal(info.accounts.length, 1);
    assert.deepEqual(info.accounts[0]!.activeOn, ['dev-box', 'laptop']);
    assert.equal(info.accounts[0]!.usage?.used, 18500);
    assert.deepEqual(sent.map((p) => p.tag), ['copilot:dev-user:included90']);

    // Read again only once due; past the included credits, the next warning, once.
    out = answer({ credits_used: 20500 });
    await watch.readDue();
    assert.equal(watch.info().accounts[0]!.usage?.used, 18500);
    clock += 11 * 60_000;
    await watch.readDue();
    assert.equal(watch.info().accounts[0]!.usage?.used, 20500);
    assert.deepEqual(sent.map((p) => p.tag), ['copilot:dev-user:included90', 'copilot:dev-user:included100']);
    assert.ok(JSON.parse(readFileSync(join(dir, 'copilot-warned.json'), 'utf8')));

    // A hub started again does not repeat them.
    const again = make();
    await again.readDue();
    assert.equal(sent.length, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a machine whose reading fails keeps the account it had, with the error, and no account comes from none', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'copilot-usage-'));
  try {
    let out = answer({ credits_used: 100 });
    let clock = 0;
    const watch = new CopilotUsageWatch({ hosts: () => [machine('dev-box', () => out)], push: { send: async () => 1 }, dataDir: dir, now: () => clock });
    await watch.readDue();
    out = '{"message":"Bad credentials"}';
    clock += 11 * 60_000;
    await watch.readDue();
    const [acc] = watch.info().accounts;
    assert.equal(acc?.usage?.used, 100);
    assert.equal(acc?.usageError, 'GitHub: Bad credentials');

    const none = new CopilotUsageWatch({ hosts: () => [machine('mac', () => '{"twb":"no-login"}')], push: { send: async () => 1 }, dataDir: dir });
    await none.readDue();
    assert.deepEqual(none.info().accounts, []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
