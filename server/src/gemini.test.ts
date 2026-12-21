import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  parseAgentQuota,
  parseGeminiQuota,
  geminiEmail,
  parseGeminiToken,
  parseGeminiUsage,
  shownBucketUse,
} from '../../shared/gemini.js';

// Real answers of agy 1.6.1, with the email and the tokens replaced by fake ones.
const fixture = (name: string) => readFileSync(join(import.meta.dirname, 'fixtures', name), 'utf8');
const usageText = () => fixture('agy-usage.json');
const usageJson = () => JSON.parse(usageText());

const G5_RESET = 1797832394; // 2026-12-21T05:53:14Z
const GW_RESET = 1798328321; // 2026-12-26T23:38:41Z

test("agy's /usage answer gives the four buckets as whole percentages used, with their resets in epoch seconds", () => {
  const r = parseGeminiUsage(usageText());
  assert.deepEqual(r, {
    kind: 'ok',
    buckets: {
      g5: { used: 0, reset: G5_RESET },
      gw: { used: 1, reset: GW_RESET },
      // An unused bucket comes without a reset time: 0, unknown.
      t5: { used: 0, reset: 0 },
      tw: { used: 0, reset: 0 },
    },
  });
});

test('a used percentage is rounded to the nearest whole one', () => {
  const answer = usageJson();
  const [gw, g5] = answer.command.data.groups[0].buckets;
  gw.remaining_fraction = 0.2;
  g5.remaining_fraction = 0.005;
  const r = parseGeminiUsage(JSON.stringify(answer));
  assert.ok(r.kind === 'ok');
  assert.equal(r.buckets.gw?.used, 80);
  assert.equal(r.buckets.g5?.used, 100);
});

test('a group or a bucket agy does not give leaves that bucket out of the reading', () => {
  const noGroup = usageJson();
  noGroup.command.data.groups.pop();
  const a = parseGeminiUsage(JSON.stringify(noGroup));
  assert.ok(a.kind === 'ok');
  assert.deepEqual(Object.keys(a.buckets).sort(), ['g5', 'gw']);

  const noBucket = usageJson();
  noBucket.command.data.groups[0].buckets = noBucket.command.data.groups[0].buckets.filter((b: { id: string }) => b.id !== 'gemini-5h');
  const b = parseGeminiUsage(JSON.stringify(noBucket));
  assert.ok(b.kind === 'ok');
  assert.deepEqual(Object.keys(b.buckets).sort(), ['gw', 't5', 'tw']);

  const noFraction = usageJson();
  delete noFraction.command.data.groups[1].buckets[0].remaining_fraction;
  const c = parseGeminiUsage(JSON.stringify(noFraction));
  assert.ok(c.kind === 'ok');
  assert.equal(c.buckets.tw, undefined);
});

test('an answer with no bucket at all is an error, not an empty reading', () => {
  const answer = usageJson();
  answer.command.data.groups = [];
  const r = parseGeminiUsage(JSON.stringify(answer));
  assert.equal(r.kind, 'error');
});

test('a status other than SUCCESS is an error that carries what agy said', () => {
  const r = parseGeminiUsage(JSON.stringify({ status: 'ERROR', error: 'the quota service is down' }));
  assert.deepEqual(r, { kind: 'error', message: 'the quota service is down' });
  const noReason = parseGeminiUsage(JSON.stringify({ status: 'TIMEOUT' }));
  assert.equal(noReason.kind, 'error');
  // Buckets in an answer that did not succeed are not trusted.
  const withBuckets = parseGeminiUsage(JSON.stringify({ ...usageJson(), status: 'ERROR' }));
  assert.equal(withBuckets.kind, 'error');
});

test('an authentication error is told apart, so the account can be marked as needing a new login', () => {
  const inError = parseGeminiUsage(JSON.stringify({ status: 'ERROR', error: 'Authentication required: sign in with agy login' }));
  assert.equal(inError.kind, 'auth');
  const inResponse = parseGeminiUsage(JSON.stringify({ status: 'ERROR', response: 'Error: not authenticated. Please sign in.' }));
  assert.equal(inResponse.kind, 'auth');
  // agy may answer SUCCESS with the refusal as its text and no quota.
  const success = parseGeminiUsage(JSON.stringify({ status: 'SUCCESS', response: 'Authentication required', command: { name: 'usage' } }));
  assert.equal(success.kind, 'auth');
});

test('output that is not JSON is an error', () => {
  assert.equal(parseGeminiUsage('Segmentation fault').kind, 'error');
  assert.equal(parseGeminiUsage('').kind, 'error');
  assert.equal(parseGeminiUsage('[1, 2]').kind, 'error');
});

const NOW = 1797814000;

test("the statusline's quota gives the same buckets: the reset time wins, else the seconds left from now", () => {
  const { quota } = JSON.parse(fixture('agy-statusline.json'));
  assert.deepEqual(parseGeminiQuota(quota, NOW), {
    g5: { used: 2, reset: 1797814394 }, // 2026-12-21T00:53:14Z
    gw: { used: 2, reset: GW_RESET },
    t5: { used: 0, reset: 0 },
    tw: { used: 0, reset: 0 },
  });
  const onlySeconds = parseGeminiQuota({ 'gemini-5h': { remaining_fraction: 0.5, reset_in_seconds: 600 } }, NOW);
  assert.deepEqual(onlySeconds, { g5: { used: 50, reset: NOW + 600 } });
});

test('a statusline without a quota gives no bucket', () => {
  assert.deepEqual(parseGeminiQuota(undefined, NOW), {});
  assert.deepEqual(parseGeminiQuota('x', NOW), {});
  assert.deepEqual(parseGeminiQuota({ 'unknown-bucket': { remaining_fraction: 0.5 } }, NOW), {});
});

test("agy's token document gives its email and is kept exactly as agy wrote it", () => {
  const text = fixture('agy-token.json');
  const r = parseGeminiToken(text);
  assert.ok(r.ok);
  assert.equal(r.email, 'ana@example.com');
  assert.equal(r.document, text);
});

test("agy's token email is read in lower case, as the hub keeps accounts, whatever capitals Google wrote", () => {
  const doc = JSON.parse(fixture('agy-token.json'));
  doc.id_token_email = '  Ana.Perez@Example.COM ';
  const r = parseGeminiToken(JSON.stringify(doc));
  assert.ok(r.ok);
  assert.equal(r.email, 'ana.perez@example.com');
  assert.equal(geminiEmail(' Ana.Perez@Example.COM '), 'ana.perez@example.com');
});

test('a token document without an email, without a refresh token or not JSON is refused', () => {
  const doc = JSON.parse(fixture('agy-token.json'));
  const without = (change: (d: typeof doc) => void) => {
    const d = structuredClone(doc);
    change(d);
    return parseGeminiToken(JSON.stringify(d));
  };
  assert.equal(without((d) => delete d.id_token_email).ok, false);
  assert.equal(without((d) => (d.id_token_email = '')).ok, false);
  assert.equal(without((d) => delete d.token.refresh_token).ok, false);
  assert.equal(without((d) => (d.token.refresh_token = '')).ok, false);
  assert.equal(without((d) => delete d.token).ok, false);
  assert.equal(parseGeminiToken('not json').ok, false);
  assert.equal(parseGeminiToken('[]').ok, false);
  assert.equal(parseGeminiToken('').ok, false);
});

const ANA = 'ana@example.com';
const BEA = 'bea@example.com';

test('@agent_quota gives one reading per email, with the uses and resets of the four buckets', () => {
  const option = `${ANA} 1797814000 2 1797814394 2 1798328321 0 0 0 0;${BEA} 1797813000 90 1797820000 40 1798300000 5 1797819000 6 1798301000`;
  assert.deepEqual(parseAgentQuota(option), [
    { email: ANA, updatedAt: 1797814000, buckets: { g5: { used: 2, reset: 1797814394 }, gw: { used: 2, reset: 1798328321 }, t5: { used: 0, reset: 0 }, tw: { used: 0, reset: 0 } } },
    { email: BEA, updatedAt: 1797813000, buckets: { g5: { used: 90, reset: 1797820000 }, gw: { used: 40, reset: 1798300000 }, t5: { used: 5, reset: 1797819000 }, tw: { used: 6, reset: 1798301000 } } },
  ]);
});

test('a malformed @agent_quota entry is skipped and the others still read', () => {
  const good = `${ANA} 1797814000 2 1797814394 2 1798328321 0 0 0 0`;
  const option = [
    'garbage',
    `${BEA} 1797814000 2 1797814394`, // too few fields
    `not-an-email 1797814000 2 1797814394 2 1798328321 0 0 0 0`,
    `${BEA} soon 2 1797814394 2 1798328321 0 0 0 0`, // updated is not a time
    `${BEA} 1797814000 150 1797814394 2 1798328321 0 0 0 0`, // use over 100
    `${BEA} 1797814000 2 -5 2 1798328321 0 0 0 0`, // negative reset
    '',
    good,
  ].join(';');
  assert.deepEqual(
    parseAgentQuota(option).map((r) => r.email),
    [ANA],
  );
  assert.deepEqual(parseAgentQuota(''), []);
  assert.deepEqual(parseAgentQuota('  '), []);
});

test('an @agent_quota entry ends with the plan, which may have spaces; «-» and no field at all are no plan', () => {
  const option = `${ANA} 1797814000 2 1797814394 2 1798328321 0 0 0 0 Google AI Pro;${BEA} 1797813000 90 1797820000 40 1798300000 5 1797819000 6 1798301000 -;trabajo@example.com 1797812000 1 0 1 0 1 0 1 0`;
  assert.deepEqual(
    parseAgentQuota(option).map((r) => [r.email, r.plan]),
    [[ANA, 'Google AI Pro'], [BEA, undefined], ['trabajo@example.com', undefined]],
  );
  // The plan travels with its reading: the freshest entry of an email gives it.
  assert.equal(parseAgentQuota(`${ANA} 1000 1 0 1 0 1 0 1 0 Google AI Pro;${ANA} 2000 1 0 1 0 1 0 1 0 Google AI Ultra`)[0].plan, 'Google AI Ultra');
});

test('when an email appears twice in @agent_quota, its freshest reading is the one kept', () => {
  const option = `${ANA} 1797814000 10 0 0 0 0 0 0 0;${ANA} 1797815000 20 0 0 0 0 0 0 0;${ANA} 1797813000 30 0 0 0 0 0 0 0`;
  const r = parseAgentQuota(option);
  assert.equal(r.length, 1);
  assert.equal(r[0].updatedAt, 1797815000);
  assert.equal(r[0].buckets.g5?.used, 20);
});

test('a bucket the kit wrote as «-» comes back absent, the others keep use and reset', () => {
  // The kit writes a bucket agy did not report as «- 0». This entry has no plan field, which the kit always
  // writes («-» when agy gives none): the parser still takes an entry that ends after the ten fields.
  assert.deepEqual(parseAgentQuota(`${ANA} 1797814000 7 1797814394 - 0 - 0 3 0`), [
    { email: ANA, updatedAt: 1797814000, buckets: { g5: { used: 7, reset: 1797814394 }, tw: { used: 3, reset: 0 } } },
  ]);
});

test('@agent_quota as the kit writes it, with and without the plan, reads as the readings it holds', () => {
  const option = `${ANA} 1797814000 2 1797814394 2 1798328321 0 0 0 0 Google AI Pro;${BEA} 1797813000 90 1797820000 40 1798300000 5 1797819000 6 1798301000 -`;
  assert.deepEqual(parseAgentQuota(option), [
    { email: ANA, updatedAt: 1797814000, plan: 'Google AI Pro', buckets: { g5: { used: 2, reset: 1797814394 }, gw: { used: 2, reset: 1798328321 }, t5: { used: 0, reset: 0 }, tw: { used: 0, reset: 0 } } },
    { email: BEA, updatedAt: 1797813000, buckets: { g5: { used: 90, reset: 1797820000 }, gw: { used: 40, reset: 1798300000 }, t5: { used: 5, reset: 1797819000 }, tw: { used: 6, reset: 1798301000 } } },
  ]);
});

test('a bucket shows 0 % once its reset time has passed, and its use before', () => {
  assert.equal(shownBucketUse({ used: 80, reset: NOW + 60 }, NOW), 80);
  assert.equal(shownBucketUse({ used: 80, reset: NOW }, NOW), 0);
  assert.equal(shownBucketUse({ used: 80, reset: NOW - 1 }, NOW), 0);
  // A reset of 0 is unknown: the use stays.
  assert.equal(shownBucketUse({ used: 80, reset: 0 }, NOW), 80);
  // No reading: nothing to show.
  assert.equal(shownBucketUse(undefined, NOW), undefined);
});
