// Antigravity's Google accounts (Gemini): what agy says about them, parsed. Pure functions, no
// I/O: server/src/gemini-*.ts run agy and read the machines; this module only reads their output.
// The four quota buckets have one shape (GeminiBuckets) whether they come from `agy -p /usage`,
// from agy's statusline or from the `@agent_quota` option the kit publishes from it.

import type { GeminiBucket, GeminiBuckets, GeminiWarningSettings } from './types.js';

/** The key of each quota bucket in GeminiBuckets, by the id agy gives it. */
export const GEMINI_BUCKET_KEYS = {
  'gemini-5h': 'g5',
  'gemini-weekly': 'gw',
  '3p-5h': 't5',
  '3p-weekly': 'tw',
} as const satisfies Record<string, keyof GeminiBuckets>;

/** The buckets in the order `@agent_quota` writes them. */
const ORDER = ['g5', 'gw', 't5', 'tw'] as const satisfies readonly (keyof GeminiBuckets)[];

/** 90 % of the Gemini 5-hour bucket, 95 % of the weekly one. */
export const DEFAULT_GEMINI_WARNING: GeminiWarningSettings = { fiveHour: 90, sevenDay: 95 };

const isThreshold = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 100;

/** The settings `raw` asks for, field by field: a field that is not a whole percentage from 1 to 100 keeps the one of `previous`. */
export function sanitizeGeminiWarning(raw: unknown, previous: GeminiWarningSettings): GeminiWarningSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return previous;
  const r = raw as Record<string, unknown>;
  return {
    fiveHour: isThreshold(r.fiveHour) ? r.fiveHour : previous.fiveHour,
    sevenDay: isThreshold(r.sevenDay) ? r.sevenDay : previous.sevenDay,
  };
}

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** A whole percentage used, from the fraction agy says is left. */
const usedFrom = (remaining: number): number => Math.min(100, Math.max(0, Math.round(100 - remaining * 100)));

/**
 * An agy bucket (`remaining_fraction` and a reset as `reset_time`, an ISO date, or, given `now`
 * in epoch seconds, `reset_in_seconds`); undefined without a fraction. A reset it does not give is 0.
 */
function bucketFrom(raw: unknown, now?: number): GeminiBucket | undefined {
  if (!isRecord(raw) || typeof raw.remaining_fraction !== 'number' || !Number.isFinite(raw.remaining_fraction)) return undefined;
  const at = typeof raw.reset_time === 'string' ? Date.parse(raw.reset_time) : NaN;
  const reset = Number.isFinite(at) ? Math.floor(at / 1000) : now !== undefined && typeof raw.reset_in_seconds === 'number' && Number.isFinite(raw.reset_in_seconds) ? Math.floor(now + raw.reset_in_seconds) : 0;
  return { used: usedFrom(raw.remaining_fraction), reset };
}

/**
 * What `agy -p /usage --output-format json` gave: its four buckets (`ok`, a missing group or
 * bucket is left out, never all of them), an authentication error (`auth`: the account needs a
 * new login), or any other failure (`error`: a status other than SUCCESS, output that is not
 * agy's JSON, or an answer with no bucket).
 */
export type GeminiUsageResult = { kind: 'ok'; buckets: GeminiBuckets } | { kind: 'auth'; message: string } | { kind: 'error'; message: string };

/** What agy says when it has no valid login. */
const AUTH_ERROR = /authenticat|sign[ -]?in|log[ -]?in|unauthori[sz]ed|credentials/i;

/** Parses agy's answer to `/usage` (the text of its stdout). */
export function parseGeminiUsage(text: string): GeminiUsageResult {
  let answer: unknown;
  try {
    answer = JSON.parse(text);
  } catch {
    return { kind: 'error', message: 'agy did not answer with JSON' };
  }
  if (!isRecord(answer)) return { kind: 'error', message: 'agy did not answer with JSON' };
  const said = [answer.error, answer.response].filter((v): v is string => typeof v === 'string' && v.length > 0).join(' ');
  const refusal = (fallback: string): GeminiUsageResult => (AUTH_ERROR.test(said) ? { kind: 'auth', message: said } : { kind: 'error', message: said || fallback });
  if (answer.status !== 'SUCCESS') return refusal(`agy answered ${String(answer.status)}`);

  const buckets: GeminiBuckets = {};
  const groups = isRecord(answer.command) && isRecord(answer.command.data) && Array.isArray(answer.command.data.groups) ? answer.command.data.groups : [];
  for (const group of groups) {
    for (const raw of isRecord(group) && Array.isArray(group.buckets) ? group.buckets : []) {
      const id = isRecord(raw) ? raw.id : undefined;
      const key = typeof id === 'string' && Object.hasOwn(GEMINI_BUCKET_KEYS, id) ? GEMINI_BUCKET_KEYS[id as keyof typeof GEMINI_BUCKET_KEYS] : undefined;
      const bucket = key && bucketFrom(raw);
      if (key && bucket) buckets[key] = bucket;
    }
  }
  return Object.keys(buckets).length ? { kind: 'ok', buckets } : refusal('agy gave no quota');
}

/**
 * The buckets of agy's statusline `quota` object (keyed by bucket id), as `parseGeminiUsage` gives them. A
 * reset comes from `reset_time`, else `now` (epoch seconds) plus `reset_in_seconds`, else it is 0. Anything else gives none.
 */
export function parseGeminiQuota(quota: unknown, now: number): GeminiBuckets {
  const buckets: GeminiBuckets = {};
  if (!isRecord(quota)) return buckets;
  for (const [id, key] of Object.entries(GEMINI_BUCKET_KEYS)) {
    const bucket = bucketFrom(quota[id], now);
    if (bucket) buckets[key] = bucket;
  }
  return buckets;
}

/** agy's login as a machine keeps it: the account's email, and the document exactly as agy wrote it, to write back unchanged. */
export type GeminiTokenResult = { ok: true; email: string; document: string } | { ok: false; error: string };

/** An email as the hub keys and compares Gemini accounts: trimmed, in lower case. */
export function geminiEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Reads agy's token file (`antigravity-oauth-token-unified`). Refused without an email, without a refresh token, or when it is not a JSON object. */
export function parseGeminiToken(text: string): GeminiTokenResult {
  let doc: unknown;
  try {
    doc = JSON.parse(text);
  } catch {
    return { ok: false, error: 'the token file is not JSON' };
  }
  if (!isRecord(doc)) return { ok: false, error: 'the token file is not a JSON object' };
  const email = typeof doc.id_token_email === 'string' ? geminiEmail(doc.id_token_email) : '';
  if (!email) return { ok: false, error: 'the token file has no id_token_email' };
  if (!isRecord(doc.token) || typeof doc.token.refresh_token !== 'string' || !doc.token.refresh_token) return { ok: false, error: 'the token file has no refresh token' };
  return { ok: true, email, document: text };
}

/** What a machine's statusline last read of one Gemini account's quota: `updatedAt` in epoch seconds, as `@agent_quota` holds it. */
export interface GeminiQuotaReading {
  email: string;
  updatedAt: number;
  buckets: GeminiBuckets;
  /** agy's `plan_tier` (Google AI Pro…) as that statusline reported it; absent from a kit that does not publish it, or when agy gave none. */
  plan?: string;
}

const COUNT = /^\d+$/;

/**
 * One entry of `@agent_quota`, or null when malformed: an email, the time and eight whole numbers (uses up
 * to 100), then the plan to the end of the entry, which may have spaces (`-` or none: no plan).
 */
function parseEntry(entry: string): GeminiQuotaReading | null {
  const f = entry.trim().split(/\s+/);
  if (f.length < 10 || !/^[^@\s]+@[^@\s]+$/.test(f[0]) || !COUNT.test(f[1])) return null;
  const buckets: GeminiBuckets = {};
  for (const [i, key] of ORDER.entries()) {
    const [used, reset] = [f[2 + i * 2], f[3 + i * 2]];
    if (!COUNT.test(reset)) return null;
    // A bucket agy did not report travels as «-».
    if (used === '-') continue;
    if (!COUNT.test(used) || Number(used) > 100) return null;
    buckets[key] = { used: Number(used), reset: Number(reset) };
  }
  const plan = f.slice(10).join(' ');
  return { email: f[0], updatedAt: Number(f[1]), buckets, ...(plan && plan !== '-' && { plan }) };
}

/**
 * Reads the global tmux option `@agent_quota`, which the kit's agy statusline keeps: entries
 * separated by `;`, each `<email> <updated> <g5> <g5reset> <gw> <gwreset> <t5> <t5reset> <tw> <twreset> <plan>`
 * (uses as whole percentages, times as epoch seconds, a reset of 0 unknown, a use of `-` not read, the
 * plan agy's `plan_tier` up to the end of the entry, `-` when agy gave none; an entry of a kit built
 * before the plan, with only the ten fields, has no plan). One reading per email, the freshest; a
 * malformed entry is skipped.
 */
export function parseAgentQuota(option: string): GeminiQuotaReading[] {
  const byEmail = new Map<string, GeminiQuotaReading>();
  for (const entry of option.split(';')) {
    const reading = parseEntry(entry);
    const known = reading && byEmail.get(reading.email);
    if (reading && (!known || reading.updatedAt > known.updatedAt)) byEmail.set(reading.email, reading);
  }
  return [...byEmail.values()];
}

/** The value of `@agent_quota` for `readings`: what `parseAgentQuota` reads back. The kit writes it in bash; this is its twin for tests. */
export function formatAgentQuota(readings: GeminiQuotaReading[]): string {
  return readings
    .map((r) => [r.email, r.updatedAt, ...ORDER.flatMap((key) => (r.buckets[key] ? [r.buckets[key].used, r.buckets[key].reset] : ['-', 0])), r.plan ?? '-'].join(' '))
    .join(';');
}

/**
 * A bucket's use as shown: 0 once its reset time has passed since it was read (a reset of 0 is
 * unknown and keeps the use), undefined without a reading. `now` in epoch seconds.
 */
export function shownBucketUse(bucket: GeminiBucket | undefined, now: number): number | undefined {
  if (!bucket) return undefined;
  return bucket.reset > 0 && bucket.reset <= now ? 0 : bucket.used;
}
