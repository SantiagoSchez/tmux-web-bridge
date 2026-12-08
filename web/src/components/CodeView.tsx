import type { Ref } from 'preact';
import { useEffect, useImperativeHandle, useRef, useState } from 'preact/hooks';
import type { Editor } from '../codemirror';
import { prefs, setPref } from '../prefs';
import { IconWrap } from './icons';

// A file's text, highlighted by its type, with its line numbers: CodeMirror 6 (codemirror.ts),
// loaded the first time; until then the text shows plain. Read only unless `editable`.

export interface CodeViewProps {
  text: string;
  /** The file's name, for its language. */
  name: string;
  /** A line to mark and scroll to; `at` changes when the same line is asked for again. */
  line?: number;
  at?: number;
  editable?: boolean;
  onChange?: (changed: boolean) => void;
  onSave?: () => void;
  /** The editor, once loaded, for its owner (the file's tab saves its text through it). */
  editor?: Ref<Editor | null>;
}

export function CodeView({ text, name, line, at, editable = false, onChange, onSave, editor }: CodeViewProps) {
  const host = useRef<HTMLDivElement>(null);
  const ed = useRef<Editor | null>(null);
  const [ready, setReady] = useState(false);
  const wrap = prefs.value.wrapLines;
  // The latest callbacks, for the editor made once.
  const calls = useRef({ onChange, onSave });
  calls.current = { onChange, onSave };
  useImperativeHandle(editor ?? null, () => (ready ? ed.current : null), [ready]);

  useEffect(() => {
    let gone = false;
    void import('../codemirror').then(({ createEditor }) => {
      if (gone || !host.current) return;
      ed.current = createEditor(host.current, {
        text,
        name,
        wrap,
        editable,
        onChange: (c) => calls.current.onChange?.(c),
        onSave: () => calls.current.onSave?.(),
      });
      setReady(true);
    });
    return () => {
      gone = true;
      ed.current?.destroy();
      ed.current = null;
    };
  }, []);
  // The text read again (a reload): it replaces what is shown, edits included.
  useEffect(() => {
    if (ready && ed.current && ed.current.text() !== text) ed.current.setText(text);
  }, [text, ready]);
  useEffect(() => ed.current?.setWrap(wrap), [wrap, ready]);
  useEffect(() => ed.current?.setEditable(editable), [editable, ready]);
  useEffect(() => {
    if (ready && line) ed.current?.showLine(line);
  }, [line, at, ready]);

  return (
    <>
      {!ready && <pre class={`code-plain ${wrap ? 'wrap' : ''}`}>{text}</pre>}
      <div class="code-mirror" ref={host} />
    </>
  );
}

/** «Ajustar líneas»: long lines wrap instead of scrolling sideways, remembered on this device. */
export function WrapButton() {
  const on = prefs.value.wrapLines;
  return (
    <button class={`icon-btn ${on ? 'on' : ''}`} aria-label="Ajustar líneas" aria-pressed={on} title={on ? 'No ajustar las líneas' : 'Ajustar líneas'} onClick={() => setPref('wrapLines', !on)}>
      <IconWrap />
    </button>
  );
}
