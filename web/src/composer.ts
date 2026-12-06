// The composer's state outside its component: the drafts kept on this device, and the composer
// showing now, which the dictation and the scratchpads insert into instead of typing into the pane.

import { signal } from '@preact/signals';

const KEY = 'tmux-web-bridge:drafts';

/** Drafts by `host\tpane`. Apart from the preferences, so typing does not rewrite every preference. */
let drafts: Record<string, string> = load();

function load(): Record<string, string> {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (!raw || typeof raw !== 'object') return {};
    return Object.fromEntries(Object.entries(raw).filter((e): e is [string, string] => typeof e[1] === 'string'));
  } catch {
    return {};
  }
}

const keyOf = (host: string, pane: string) => `${host}\t${pane}`;

/** What the composer of a pane held when it was last left ("" for none). */
export function draftOf(host: string, pane: string): string {
  return drafts[keyOf(host, pane)] ?? '';
}

/** Keeps the composer's text for its pane; an empty one is removed. */
export function saveDraft(host: string, pane: string, text: string): void {
  drafts = { ...drafts };
  if (text) drafts[keyOf(host, pane)] = text;
  else delete drafts[keyOf(host, pane)];
  try {
    localStorage.setItem(KEY, JSON.stringify(drafts));
  } catch {
    /* private mode: drafts last for this tab only */
  }
}

/** The composer showing now, over the box of `pane`. */
export interface ComposerTarget {
  host: string;
  pane: string;
  /** Writes text at its cursor, replacing the selection, as typing would. */
  insert(text: string): void;
  focus(): void;
  /** Shows its pane's draft again, after the draft changed outside it. */
  reload(): void;
}

/** Set by the composer while it shows (and only then). */
export const composerAt = signal<ComposerTarget | null>(null);

/** The composer of that pane, if it shows. */
export function composerOf(host: string, pane: string): ComposerTarget | null {
  const c = composerAt.value;
  return c && c.host === host && c.pane === pane ? c : null;
}

/**
 * Text for a pane's composer: at its cursor when it shows, else at the end of its draft, which
 * shows when it comes back (a dictation whose composer hid while it was transcribed).
 */
export function giveComposer(host: string, pane: string, text: string): void {
  const c = composerOf(host, pane);
  if (c) return c.insert(text);
  const draft = draftOf(host, pane);
  saveDraft(host, pane, draft && !/\s$/.test(draft) ? `${draft} ${text}` : `${draft}${text}`);
}

/**
 * A sent text whose paste failed, back in its pane's composer: before what was written since it
 * left (the draft holds that, whether this composer still shows, hid or showed again meanwhile).
 */
export function restoreComposer(host: string, pane: string, text: string): void {
  const since = draftOf(host, pane);
  saveDraft(host, pane, since ? `${text}\n${since}` : text);
  composerOf(host, pane)?.reload();
}
