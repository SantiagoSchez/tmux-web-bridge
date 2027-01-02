// The dictation's keys of a page: one listener, in the capture phase, so that they reach the
// dictation before a sheet, a dialog or the terminal does anything with them. They go to the
// prompt field on top, else to what the page says (the panel's open pane). Like recorder.ts,
// nothing it imports reaches the panel's session, API or storage.

import { dictating, dictationBlur, dictationKeyDown, dictationKeyUp, type DictationTarget } from './recorder';

/** The mounted fields with a 🎤, the one on top last. */
const fields: DictationTarget[] = [];
let elsewhere: (() => DictationTarget) | null = null;

/** A field has the keys from now until the returned function is called. */
export function holdDictationKeys(field: DictationTarget): () => void {
  fields.push(field);
  return () => void fields.splice(fields.indexOf(field), 1);
}

/** With no field mounted, the keys are this target's, until the returned function is called. */
export function dictationKeysElsewhere(target: () => DictationTarget): () => void {
  elsewhere = target;
  return () => {
    if (elsewhere === target) elsewhere = null;
  };
}

/** Listens for the page. Call it before anything that takes Escape renders. */
export function listenDictationKeys(): () => void {
  const claim = (e: KeyboardEvent) => {
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  const onDown = (e: KeyboardEvent) => {
    // With neither, a dictation still going keeps its keys: Escape must not close what is over it.
    const target = fields.at(-1) ?? elsewhere?.() ?? dictating.peek()?.target;
    if (target && dictationKeyDown(e, target)) claim(e);
  };
  const onUp = (e: KeyboardEvent) => dictationKeyUp(e) && claim(e);
  globalThis.addEventListener('keydown', onDown, { capture: true });
  globalThis.addEventListener('keyup', onUp, { capture: true });
  globalThis.addEventListener('blur', dictationBlur);
  return () => {
    globalThis.removeEventListener('keydown', onDown, { capture: true });
    globalThis.removeEventListener('keyup', onUp, { capture: true });
    globalThis.removeEventListener('blur', dictationBlur);
  };
}
