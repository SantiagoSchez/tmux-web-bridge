// A page for the tests of the field target (dictation-field.spec.ts): two controlled prompt fields
// with their 🎤, as a form has them, and no form around them.

import { render } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { dictationShortcutOf, type DictationButton } from '../../shared/dictation';
import { MicButton } from '../src/components/Mic';
import { useDictationField } from '../src/dictationField';
import type { RecorderConfig } from '../src/recorder';

/** What the test writes as the form would. */
export type Write = Record<string, (text: string) => void>;

const params = new URLSearchParams(location.search);
const write: Write = {};
Object.assign(window, { write });

/** The socket of the panel's forms, or, with a permit, that of the shared dialog. */
const permit = params.get('permit');
const socket = () => (permit ? { path: '/ws/ext/dictate', protocols: ['twb-dictate', permit] } : { path: '/ws/dictate?to=text' });

function Field({ name, config }: { name: string; config: RecorderConfig }) {
  const [value, setValue] = useState(params.get(name) ?? '');
  const dictation = useDictationField({ value, setValue, config, socket });
  useEffect(() => {
    write[name] = setValue;
  }, []);
  return (
    <p>
      <label for={name}>{name}</label>
      <MicButton {...dictation.mic} class="" />
      <textarea id={name} ref={dictation.ref} rows={4} cols={60} value={value} onInput={(e) => setValue(e.currentTarget.value)} />
    </p>
  );
}

function Page() {
  const [notice, setNotice] = useState('');
  const [open, setOpen] = useState(true);
  const config = useMemo<RecorderConfig>(
    () => ({
      button: () => (params.get('button') ?? 'hold') as DictationButton,
      shortcut: () => dictationShortcutOf(undefined),
      notice: setNotice,
      clearNotice: () => setNotice(''),
      blocked: 'Micrófono bloqueado',
    }),
    [],
  );
  return (
    <>
      {open && <Field name="prompt" config={config} />}
      <Field name="notas" config={config} />
      <p role="status">{notice}</p>
      <button type="button" onClick={() => setOpen(false)}>
        Cerrar
      </button>
    </>
  );
}

render(<Page />, document.getElementById('app')!);
