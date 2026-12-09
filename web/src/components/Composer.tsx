import type { RefObject } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { COMPOSER_MAX_CHARS, cededKeys, cedeKey, composerKey, type ComposerKeyEvent, type HeldKey, lineBreakAction, type LineBreakMark, lineBreakMark, type MenuCede, markerView, menuCede } from '../../../shared/composer';
import { keySeq } from '../../../shared/keybar';
import type { PasteRequest, PasteResult } from '../../../shared/types';
import { api } from '../api';
import { type ComposerField, answerField, composerAt, composerOf, draftOf, restoreComposer, saveDraft } from '../composer';
import { isMac } from '../shortcuts';
import { toast } from '../state';
import { IconClose, IconSend, TypeIcon } from './icons';

/** Held this long, the send button pastes without Enter. */
const LONG_PRESS_MS = 500;

/** Where the composer goes, in pixels of `.term-main`: over Claude Code's box, cell for cell. */
export interface ComposerPlace {
  /** Left and top of the box's first text cell. */
  x: number;
  y: number;
  /** From there to the box's right end. */
  width: number;
  /** The box's columns before its text (Claude Code's `❯ `), which the composer covers too. */
  gutter: number;
  /** Room kept free at the right end for the 📎 and 🎤 floating over it. */
  inset: number;
  /** A row of the terminal: the composer's line height. */
  cellH: number;
  /** Rows of the box: the composer keeps its bottom on the box's bottom and grows upwards. */
  boxRows: number;
  /** The most rows it grows to before it scrolls. */
  maxRows: number;
  /**
   * The box or option is not on the screen yet (the wait after a resize): the composer keeps its text,
   * the focus and the keyboard, but is not seen nor touched until it is found again.
   */
  waiting?: boolean;
}

interface Props {
  host: string;
  pane: string;
  place: ComposerPlace;
  /** The attachment markers in Claude Code's box, shown in a row above the text with their icon (markerView). */
  markers: string[];
  /** What the box shows before its text on its first row (`❯ `), shown on the composer's first row. */
  prompt: string;
  font: { family: string; size: number; background: string; foreground: string };
  /** The textarea, for the terminal to hand it the keyboard. */
  inputRef: RefObject<HTMLTextAreaElement | null>;
  /** The bytes of the machine's tmux prefix, which composerKey always sends to the terminal. */
  tmuxPrefix: string;
  /** Bytes for the pane: the keys the composer leaves to Claude Code (composerKey). */
  onTerminal: (seq: string) => void;
  /** The text went into Claude Code's box without Enter: the composer steps aside and the terminal takes the keyboard. */
  onPasted: () => void;
  /**
   * The composer of `host`/`pane` ceded the box to a menu (menuCede): its text and the key are in Claude
   * Code's box, and `typed` goes to the terminal after them (what the owner typed meanwhile, held keys
   * included; with nothing to paste, the whitespace and the key too). It ends the send's cover, hides the
   * composer and keeps it off the box, and answers true; false, doing nothing, when the terminal no longer
   * shows that pane (its keys would reach another).
   */
  onCeded: (host: string, pane: string, typed: string) => boolean;
  /**
   * Its send: `start` before the paste (`cede` before a cede's, covering until it settles), `sent` when the
   * hub pressed Enter, `over` when it did not or the paste failed. Meanwhile the terminal keeps the composer
   * over the box, which holds the text being sent.
   */
  onSend: (phase: 'start' | 'cede' | 'sent' | 'over') => void;
  /** Removes the attachment shown as `marker` at this index of the box (its X, or Backspace with the composer empty); the terminal seeks and deletes it. */
  onRemove: (index: number, marker: string) => void;
  /** Resolves once no removal is on its way, true when the attachment went: the send waits on it, so its paste and Enter never land during one. */
  removed: () => Promise<boolean>;
  /** The mouse rests on an attachment: its preview, as over it in the terminal. */
  hover: (e: MouseEvent, marker: string) => void;
  /** The mouse left an attachment, or the attachments changed: the preview goes. */
  leave: () => void;
  /** A click or a tap on an attachment: its file in the viewer. */
  open: (marker: string) => void;
  /** The terminal keeps the keyboard after the tmux prefix: the composer shows dimmed. */
  aside: boolean;
  /** The textarea took the focus (a tap or a click on it ends the terminal's hold). */
  onFocus: () => void;
  /**
   * Set over a question's free-text option instead of the box: whether the question is multiple-choice,
   * and the text the option holds now (the composer starts with it, and takes it when it is empty).
   */
  answer?: { multi: boolean; question: string; text: string };
  /** Empties the free-text option holding `text` on `rows` rows: true once it reads empty, false after a second. */
  onClearAnswer: (text: string, rows: number) => Promise<boolean>;
}

/**
 * The composer: the panel's own text field over Claude Code's empty input box. What is written
 * stays here (and in the pane's draft) until it is sent in one paste (POST /api/paste), with
 * Enter only when Claude Code takes it. Mounted by TerminalView only while composerShows finds
 * the box, keyed by pane.
 */
export function Composer({ host, pane, place, markers, prompt, font, inputRef, tmuxPrefix, onTerminal, onPasted, onCeded, onSend, onRemove, removed, hover, leave, open, aside, onFocus, answer, onClearAnswer }: Props) {
  const field: ComposerField = answer ? answerField(answer.question) : 'box';
  const [value, setValue] = useState(() => answer?.text || draftOf(host, pane, field));
  const [lines, setLines] = useState(1);
  const [busy, setBusy] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const press = useRef<{ timer: ReturnType<typeof setTimeout>; long: boolean } | null>(null);
  /** The value before the last input (menuCede compares the two), and before the composition while one runs. */
  const last = useRef(value);
  const composing = useRef<string | null>(null);
  /** A cede on its way: set at once, so one character never cedes twice (by `input` and `compositionend`). */
  const ceding = useRef(false);
  /** The keys held while ceding (cedeKey), each with the length of the letters typed when it was pressed. */
  const held = useRef<HeldKey[]>([]);
  /** Still mounted: a cede that fails after the owner moved to another pane puts the text back in its draft. */
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );

  /** What a write started from outside a render (a blur, the registry) reads: the latest of these. */
  const live = useRef({ answer, boxRows: place.boxRows, busy });
  live.current = { answer, boxRows: place.boxRows, busy };
  /** A write of the text into the free-text option on its way (flush), shared by whoever asks meanwhile. */
  const writing = useRef<Promise<boolean> | null>(null);
  /**
   * The text the last write left in the option. The screen read after it may come later than the key
   * that leaves the option, and the composer must not write it again over the option it moved to.
   */
  const written = useRef<string | null>(null);
  /**
   * Writes the text into the free-text option it covers, without Enter, when the option holds other
   * text (design D5): the option emptied first (onClearAnswer), then the text pasted, as a send does in
   * a multiple-choice question. True at once when there is nothing to write (over the box, a send or a
   * cede on its way, the option holding the text already); false when the option cannot be emptied or
   * the paste fails, and the composer keeps the text.
   */
  const flush = (): Promise<boolean> => {
    if (writing.current) return writing.current;
    const { answer: a, boxRows, busy: sending } = live.current;
    const text = inputRef.current?.value ?? '';
    if (!a || sending || ceding.current || text === a.text || text === written.current) return Promise.resolve(true);
    if (text.length > COMPOSER_MAX_CHARS) {
      toast(`El mensaje pasa de ${COMPOSER_MAX_CHARS} caracteres`, 'error');
      return Promise.resolve(false);
    }
    const run = (async () => {
      try {
        if (a.text && !(await onClearAnswer(a.text, boxRows))) {
          toast('No se ha podido sustituir la respuesta', 'error');
          return false;
        }
        if (text) await api<PasteResult>('/api/paste', { host, pane, text, send: false });
        written.current = text;
        // The option holds it now: no draft brings it back over another text.
        if (draftOf(host, pane, field) === text) saveDraft(host, pane, '', field);
        return true;
      } catch (err) {
        toast((err as Error).message, 'error');
        return false;
      } finally {
        writing.current = null;
      }
    })();
    writing.current = run;
    return run;
  };
  const flushNow = useRef(flush);
  flushNow.current = flush;

  const update = (text: string) => {
    last.current = text;
    setValue(text);
    saveDraft(host, pane, text, field);
  };

  // An empty composer over the free-text option shows what the option holds: an answer just pasted
  // into a multiple-choice question stays in sight there, as the option shows it.
  const optionText = answer?.text ?? '';
  useEffect(() => {
    if (answer && !busy && optionText && (inputRef.current?.value ?? value) === '') {
      last.current = optionText;
      setValue(optionText);
    }
  }, [optionText, busy]);

  // While it shows, the dictation and the scratchpads write here.
  useEffect(() => {
    const target = {
      host,
      pane,
      field,
      insert: (text: string) => {
        const el = inputRef.current;
        if (!el) return;
        el.setRangeText(text, el.selectionStart, el.selectionEnd, 'end');
        update(el.value);
      },
      focus: () => inputRef.current?.focus({ preventScroll: true }),
      reload: () => {
        last.current = draftOf(host, pane, field);
        setValue(last.current);
      },
      flush: () => flushNow.current(),
    };
    composerAt.value = target;
    return () => {
      if (composerAt.value === target) composerAt.value = null;
    };
  }, [host, pane]);

  // A preview shown for an attachment goes with it: when the attachments change, and when the composer goes.
  const markersKey = markers.join('\n');
  useEffect(() => () => leave(), [markersKey]);

  // As high as its lines, wrapped ones included, from one row to its cap: measured again when the text changes.
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = '0px';
    setLines(Math.max(1, Math.round(el.scrollHeight / place.cellH)));
    el.style.height = '';
  }, [value, place.cellH, place.width, place.inset, place.maxRows]);

  /**
   * The answer typed into the free-text option: the option emptied first when it holds text (a paste
   * would add to it), then pasted, and in a single-choice question picked with Enter.
   */
  const submitAnswer = async (text: string, enter: boolean) => {
    setBusy(true);
    try {
      // A write on its way (flush) ends first, and what it left in the option is what is emptied here:
      // the screen may not show it yet.
      if (writing.current) await writing.current;
      const holds = written.current ?? answer?.text ?? '';
      if (holds && !(await onClearAnswer(holds, place.boxRows))) {
        toast('No se ha podido sustituir la respuesta', 'error');
        return;
      }
      update('');
      await api<PasteResult>('/api/paste', { host, pane, text, send: false });
      written.current = text;
      if (enter) onTerminal('\r');
    } catch (err) {
      restoreComposer(host, pane, text, field);
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const submit = async (send: boolean) => {
    const asked = inputRef.current?.value ?? value;
    if (busy || ceding.current || !asked.trim()) return;
    if (asked.length > COMPOSER_MAX_CHARS) return toast(`El mensaje pasa de ${COMPOSER_MAX_CHARS} caracteres`, 'error');
    // A question's free-text option holds no attachment, so no removal is waited for there.
    if (answer) return submitAnswer(asked, send && !answer.multi);
    setBusy(true);
    // The removal of an attachment on its way ends first: the paste would land between the attachments, and its Enter send the one going.
    if (!(await removed())) {
      // The attachment is still in the box: sending would take it with the text.
      setBusy(false);
      return toast('No se ha enviado: el adjunto no se ha quitado', 'error');
    }
    // The text as it is now: the owner may have written on while the removal ended.
    const text = inputRef.current?.value ?? value;
    if (!text.trim() || text.length > COMPOSER_MAX_CHARS) {
      setBusy(false);
      if (text.trim()) toast(`El mensaje pasa de ${COMPOSER_MAX_CHARS} caracteres`, 'error');
      return;
    }
    // Out of the composer and its draft before the hub answers: the paste can empty Claude Code's box,
    // and a composer shown again from the draft meanwhile must not hold the sent text.
    update('');
    onSend('start');
    try {
      const { sent } = await api<PasteResult>('/api/paste', { host, pane, text, send });
      onSend(sent ? 'sent' : 'over');
      if (!send) toast('Pegado sin enviar');
      else if (!sent) toast('No se ha enviado: Claude Code no está esperando');
      if (!sent) onPasted();
    } catch (err) {
      onSend('over');
      restoreComposer(host, pane, text);
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  /**
   * Cedes Claude Code's box to a menu: the text pasted without Enter and the key typed after it, both by
   * the hub, or with nothing to paste the whitespace and the key sent through the terminal. Until then the
   * composer covers the box and keeps what the owner types, letters in `el` and keys in `held`, which go
   * after the key (onCeded) if the terminal still shows this pane; otherwise the letters stay in its draft.
   * On a failure, the composer holds the text, the key and the letters typed meanwhile, in that order.
   */
  const cede = async ({ key, text }: MenuCede, el: HTMLTextAreaElement) => {
    ceding.current = true;
    held.current = [];
    setBusy(true);
    update('');
    // Read from this composer's own textarea: inputRef is shared, and points at another pane's after a switch.
    // Once unmounted, the draft holds what was typed here (onInput saved it), and nothing more is typed.
    const letters = () => (mounted.current ? el.value : draftOf(host, pane, field));
    const typed = () => cededKeys(letters(), held.current);
    const back = () => {
      if (mounted.current) update(text + key + el.value);
      else restoreComposer(host, pane, text + key, field, '');
    };
    const hand = (bytes: string, started: boolean) => {
      if (!onCeded(host, pane, bytes)) {
        if (started) onSend('over');
        return;
      }
      if (mounted.current) return update('');
      saveDraft(host, pane, '', field);
      composerOf(host, pane)?.reload();
    };
    try {
      if (!(await removed())) {
        back();
        toast('No se ha pegado: el adjunto no se ha quitado', 'error');
        return;
      }
      if (!text.trim()) return hand(text + key + typed(), false);
      onSend('cede');
      await api<PasteResult>('/api/paste', { host, pane, text, send: false, key } satisfies PasteRequest);
      hand(typed(), true);
    } catch (err) {
      onSend('over');
      back();
      toast((err as Error).message, 'error');
    } finally {
      ceding.current = false;
      setBusy(false);
    }
  };

  /** Cedes the box when this input typed `/` or `@` where it opens a menu (menuCede), `prev` being the value before it. */
  const cedeOn = (prev: string, el: HTMLTextAreaElement) => {
    if (answer || busy || ceding.current) return;
    const c = menuCede(prev, el.value, el.selectionEnd, markers.length > 0);
    if (!c) return;
    if (c.text.length > COMPOSER_MAX_CHARS) return toast(`El mensaje pasa de ${COMPOSER_MAX_CHARS} caracteres`, 'error');
    // The key leaves the field before the next paint, which also ends a composition.
    composing.current = null;
    el.value = c.text;
    void cede(c, el);
  };

  const onInput = (e: Event) => {
    const el = e.currentTarget as HTMLTextAreaElement;
    const prev = composing.current ?? last.current;
    update(el.value);
    // Text that was not typed never cedes: a paste, a drop. The dictation and the scratchpads fire no input.
    const kind = e instanceof InputEvent ? e.inputType : '';
    if (kind === 'insertFromPaste' || kind === 'insertFromDrop' || kind === 'insertFromYank') return;
    cedeOn(prev, el);
  };
  const onCompositionEnd = (e: CompositionEvent) => {
    const prev = composing.current;
    composing.current = null;
    if (prev !== null) cedeOn(prev, e.currentTarget as HTMLTextAreaElement);
  };

  /** Runs a key on the composer; false when the textarea keeps it (a letter, a new line, an editing key). */
  const runKey = (e: ComposerKeyEvent, el: HTMLTextAreaElement): boolean => {
    // While ceding, the keys for Claude Code wait for the key, in order with the letters (cededKeys).
    if (ceding.current) {
      const k = cedeKey(e, { empty: el.value === '', selection: el.selectionStart !== el.selectionEnd, mac: isMac, prefix: tmuxPrefix });
      if (k.kind === 'keep') return false;
      if (k.kind === 'terminal') onTerminal(k.seq);
      else held.current.push({ at: el.value.length, seq: k.seq });
      return true;
    }
    // While a send is on its way the composer is not empty for its keys: a second Enter must not reach Claude Code.
    const action = composerKey(e, {
      empty: el.value === '' && !busy,
      selection: el.selectionStart !== el.selectionEnd,
      mac: isMac,
      prefix: tmuxPrefix,
      attachments: markers.length > 0,
      answer: !!answer,
      firstLine: !el.value.slice(0, el.selectionStart).includes('\n'),
      lastLine: !el.value.slice(el.selectionEnd).includes('\n'),
    });
    if (action.kind === 'keep') return false;
    // Over a free-text option, a key that may leave it goes once the text is in it (D5); Esc, which drops the question, at once.
    if (action.kind === 'terminal' && answer && action.seq !== keySeq('esc')) {
      const seq = action.seq;
      void flush().then((ok) => ok && onTerminal(seq));
    } else if (action.kind === 'terminal') onTerminal(action.seq);
    else if (action.kind === 'remove') onRemove(markers.length - 1, markers[markers.length - 1]);
    else void submit(action.kind === 'send');
    return true;
  };
  /** What the last keydown said of the line break that may follow it (`lineBreakMark`), used up by the next input. */
  const lineBreak = useRef<LineBreakMark>(null);
  const onKeyDown = (e: KeyboardEvent) => {
    const handled = runKey(e, e.currentTarget as HTMLTextAreaElement);
    lineBreak.current = lineBreakMark(e, !handled);
    if (!handled) return;
    e.preventDefault();
    e.stopPropagation();
  };
  /**
   * A line break no keydown accounted for is an Enter (`lineBreakAction`): a phone's keyboard delivers
   * it while still composing a word, with a keydown composerKey keeps. It runs as a plain Enter, on the
   * text with the word in it.
   */
  const onBeforeInput = (e: InputEvent) => {
    const action = lineBreakAction(lineBreak.current, e.inputType);
    lineBreak.current = null;
    if (action === 'insert') return;
    e.preventDefault();
    if (action === 'cancel') return;
    const enter = { key: 'Enter', code: 'Enter', ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, isComposing: false, repeat: false };
    runKey(enter, e.currentTarget as HTMLTextAreaElement);
  };

  // The send button: a tap sends, a long press pastes without Enter. It never takes the keyboard from the textarea.
  const onSendDown = (e: PointerEvent) => {
    e.preventDefault();
    if (press.current) clearTimeout(press.current.timer);
    const p = { long: false, timer: setTimeout(() => {
      p.long = true;
      void submit(false);
    }, LONG_PRESS_MS) };
    press.current = p;
  };
  const cancelPress = () => {
    if (press.current) clearTimeout(press.current.timer);
  };
  const onSendClick = () => {
    const p = press.current;
    press.current = null;
    if (p) clearTimeout(p.timer);
    if (p?.long || ceding.current) return;
    // Nothing written: Enter for Claude Code, which sends the attachments in its box alone.
    if ((inputRef.current?.value ?? value) === '') onTerminal('\r');
    else void submit(true);
  };

  const views = markers.map(markerView);
  // Never lower than Claude Code's box: a box whose markers wrap, or that holds the text being sent, stays covered.
  const rows = Math.max(Math.min(lines, place.maxRows), place.boxRows);
  const height = rows * place.cellH;
  const top = place.y + place.boxRows * place.cellH - height;
  // Taller than Claude Code's box, it draws the box's top rule over the row above, as Claude Code would;
  // over a question's option there is no rule to draw.
  const grown = rows > place.boxRows && !answer;
  return (
    <div
      class={`composer ${grown ? 'grown' : ''} ${aside ? 'aside' : ''} ${place.waiting ? 'waiting' : ''}`}
      style={{ left: `${place.x - place.gutter}px`, top: `${top}px`, width: `${place.width + place.gutter}px`, height: `${height}px`, paddingLeft: `${place.gutter}px`, paddingRight: `${place.inset}px`, '--cell-h': `${place.cellH}px`, fontFamily: font.family, fontSize: `${font.size}px`, background: font.background, color: font.foreground }}
    >
      {place.gutter > 0 && !scrolled && (
        <span class="composer-prompt" aria-hidden="true">
          {prompt}
        </span>
      )}
      {views.length > 0 && (
        // Above the text and its gutter, over the whole rule, growing upward. A press here never moves the keyboard: the text keeps it, or not.
        <div class="composer-attachments" role="group" aria-label="Adjuntos" style={{ paddingLeft: `${place.gutter}px`, right: `${place.inset}px` }}>
          {views.map((v, i) => {
            const marker = markers[i];
            const file = v.path !== undefined || v.image !== undefined;
            const body = (
              <>
                <TypeIcon type={v.type} />
                <span class="composer-attachment-label">{v.label}</span>
              </>
            );
            return (
              <span key={`${i}:${marker}`} class="composer-attachment">
                {file ? (
                  <button
                    type="button"
                    class="composer-attachment-open"
                    aria-label={`Abrir ${v.label}`}
                    onPointerDown={(e) => e.preventDefault()}
                    onMouseEnter={(e) => hover(e, marker)}
                    onMouseLeave={leave}
                    onClick={() => open(marker)}
                  >
                    {body}
                  </button>
                ) : (
                  <span class="composer-attachment-open" onPointerDown={(e) => e.preventDefault()}>
                    {body}
                  </span>
                )}
                <button
                  type="button"
                  class="composer-attachment-x"
                  aria-label={`Quitar ${v.label}`}
                  title="Quitar"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove(i, marker);
                  }}
                >
                  <IconClose />
                </button>
              </span>
            );
          })}
        </div>
      )}
      <textarea
        ref={inputRef}
        class="composer-input"
        aria-label={answer ? 'Respuesta para Claude Code' : 'Mensaje para Claude Code'}
        value={value}
        rows={1}
        style={{ overflowY: lines > place.maxRows ? 'auto' : 'hidden' }}
        autocapitalize="sentences"
        autocomplete="off"
        spellcheck
        enterkeyhint="send"
        onInput={onInput}
        onCompositionStart={(e) => {
          composing.current = e.currentTarget.value;
        }}
        onCompositionEnd={onCompositionEnd}
        onKeyDown={onKeyDown}
        onBeforeInput={onBeforeInput}
        onFocus={onFocus}
        onBlur={(e) => {
          // Not when it leaves the page: the cursor moved on, or another pane shows, and a write would land there.
          if (mounted.current && e.currentTarget.isConnected) void flush();
        }}
        onScroll={(e) => {
          // Below its cap every line shows: the pixel a font's line box overflows by must not scroll it.
          const el = e.currentTarget;
          if (lines <= place.maxRows && el.scrollTop) el.scrollTop = 0;
          setScrolled(el.scrollTop >= place.cellH / 2);
        }}
      />
      <button
        type="button"
        class="composer-send"
        aria-label="Enviar"
        title="Enviar (mantén pulsado para pegar sin enviar)"
        disabled={busy || (value === '' ? !markers.length : !value.trim())}
        onPointerDown={onSendDown}
        onPointerLeave={cancelPress}
        onPointerCancel={cancelPress}
        onClick={onSendClick}
      >
        <IconSend />
      </button>
    </div>
  );
}
