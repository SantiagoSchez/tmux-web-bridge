import type { RefObject } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { COMPOSER_MAX_CHARS, composerKey } from '../../../shared/composer';
import type { PasteResult } from '../../../shared/types';
import { api } from '../api';
import { composerAt, draftOf, restoreComposer, saveDraft } from '../composer';
import { isTouch } from '../prefs';
import { isMac } from '../shortcuts';
import { toast } from '../state';
import { IconSend } from './icons';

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
}

interface Props {
  host: string;
  pane: string;
  place: ComposerPlace;
  /** The attachment markers in Claude Code's box, shown fixed before the text. */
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
  /** The terminal keeps the keyboard after the tmux prefix: the composer shows dimmed. */
  aside: boolean;
  /** The textarea took the focus (a tap or a click on it ends the terminal's hold). */
  onFocus: () => void;
}

/**
 * The composer: the panel's own text field over Claude Code's empty input box. What is written
 * stays here (and in the pane's draft) until it is sent in one paste (POST /api/paste), with
 * Enter only when Claude Code takes it. Mounted by TerminalView only while composerShows finds
 * the box, keyed by pane.
 */
export function Composer({ host, pane, place, markers, prompt, font, inputRef, tmuxPrefix, onTerminal, onPasted, aside, onFocus }: Props) {
  const [value, setValue] = useState(() => draftOf(host, pane));
  const [lines, setLines] = useState(1);
  const [busy, setBusy] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const press = useRef<{ timer: ReturnType<typeof setTimeout>; long: boolean } | null>(null);

  const update = (text: string) => {
    setValue(text);
    saveDraft(host, pane, text);
  };

  // While it shows, the dictation and the scratchpads write here.
  useEffect(() => {
    const target = {
      host,
      pane,
      insert: (text: string) => {
        const el = inputRef.current;
        if (!el) return;
        el.setRangeText(text, el.selectionStart, el.selectionEnd, 'end');
        update(el.value);
      },
      focus: () => inputRef.current?.focus({ preventScroll: true }),
      reload: () => setValue(draftOf(host, pane)),
    };
    composerAt.value = target;
    return () => {
      if (composerAt.value === target) composerAt.value = null;
    };
  }, [host, pane]);

  // As high as its lines, wrapped ones included, from one row to its cap.
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = '0px';
    setLines(Math.max(1, Math.round(el.scrollHeight / place.cellH)));
    el.style.height = '';
  }, [value, place.cellH, place.width, place.inset, place.maxRows]);

  const submit = async (send: boolean) => {
    const text = inputRef.current?.value ?? value;
    if (busy || !text.trim()) return;
    if (text.length > COMPOSER_MAX_CHARS) return toast(`El mensaje pasa de ${COMPOSER_MAX_CHARS} caracteres`, 'error');
    setBusy(true);
    // Out of the composer and its draft before the hub answers: the paste can empty Claude Code's box,
    // and a composer shown again from the draft meanwhile must not hold the sent text.
    update('');
    try {
      const { sent } = await api<PasteResult>('/api/paste', { host, pane, text, send });
      if (!send) toast('Pegado sin enviar');
      else if (!sent) toast('No se ha enviado: Claude Code no está esperando');
      if (!sent) onPasted();
    } catch (err) {
      restoreComposer(host, pane, text);
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const el = e.currentTarget as HTMLTextAreaElement;
    // While a send is on its way the composer is not empty for its keys: a second Enter must not reach Claude Code.
    const action = composerKey(e, { empty: el.value === '' && !busy, selection: el.selectionStart !== el.selectionEnd, mac: isMac, touch: isTouch, prefix: tmuxPrefix });
    if (action.kind === 'keep') return;
    e.preventDefault();
    e.stopPropagation();
    if (action.kind === 'terminal') onTerminal(action.seq);
    else void submit(action.kind === 'send');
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
    if (p?.long) return;
    // Nothing written: Enter for Claude Code, which sends the attachments in its box alone.
    if ((inputRef.current?.value ?? value) === '') onTerminal('\r');
    else void submit(true);
  };

  const prefix = markers.length ? `${markers.join(' ')} ` : '';
  const rows = Math.min(lines, place.maxRows);
  const height = rows * place.cellH;
  const top = place.y + place.boxRows * place.cellH - height;
  // Taller than Claude Code's box, it draws the box's top rule over the row above, as Claude Code would.
  const grown = rows > place.boxRows;
  return (
    <div
      class={`composer ${grown ? 'grown' : ''} ${aside ? 'aside' : ''}`}
      style={{ left: `${place.x - place.gutter}px`, top: `${top}px`, width: `${place.width + place.gutter}px`, height: `${height}px`, paddingLeft: `${place.gutter}px`, paddingRight: `${place.inset}px`, '--cell-h': `${place.cellH}px`, fontFamily: font.family, fontSize: `${font.size}px`, background: font.background, color: font.foreground }}
    >
      {place.gutter > 0 && !scrolled && (
        <span class="composer-prompt" aria-hidden="true">
          {prompt}
        </span>
      )}
      {prefix && !scrolled && (
        <span class="composer-markers" style={{ left: `${place.gutter}px` }} aria-label={`Adjuntos: ${markers.join(', ')}`}>
          {markers.join(' ')}
        </span>
      )}
      <textarea
        ref={inputRef}
        class="composer-input"
        aria-label="Mensaje para Claude Code"
        value={value}
        rows={1}
        style={{ textIndent: prefix ? `${[...prefix].length}ch` : undefined, overflowY: lines > place.maxRows ? 'auto' : 'hidden' }}
        autocapitalize="sentences"
        autocomplete="off"
        spellcheck
        enterkeyhint="enter"
        onInput={(e) => update(e.currentTarget.value)}
        onKeyDown={onKeyDown}
        onFocus={onFocus}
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
