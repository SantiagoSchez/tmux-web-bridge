// What the hub, the panel and the browser extension share about launching a Claude on a
// Trello card: the prompt template and the board's Doing list. Where a task can go and the
// comment it leaves are in launch.ts. The extension bundles this file; the rest import it.

import type { TrelloCard } from './types.js';

export const DEFAULT_TEMPLATE = 'Haz la tarjeta {url}';

/** The prompt from the template: {url}, {name}, {shortLink} and {board} of the card; anything else stays. */
export function renderTemplate(template: string, card: Pick<TrelloCard, 'url' | 'name' | 'shortLink' | 'board'>): string {
  const vars: Record<string, string> = { url: card.url, name: card.name, shortLink: card.shortLink, board: card.board.name };
  return template.replace(/\{(url|name|shortLink|board)\}/g, (_, k: string) => vars[k]);
}

/** A list name without emoji or punctuation, lower case: "⚙ Doing" → "doing". */
function plain(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** The board's Doing list: one called just that (emoji aside), or else the first one with "doing" in its name. */
export function findDoingList<T extends { name: string; closed?: boolean }>(lists: T[]): T | undefined {
  const open = lists.filter((l) => !l.closed);
  return open.find((l) => plain(l.name) === 'doing') ?? open.find((l) => /\bdoing\b/.test(plain(l.name)));
}

/** The board's Done list, found as the Doing list is: one called just that (emoji aside), or else the first one with "done" in its name. */
export function findDoneList<T extends { name: string; closed?: boolean }>(lists: T[]): T | undefined {
  const open = lists.filter((l) => !l.closed);
  return open.find((l) => plain(l.name) === 'done') ?? open.find((l) => /\bdone\b/.test(plain(l.name)));
}
