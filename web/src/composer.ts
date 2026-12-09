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

/**
 * What the composer edits: Claude Code's input box, or the free-text option of a question, named by
 * its words (`answerField`). Each keeps its own draft, so a message half written over the box never
 * shows in an answer, nor one question's answer in another's.
 */
export type ComposerField = 'box' | `answer\t${string}`;

/** The field of the free-text option of `question` (`InputBox.answer.question`). */
export const answerField = (question: string): ComposerField => `answer\t${question}`;

const keyOf = (host: string, pane: string, field: ComposerField) => (field === 'box' ? `${host}\t${pane}` : `${host}\t${pane}\t${field}`);

/** What the composer of a pane held in that field when it was last left ("" for none). */
export function draftOf(host: string, pane: string, field: ComposerField = 'box'): string {
  return drafts[keyOf(host, pane, field)] ?? '';
}

/** Keeps the composer's text for its pane and field; an empty one is removed. */
export function saveDraft(host: string, pane: string, text: string, field: ComposerField = 'box'): void {
  drafts = { ...drafts };
  if (text) drafts[keyOf(host, pane, field)] = text;
  else delete drafts[keyOf(host, pane, field)];
  try {
    localStorage.setItem(KEY, JSON.stringify(drafts));
  } catch {
    /* private mode: drafts last for this tab only */
  }
}

/** The composer showing now, over the box of `pane` or over a question's free-text option there. */
export interface ComposerTarget {
  host: string;
  pane: string;
  field: ComposerField;
  /** Writes text at its cursor, replacing the selection, as typing would. */
  insert(text: string): void;
  focus(): void;
  /** Shows its pane's draft again, after the draft changed outside it. */
  reload(): void;
  /**
   * Over a question's free-text option, writes its text into the option without Enter, when the option
   * holds other text; at once true over the box. False when the option keeps other text: the keys that
   * would leave it are not sent.
   */
  flush(): Promise<boolean>;
}

/** Set by the composer while it shows (and only then). */
export const composerAt = signal<ComposerTarget | null>(null);

/** The composer of that pane, if it shows. */
export function composerOf(host: string, pane: string): ComposerTarget | null {
  const c = composerAt.value;
  return c && c.host === host && c.pane === pane ? c : null;
}

/**
 * Text for a pane's composer: at its cursor when it shows, else at the end of the draft of `field`,
 * the one it showed over, which shows when it comes back (a dictation whose composer hid while it was transcribed).
 */
export function giveComposer(host: string, pane: string, text: string, field: ComposerField = 'box'): void {
  const c = composerOf(host, pane);
  if (c) return c.insert(text);
  const draft = draftOf(host, pane, field);
  saveDraft(host, pane, draft && !/\s$/.test(draft) ? `${draft} ${text}` : `${draft}${text}`, field);
}

/**
 * A sent text whose paste failed, back in its pane's composer: before what was written since it
 * left (the draft holds that, whether this composer still shows, hid or showed again meanwhile), on a line
 * of its own, or glued to it with `glue` (a cede's text and key, before the letters typed after the key).
 */
export function restoreComposer(host: string, pane: string, text: string, field: ComposerField = 'box', glue = '\n'): void {
  const since = draftOf(host, pane, field);
  saveDraft(host, pane, since ? `${text}${glue}${since}` : text, field);
  const c = composerOf(host, pane);
  if (c?.field === field) c.reload();
}
