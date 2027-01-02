// The dialog's dictation. Its client says that its frame lets it use the microphone, and hands
// over, with the machines, how the hub dictates and the permit its socket opens with. The permit
// stays in memory and goes nowhere but into that socket.

import { signal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import { dictationShortcutOf } from '../../../shared/dictation';
import type { ExtTargets } from '../../../shared/types';
import { useDictationField } from '../dictationField';
import { dropDictation } from '../recorder';

/** Said of a blocked microphone: the site the owner is on is the one to allow it. */
const BLOCKED = 'El micrófono está bloqueado para este sitio. Actívalo en los ajustes del navegador para la página en la que estás.';

interface Field {
  value: string;
  setValue: (text: string) => void;
  /** The hub's, when the dialog offers to dictate. */
  offered: ExtTargets['dictation'];
}

/** For the prompt: the field of useDictationField, `said` of the last dictation, and `drop` for when the dialog is left. */
export function useDialogDictation({ value, setValue, offered }: Field) {
  const [said] = useState(() => signal<{ text: string; error: boolean } | null>(null));
  const field = useDictationField({
    value,
    setValue,
    config: {
      button: () => offered?.button ?? null,
      shortcut: () => dictationShortcutOf(offered?.shortcut),
      notice: (text, kind) => (said.value = { text, error: kind === 'error' }),
      clearNotice: () => (said.value = null),
      blocked: BLOCKED,
    },
    // Asked only with a 🎤 or a shortcut, which there are only with what is offered.
    socket: () => ({ path: '/ws/ext/dictate', protocols: ['twb-dictate', offered!.permit] }),
  });
  const { target } = field.mic;
  const drop = () => dropDictation(target);
  // A client that removes the frame by itself: the page unmounts nothing.
  useEffect(() => {
    addEventListener('pagehide', drop);
    return () => removeEventListener('pagehide', drop);
  }, []);
  return { ...field, said: said.value, drop };
}
