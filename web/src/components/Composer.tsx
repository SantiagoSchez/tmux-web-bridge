import type { RefObject } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { COMPOSER_MAX_CHARS, composerKey } from '../../../shared/composer';
import type { PasteResult } from '../../../shared/types';
import { api } from '../api';
import { composerAt, draftOf, saveDraft } from '../composer';
import { isTouch } from '../prefs';
import { isMac } from '../shortcuts';
import { toast } from '../state';

/** Held this long, the send button pastes without Enter. */
const LONG_PRESS_MS = 500;

/** Where the composer goes, in pixels of `.term-main`: over the text area of Claude Code's box, cell for cell. */
export interface ComposerPlace {
  /** Left and top of the box's first text cell. */
  x: number;
  y: number;
  /** From there to the box's right end. */
  width: number;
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
  font: { family: string; size: number; background: string; foreground: string };
  /** The textarea, for the terminal to hand it the keyboard. */
  inputRef: RefObject<HTMLTextAreaElement | null>;
  /** Bytes for the pane: the keys the composer leaves to Claude Code (composerKey). */
  onTerminal: (seq: string) => void;
  /** The text went into Claude Code's box without Enter: the composer steps aside and the terminal takes the keyboard. */
  onPasted: () => void;
}

/**
 * The composer: the panel's own text field over Claude Code's empty input box. What is written
 * stays here (and in the pane's draft) until it is sent in one paste (POST /api/paste), with
 * Enter only when Claude Code takes it. Mounted by TerminalView only while composerShows finds
 * the box, keyed by pane.
 */
export function Composer({ host, pane, place, markers, font, inputRef, onTerminal, onPasted }: Props) {
  const [value, setValue] = useState(() => draftOf(host, pane));
  const [height, setHeight] = useState(place.cellH);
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
    const lines = Math.max(1, Math.round(el.scrollHeight / place.cellH));
    el.style.height = '';
    setHeight(Math.min(lines, place.maxRows) * place.cellH);
  }, [value, place.cellH, place.width, place.maxRows]);

  const submit = async (send: boolean) => {
    const text = inputRef.current?.value ?? value;
    if (busy || !text.trim()) return;
    if (text.length > COMPOSER_MAX_CHARS) return toast(`El mensaje pasa de ${COMPOSER_MAX_CHARS} caracteres`, 'error');
    setBusy(true);
    try {
      const { sent } = await api<PasteResult>('/api/paste', { host, pane, text, send });
      update('');
      if (!send) toast('Pegado sin enviar');
      else if (!sent) toast('No se ha enviado: Claude Code no está esperando');
      if (!sent) onPasted();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const el = e.currentTarget as HTMLTextAreaElement;
    const action = composerKey(e, { empty: el.value === '', selection: el.selectionStart !== el.selectionEnd, mac: isMac, touch: isTouch });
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
    if (!p?.long) void submit(true);
  };

  const prefix = markers.length ? `${markers.join(' ')} ` : '';
  const top = place.y + place.boxRows * place.cellH - height;
  return (
    <div
      class="composer"
      style={{ left: `${place.x}px`, top: `${top}px`, width: `${place.width}px`, height: `${height}px`, '--cell-h': `${place.cellH}px`, fontFamily: font.family, fontSize: `${font.size}px`, background: font.background, color: font.foreground }}
    >
      {prefix && !scrolled && (
        <span class="composer-markers" aria-label={`Adjuntos: ${markers.join(', ')}`}>
          {markers.join(' ')}
        </span>
      )}
      <textarea
        ref={inputRef}
        class="composer-input"
        aria-label="Mensaje para Claude Code"
        value={value}
        rows={1}
        style={{ textIndent: prefix ? `${[...prefix].length}ch` : undefined }}
        autocapitalize="sentences"
        autocomplete="off"
        spellcheck
        enterkeyhint="enter"
        onInput={(e) => update(e.currentTarget.value)}
        onKeyDown={onKeyDown}
        onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 0)}
      />
      <button
        type="button"
        class="composer-send"
        aria-label="Enviar"
        title="Enviar (mantén pulsado para pegar sin enviar)"
        disabled={busy || !value.trim()}
        onPointerDown={onSendDown}
        onPointerLeave={cancelPress}
        onPointerCancel={cancelPress}
        onClick={onSendClick}
      >
        ➤
      </button>
    </div>
  );
}
