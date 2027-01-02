// The prompt field of a launch form: its label, the 🎤 beside it and the <textarea> it dictates into.
// The 🎤 stays outside the <label>, or it would become the label's control.

import { useId } from 'preact/hooks';
import type { DictationField } from '../dictationField';
import { MicButton } from './Mic';

export function PromptField({ label, value, onChange, dictation, rows, placeholder }: { label: string; value: string; onChange: (text: string) => void; dictation: DictationField; rows: number; placeholder?: string }) {
  const id = useId();
  return (
    <div class="folder-name">
      <div class="prompt-head">
        <label class="dim small" for={id}>
          {label}
        </label>
        <MicButton {...dictation.mic} class="prompt-mic" />
      </div>
      <textarea id={id} class="text-input" ref={dictation.ref} rows={rows} value={value} placeholder={placeholder} onInput={(e) => onChange(e.currentTarget.value)} />
    </div>
  );
}
