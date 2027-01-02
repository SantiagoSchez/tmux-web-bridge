import { useEffect, useRef, useState } from 'preact/hooks';
import { MIN_HOLD_MS } from '../../../shared/dictation';
import { formatShortcut } from '../../../shared/shortcuts';
import { isMac } from '../prefs';
import { cancelDictation, dictating, startDictation, stopDictation, toggleDictation, type DictationTarget } from '../recorder';

function clock(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** How far past the button the finger can wander before letting go discards. */
const SLOP = 24;

type Props = { target: DictationTarget; class: string; onPointerDown?: (e: Event) => void };

/**
 * The dictation a button shows: a pane's, which the keys drive even under a form, and on a field's button
 * its own too, never another field's.
 */
function shown(target: DictationTarget) {
  const d = dictating.value;
  return d && (d.target === target || d.target.pane) ? d : null;
}

/**
 * The recording's ● m:ss. It redraws itself: @preact/signals skips a component that
 * reads a signal when its props do not change, so a tick in a parent would not reach it.
 */
function RecClock({ since }: { since: number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 500);
    return () => clearInterval(t);
  }, []);
  return <>● {clock(Date.now() - since)}</>;
}

/**
 * 🎤: dictate into its target, each phrase in as soon as it is heard: a pane gets it typed (without Enter, unless
 * «Enviar al terminar» sends the end of it to Claude Code waiting), a field at its cursor. Hold mode: talk while pressing it,
 * let go to end, slide off it to stop and drop the phrase not in yet. Tap mode: tap to start, tap again to end, ✕ to stop.
 * Between the end and the hub's last word (the last phrase, the cleanup) it shows the ring. A field's button also shows,
 * and ends, a dictation into a pane still going when its form opened. The mode and the shortcut are the target's
 * configuration; with no mode there is no dictation and no button. onPointerDown lets
 * what is under it keep the phone keyboard as it is.
 */
export function MicButton(props: Props) {
  const d = shown(props.target);
  const { config } = props.target;
  const mode = config.button();
  if (!mode) return null;
  const shortcut = formatShortcut(config.shortcut(), isMac);
  // Only a pane's dictation can end with Enter: the words are those of the dictation shown.
  const sends = !!(d?.target ?? props.target).pane;

  if (d?.phase === 'sending') {
    return (
      <button type="button" class={`${props.class} mic busy`} disabled aria-label="Terminando el dictado" title="Terminando el dictado…">
        <span class="mic-spinner" aria-hidden="true" />
      </button>
    );
  }
  if (mode === 'hold') return <HoldMic {...props} shortcut={shortcut} />;
  if (d?.phase === 'recording') {
    return (
      <>
        <button
          type="button"
          class={`${props.class} mic rec`}
          aria-label={sends ? 'Parar y enviar el dictado' : 'Parar el dictado'}
          title={`${sends ? 'Parar y enviar' : 'Parar'} (${shortcut})`}
          onPointerDown={props.onPointerDown}
          onClick={() => toggleDictation(props.target)}
        >
          <RecClock since={d.since} />
        </button>
        <button type="button" class={props.class} aria-label="Descartar el dictado" title="Descartar (Esc)" onPointerDown={props.onPointerDown} onClick={cancelDictation}>
          ✕
        </button>
      </>
    );
  }
  return (
    <button
      type="button"
      class={`${props.class} mic`}
      aria-label="Dictar"
      title={`Dictar (${shortcut})`}
      onPointerDown={props.onPointerDown}
      onClick={() => toggleDictation(props.target)}
    >
      🎤
    </button>
  );
}

/** One button for the whole gesture: the pointer stays captured by it while it changes look. */
function HoldMic(props: Props & { shortcut: string }) {
  const d = shown(props.target);
  const press = useRef<{ id: number; at: number; box: DOMRect; out: boolean } | null>(null);
  const [out, setOut] = useState<boolean | null>(null);
  const recording = d?.phase === 'recording';

  const down = (e: PointerEvent) => {
    props.onPointerDown?.(e);
    if (e.button !== 0 || press.current) return;
    // Recording with no press here (the shortcut, or a pane's under a form): this one ends it, and its release does nothing.
    if (recording) return stopDictation();
    if (dictating.value) return;
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    press.current = { id: e.pointerId, at: Date.now(), box: el.getBoundingClientRect(), out: false };
    setOut(false);
    void startDictation(props.target);
  };
  const move = (e: PointerEvent) => {
    const p = press.current;
    if (!p || e.pointerId !== p.id) return;
    const b = p.box;
    const away = e.clientX < b.left - SLOP || e.clientX > b.right + SLOP || e.clientY < b.top - SLOP || e.clientY > b.bottom + SLOP;
    if (away !== p.out) {
      p.out = away;
      setOut(away);
    }
  };
  const up = (e: PointerEvent) => {
    const p = press.current;
    if (!p || e.pointerId !== p.id) return;
    press.current = null;
    setOut(null);
    if (e.type === 'pointercancel' || p.out) return cancelDictation();
    if (Date.now() - p.at < MIN_HOLD_MS) {
      cancelDictation();
      return props.target.config.notice('Mantén pulsado 🎤 mientras hablas');
    }
    stopDictation();
  };

  const held = out !== null;
  const ends = (d?.target ?? props.target).pane ? 'enviar' : 'terminar';
  const label = out ? '✕ suelta' : recording ? <RecClock since={d.since} /> : '🎤';
  return (
    <button
      type="button"
      class={`${props.class} mic hold ${held || recording ? 'rec' : ''} ${out ? 'discard' : ''}`}
      aria-label={held ? (out ? 'Suelta para descartar el dictado' : `Suelta para ${ends} el dictado`) : 'Mantén pulsado para dictar'}
      title={`Mantén pulsado para dictar, suelta para ${ends} (o ${props.shortcut})`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onContextMenu={(e) => e.preventDefault()}
    >
      {label}
    </button>
  );
}
