// What a dictation put into a text field, followed while the owner, or the form, writes in it: each
// phrase goes after the one before, and the cleaned text replaces them and nothing else.

/** The field's text and the range of it that was dictated; `touched`, once something else changed inside it. */
export interface Dictated {
  text: string;
  start: number;
  end: number;
  touched: boolean;
}

/** At the cursor, where a selection ends; at the end of a field that never had the focus (null). */
export function beginDictation(text: string, cursor: number | null): Dictated {
  const at = cursor ?? text.length;
  return { text, start: at, end: at, touched: false };
}

/** A phrase, after what was dictated, with a space on each side where there is neither one nor the field's edge. */
export function addPhrase(d: Dictated, phrase: string): Dictated {
  const said = phrase.trim();
  if (!said) return d;
  const before = d.text.slice(0, d.end);
  const after = d.text.slice(d.end);
  const lead = before && !/\s$/.test(before) ? ' ' : '';
  const trail = after && !/^\s/.test(after) ? ' ' : '';
  const start = d.start === d.end ? d.end + lead.length : d.start;
  return { ...d, text: before + lead + said + trail + after, start, end: d.end + lead.length + said.length };
}

/**
 * The field holds `text` now. A change before what was dictated moves it, one after it does not, and
 * one inside it marks it as changed. The two texts alone do not say where a repeated character went:
 * what was dictated counts as untouched when it can, and what is written where the first phrase is
 * going to be counts as before it.
 */
export function editDictated(d: Dictated, text: string): Dictated {
  if (text === d.text) return d;
  const delta = text.length - d.text.length;
  const keptAfter = text.startsWith(d.text.slice(0, d.end));
  const keptBefore = text.endsWith(d.text.slice(d.start));
  if (keptAfter && !(keptBefore && d.start === d.end)) return { ...d, text };
  if (keptBefore) return { ...d, text, start: d.start + delta, end: d.end + delta };
  // Both ends of the change: what the two texts share at their start and at their end.
  const shortest = Math.min(text.length, d.text.length);
  let head = 0;
  while (head < shortest && text[head] === d.text[head]) head++;
  let tail = 0;
  while (tail < shortest - head && text[text.length - 1 - tail] === d.text[d.text.length - 1 - tail]) tail++;
  const end = d.end >= d.text.length - tail ? d.end + delta : text.length - tail;
  const start = d.start <= head ? d.start : Math.min(text.length - tail, end);
  return { text, start, end, touched: true };
}

/** The end of the dictation: the clean text in the place of the phrases, unless they were changed or there is none. */
export function finishDictation(d: Dictated, clean: string | null): Dictated {
  const said = clean?.trim();
  if (d.touched || !said) return d;
  if (d.start === d.end) return addPhrase(d, said);
  return { ...d, text: d.text.slice(0, d.start) + said + d.text.slice(d.end), end: d.start + said.length };
}

/** Where a cursor is after a phrase or the clean text went in: where it was, or still at the end of what was dictated. */
export function movedCaret(before: Dictated, after: Dictated, caret: number): number {
  if (caret === before.end) return after.end;
  if (caret > before.end) return caret + after.text.length - before.text.length;
  return Math.min(caret, after.end);
}

/** The field's text without what was dictated. */
export function textAround(d: Dictated): string {
  return d.text.slice(0, d.start) + d.text.slice(d.end);
}
