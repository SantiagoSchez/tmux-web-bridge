// What the explorer of «Agentes» keeps on each device of what it read from Trello and GitHub:
// the boards, the repositories, and the cards or issues of each place opened. The panel keeps
// it in the browser; this module decides what a kept value is worth (whose account, how old,
// whether it still has the shape the explorer reads) and what to drop when there are too many.

import type { GitHubIssueSummary, GitHubRepo, TrelloBoard, TrelloLabel, TrelloList } from './types.js';

/** Past this age (ms) a kept value still shows, and the explorer reads it again. */
export const EXPLORER_CACHE_TTL = 60 * 60 * 1000;

/** The most boards or repositories whose cards or issues are kept; the boards and repositories themselves always are. */
export const EXPLORER_CACHE_PLACES = 30;

/** The keys of the boards and of the repositories; any other key is a place's (see placeKey). */
const LISTS = new Set(['places:trello', 'places:github']);

export interface ExplorerCacheEntry {
  /** When it was read (ms since the epoch). */
  at: number;
  /** Whose account read it: Trello's member or GitHub's login. */
  account: string;
  value: unknown[];
}

export interface ExplorerCacheData {
  /** Another version is dropped whole: its values may have another shape. */
  version: 1;
  entries: Record<string, ExplorerCacheEntry>;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const isEntry = (v: unknown): v is ExplorerCacheEntry => isObj(v) && typeof v.at === 'number' && Number.isFinite(v.at) && typeof v.account === 'string' && Array.isArray(v.value);

/** What the browser gave back, as kept data: another version or a broken shape is none, and a broken entry is left out. */
export function readExplorerCache(raw: unknown): ExplorerCacheData {
  const data: ExplorerCacheData = { version: 1, entries: {} };
  if (!isObj(raw) || raw.version !== 1 || !isObj(raw.entries)) return data;
  for (const [key, entry] of Object.entries(raw.entries)) if (isEntry(entry)) data.entries[key] = entry;
  return data;
}

/**
 * The value kept under `key` when it was read with `account` and still has the shape `isValue`
 * checks, with when it was read and whether it is older than EXPLORER_CACHE_TTL; else null.
 */
export function cachedEntry<T>(data: ExplorerCacheData, key: string, account: string, now: number, isValue: (v: unknown) => v is T[]): { value: T[]; at: number; stale: boolean } | null {
  const entry = data.entries[key];
  if (!entry || entry.account !== account || !isValue(entry.value)) return null;
  return { value: entry.value, at: entry.at, stale: now - entry.at > EXPLORER_CACHE_TTL };
}

/**
 * The kept data with `value` under `key`, read now with `account`. Past EXPLORER_CACHE_PLACES
 * places, the ones read longest ago are dropped; the boards and the repositories never are.
 */
export function withEntry(data: ExplorerCacheData, key: string, account: string, value: unknown[], now: number): ExplorerCacheData {
  const entries = { ...data.entries, [key]: { at: now, account, value } };
  const places = Object.entries(entries)
    .filter(([k]) => !LISTS.has(k))
    .sort(([, a], [, b]) => b.at - a.at);
  for (const [k] of places.slice(EXPLORER_CACHE_PLACES)) delete entries[k];
  return { version: 1, entries };
}

/** What the hub said of an origin's account (TrelloInfo, GitHubInfo); null while it has not answered. */
export type AccountAnswer = { configured: boolean; account?: string } | null;

/**
 * Whose kept values show for an origin: the account the hub named. None while it has not
 * answered (another device may have changed the account) or when no account is set up. When
 * it answered that one is set up but could not name it (Trello or GitHub did not answer), the
 * account of the entry of that origin this device read last, so what it kept stays while the
 * source is down.
 */
export function explorerAccount(data: ExplorerCacheData, origin: 'trello' | 'github', answer: AccountAnswer): string | undefined {
  if (!answer?.configured) return undefined;
  if (answer.account) return answer.account;
  const last = Object.entries(data.entries)
    .filter(([k]) => k === `places:${origin}` || k.startsWith(`${origin}:`))
    .sort(([, a], [, b]) => b.at - a.at)[0];
  return last?.[1].account;
}

const isLabel = (v: unknown): v is TrelloLabel => isObj(v) && typeof v.name === 'string' && (v.color === null || typeof v.color === 'string');

/** Kept boards (GET /api/trello/boards). */
export const isBoards = (v: unknown): v is TrelloBoard[] => Array.isArray(v) && v.every((b) => isObj(b) && typeof b.id === 'string' && typeof b.name === 'string' && (b.updatedAt === undefined || typeof b.updatedAt === 'string'));

/** Kept repositories (GET /api/github/repos). */
export const isRepos = (v: unknown): v is GitHubRepo[] =>
  Array.isArray(v) && v.every((r) => isObj(r) && typeof r.repo === 'string' && typeof r.description === 'string' && typeof r.updatedAt === 'string' && typeof r.private === 'boolean');

const isCard = (c: unknown): boolean =>
  isObj(c) &&
  typeof c.id === 'string' &&
  typeof c.name === 'string' &&
  typeof c.idShort === 'number' &&
  typeof c.url === 'string' &&
  Array.isArray(c.labels) &&
  c.labels.every(isLabel) &&
  typeof c.desc === 'string' &&
  typeof c.updatedAt === 'string' &&
  isStrings(c.members);

/** A board's kept lists with their cards (GET /api/trello/boards/:id). */
export const isLists = (v: unknown): v is TrelloList[] => Array.isArray(v) && v.every((l) => isObj(l) && typeof l.id === 'string' && typeof l.name === 'string' && Array.isArray(l.cards) && l.cards.every(isCard));

/** A repository's kept issues (GET /api/github/repos/:owner/:repo/issues). */
export const isIssues = (v: unknown): v is GitHubIssueSummary[] =>
  Array.isArray(v) &&
  v.every(
    (i) =>
      isObj(i) &&
      typeof i.repo === 'string' &&
      typeof i.number === 'number' &&
      typeof i.title === 'string' &&
      typeof i.url === 'string' &&
      Array.isArray(i.labels) &&
      i.labels.every((x) => isObj(x) && typeof x.name === 'string') &&
      (i.state === 'open' || i.state === 'closed') &&
      isStrings(i.assignees) &&
      typeof i.body === 'string' &&
      typeof i.updatedAt === 'string',
  );
