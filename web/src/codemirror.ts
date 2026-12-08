import { Compartment, EditorState, StateEffect, StateField, type Extension, type Text } from '@codemirror/state';
import { Decoration, drawSelection, EditorView, highlightSpecialChars, keymap, lineNumbers, type DecorationSet } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { bracketMatching, HighlightStyle, LanguageDescription, syntaxHighlighting } from '@codemirror/language';
import { languages } from '@codemirror/language-data';
import { highlightSelectionMatches, search, searchKeymap } from '@codemirror/search';
import { tags as t } from '@lezer/highlight';
import { textForm, withForm, type TextForm } from '../../shared/files-edit';

// CodeMirror 6, for the text of a file's tab and the explorer's preview (components/CodeView.tsx).
// Loaded with a dynamic import() the first time a text shows, and each language on its own
// (@codemirror/language-data). The colours are the panel's custom properties, so both themes follow.

const theme = EditorView.theme({
  '&': { color: 'var(--text)', backgroundColor: 'var(--crust)', fontSize: '12px', borderRadius: '10px' },
  '&.cm-focused': { outline: '1px solid var(--surface1)' },
  '.cm-scroller': { fontFamily: 'var(--mono)', lineHeight: '1.5' },
  '.cm-content': { padding: '6px 0', caretColor: 'var(--text)' },
  '.cm-line': { paddingRight: '12px' },
  '.cm-gutters': { backgroundColor: 'var(--crust)', color: 'var(--overlay0)', border: 'none', borderRadius: '10px 0 0 10px' },
  '.cm-lineNumbers .cm-gutterElement': { minWidth: '4.5ch', padding: '0 1ch 0 0' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--text)' },
  '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
    backgroundColor: 'color-mix(in srgb, var(--blue) 30%, transparent)',
  },
  '.cm-selectionMatch': { backgroundColor: 'color-mix(in srgb, var(--yellow) 18%, transparent)' },
  '&.cm-focused .cm-matchingBracket': { backgroundColor: 'color-mix(in srgb, var(--teal) 25%, transparent)', outline: 'none' },
  '.cm-hit': { backgroundColor: 'color-mix(in srgb, var(--yellow) 22%, transparent)' },
  '.cm-searchMatch': { backgroundColor: 'color-mix(in srgb, var(--peach) 30%, transparent)' },
  '.cm-searchMatch-selected': { backgroundColor: 'color-mix(in srgb, var(--peach) 55%, transparent)' },
  '.cm-panels': { backgroundColor: 'var(--mantle)', color: 'var(--text)' },
  '.cm-panels.cm-panels-top': { borderBottom: '1px solid var(--surface0)', borderRadius: '10px 10px 0 0' },
  '.cm-panel.cm-search': { padding: '6px 8px', fontFamily: 'var(--sans)' },
  '.cm-panel.cm-search input, .cm-panel.cm-search button': { fontSize: '13px' },
  '.cm-textfield': { backgroundColor: 'var(--base)', color: 'var(--text)', border: '1px solid var(--surface1)', borderRadius: '6px' },
  '.cm-button': { backgroundImage: 'none', backgroundColor: 'var(--surface0)', color: 'var(--text)', border: 'none', borderRadius: '6px' },
});

const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.moduleKeyword, t.operatorKeyword, t.definitionKeyword, t.modifier], color: 'var(--mauve)' },
  { tag: [t.string, t.special(t.string), t.character, t.inserted], color: 'var(--green)' },
  { tag: [t.number, t.bool, t.null, t.atom, t.unit], color: 'var(--peach)' },
  { tag: [t.comment, t.lineComment, t.blockComment, t.docComment], color: 'var(--overlay1)', fontStyle: 'italic' },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.macroName], color: 'var(--blue)' },
  { tag: [t.typeName, t.className, t.namespace, t.annotation], color: 'var(--yellow)' },
  { tag: [t.propertyName, t.attributeName], color: 'var(--lavender)' },
  { tag: [t.operator, t.punctuation, t.separator, t.bracket], color: 'var(--teal)' },
  { tag: [t.tagName, t.heading], color: 'var(--blue)', fontWeight: '600' },
  { tag: [t.regexp, t.escape, t.meta, t.processingInstruction], color: 'var(--peach)' },
  { tag: t.link, color: 'var(--lavender)', textDecoration: 'underline' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.strong, fontWeight: '700' },
  { tag: t.strikethrough, textDecoration: 'line-through' },
  { tag: [t.deleted, t.invalid], color: 'var(--red)' },
]);

/** The line a link pointed at, marked. */
const setHit = StateEffect.define<number | null>();
const hitField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(set, tr) {
    set = set.map(tr.changes);
    for (const e of tr.effects) {
      if (!e.is(setHit)) continue;
      set = e.value === null ? Decoration.none : Decoration.set([Decoration.line({ class: 'cm-hit' }).range(tr.state.doc.line(e.value).from)]);
    }
    return set;
  },
  provide: (f) => EditorView.decorations.from(f),
});

export interface EditorOptions {
  text: string;
  /** The file's name, for its language. */
  name: string;
  wrap: boolean;
  editable: boolean;
  /** The text differs from the last one given or saved, or not any more. */
  onChange?: (changed: boolean) => void;
  /** ⌘S or Ctrl+S while editing. */
  onSave?: () => void;
}

export interface Editor {
  /** The text as it is now, its lines ending as the text given did, its byte order mark kept. */
  text(): string;
  /** Another text, as read again: the edits and their undo history go. */
  setText(text: string): void;
  /** What is shown now is what the file holds (after saving). */
  markSaved(): void;
  setWrap(wrap: boolean): void;
  setEditable(editable: boolean): void;
  /** Marks line `n` (1-based) and scrolls it to the middle. */
  showLine(n: number): void;
  focus(): void;
  destroy(): void;
}

export function createEditor(parent: HTMLElement, options: EditorOptions): Editor {
  const wrapping = new Compartment();
  const editing = new Compartment();
  const language = new Compartment();
  let wrap = options.wrap;
  let editable = options.editable;
  let lang: Extension = [];
  let base: Text;
  let changed = false;
  // How the text given ends its lines, and its byte order mark: the editor shows the body, and
  // joins its lines (also the ones typed) with that ending. A mixed text keeps the default
  // splitting; it is never editable (FileView asks textForm).
  let form: TextForm = { eol: '\n', bom: false };
  let separator: Extension = [];

  const editingOf = (on: boolean) => [EditorState.readOnly.of(!on), EditorView.editable.of(on)];
  const extensions = (): Extension[] => [
    lineNumbers(),
    highlightSpecialChars(),
    drawSelection(),
    history(),
    bracketMatching(),
    highlightSelectionMatches(),
    search({ top: true }),
    syntaxHighlighting(highlight),
    theme,
    hitField,
    keymap.of([
      { key: 'Mod-s', preventDefault: true, run: () => (editable && options.onSave ? (options.onSave(), true) : false) },
      ...searchKeymap,
      ...historyKeymap,
      ...defaultKeymap,
      indentWithTab,
    ]),
    wrapping.of(wrap ? EditorView.lineWrapping : []),
    editing.of(editingOf(editable)),
    language.of(lang),
    separator,
    EditorView.updateListener.of((u) => {
      if (!u.docChanged) return;
      const now = !u.state.doc.eq(base);
      if (now !== changed) options.onChange?.((changed = now));
    }),
  ];
  const stateOf = (text: string) => {
    const read = textForm(text);
    form = { eol: read.eol ?? '\n', bom: read.bom };
    separator = read.eol ? EditorState.lineSeparator.of(read.eol) : [];
    const state = EditorState.create({ doc: read.body, extensions: extensions() });
    base = state.doc;
    return state;
  };
  const view = new EditorView({ parent, state: stateOf(options.text) });

  const desc = LanguageDescription.matchFilename(languages, options.name);
  desc?.load().then(
    (support) => {
      lang = support;
      if (!view.dom.isConnected) return;
      view.dispatch({ effects: language.reconfigure(support) });
    },
    () => {},
  );

  const settle = () => {
    if (changed) options.onChange?.((changed = false));
  };
  return {
    // sliceDoc joins the lines with the state's line separator; doc.toString() always uses \n.
    text: () => withForm(view.state.sliceDoc(), form),
    setText(text) {
      view.setState(stateOf(text));
      settle();
    },
    markSaved() {
      base = view.state.doc;
      settle();
    },
    setWrap(on) {
      if (on === wrap) return;
      wrap = on;
      view.dispatch({ effects: wrapping.reconfigure(on ? EditorView.lineWrapping : []) });
    },
    setEditable(on) {
      if (on === editable) return;
      editable = on;
      view.dispatch({ effects: editing.reconfigure(editingOf(on)) });
    },
    showLine(n) {
      const line = view.state.doc.line(Math.min(Math.max(1, n), view.state.doc.lines));
      view.dispatch({ effects: [setHit.of(line.number), EditorView.scrollIntoView(line.from, { y: 'center' })] });
    },
    focus: () => view.focus(),
    destroy: () => view.destroy(),
  };
}
