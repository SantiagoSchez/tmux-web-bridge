// The prompt field of a form, a controlled <textarea>, as what is dictated into (recorder.ts): the
// phrases go in where the cursor was, what is written meanwhile stays, and the cleaned text
// replaces only what was dictated (shared/prompt-dictation.ts).

import { useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import { addPhrase, beginDictation, editDictated, finishDictation, movedSelection, textAround, type Dictated } from '../../shared/prompt-dictation';
import { holdDictationKeys } from './dictationKeys';
import { dictationInto, dropDictation, heardText, type DictationTarget, type RecorderConfig } from './recorder';

interface Field {
  value: string;
  setValue: (text: string) => void;
  config: RecorderConfig;
  socket: DictationTarget['socket'];
}

/** The target of a field; `given` reads what the form passed to the last render. */
function fieldTarget(given: () => Field, element: () => HTMLTextAreaElement | null) {
  let dictated: Dictated | null = null;
  let heard: string[] = [];
  // The element is ahead of the form's state between what is put in it and the next render.
  const read = () => element()?.value ?? given().value;

  /** Takes in what the owner or the form wrote since the last look. */
  const look = () => {
    if (dictated) dictated = editDictated(dictated, read());
    return dictated;
  };

  const put = (from: Dictated, to: Dictated, clean: boolean) => {
    const el = element();
    if (el) {
      const { start, end } = movedSelection(from, to, { start: el.selectionStart, end: el.selectionEnd }, clean);
      el.value = to.text;
      // Writing the value takes the cursor to the end.
      el.setSelectionRange(start, end);
      // A browser follows what is typed, not what is written into the value. One writing
      // elsewhere in the field keeps what they are reading.
      if (to.end === to.text.length && (end === to.text.length || document.activeElement !== el)) el.scrollTop = el.scrollHeight;
    }
    dictated = to;
    given().setValue(to.text);
  };

  const target: DictationTarget = {
    get config() {
      return given().config;
    },
    socket: () => given().socket(),
    begin: () => {
      heard = [];
      // A field never focused has its cursor at the end: writing its value took it there.
      dictated = beginDictation(read(), element()?.selectionEnd ?? null);
    },
    phrase: (text) => {
      const from = look();
      if (!from) return;
      heard.push(text);
      put(from, addPhrase(from, text), false);
    },
    context: () => {
      const now = look();
      return now ? textAround(now) : read();
    },
    done: (text, fallback) => {
      const from = look();
      // A pane's reasons never come for a text.
      if (fallback && fallback !== 'pane' && fallback !== 'attachment') return given().config.notice(heardText(fallback));
      // Nothing was cleaned: the phrases are in already.
      if (!from || text === heard.join(' ')) return;
      if (from.touched) return given().config.notice('Has cambiado lo dictado: va tal y como se oyó');
      put(from, finishDictation(from, text), true);
    },
    ended: () => {
      dictated = null;
    },
  };
  return { target, look };
}

export type DictationField = ReturnType<typeof useDictationField>;

/**
 * For the <textarea> given `ref`, and the MicButton given `mic`, whose press leaves
 * the focus, and with it the phone's keyboard, as it was. While the component is there the
 * dictation shortcut is this field's (dictationKeys.ts), and a dictation still going when it
 * goes away is discarded. `waiting`: a dictation into it has not ended, so the form waits.
 */
export function useDictationField(field: Field) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const given = useRef(field);
  given.current = field;
  const { target, look } = useMemo(
    () =>
      fieldTarget(
        () => given.current,
        () => ref.current,
      ),
    [],
  );
  // Each change as it comes: two of them looked at together would pass for one across the dictation.
  useLayoutEffect(() => void look(), [field.value]);
  // A layout effect: the field has the shortcut as soon as it is on screen.
  useLayoutEffect(() => {
    const release = holdDictationKeys(target);
    return () => {
      release();
      dropDictation(target);
    };
  }, [target]);
  return {
    ref,
    mic: { target, onPointerDown: (e: Event) => e.preventDefault() },
    waiting: dictationInto.value === target,
  };
}
