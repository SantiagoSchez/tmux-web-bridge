import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { DEFAULT_DICTATION_SHORTCUT, dictationShortcutOf } from '../../../shared/dictation';
import {
  formatModifiers,
  modifiersRefusal,
  NUMBER_SHORTCUT_IDS,
  NUMBER_SHORTCUTS,
  numberCombinations,
  numberModifiers,
  PANEL_SHORTCUT_IDS,
  PANEL_SHORTCUTS,
  panelDefault,
  panelShortcut,
  serializeModifiers,
  serializeShortcut,
  shortcutClash,
  shortcutRefusal,
  type NumberShortcutId,
  type PanelShortcutId,
  type Shortcut,
} from '../../../shared/shortcuts';
import { isDesktop, prefs, setPref } from '../prefs';
import { isAltGr, isMac, numberModifiersOf, recordingShortcut, shortcutFromEvent, shortcutOf, shortcutText } from '../shortcuts';
import { hubSettings } from '../state';
import { hub } from '../ws';
import { ScopeLabel } from './ScopeLabel';

type Taken = { label: string; shortcut: Shortcut };

const DICTATION = 'Dictado';

/** What pressing a key while a row listens would set, or why it cannot. */
type Pressed = { set: string } | { refused: string };

/** What a row shows of its shortcut and how it changes: a combination, or the modifiers of a number shortcut. */
interface Keys {
  /** The shortcut as this device names it, and the default «Restablecer» brings back. */
  shown: string;
  fallbackShown: string;
  byDefault: boolean;
  /** What the row asks for while it listens. */
  prompt: string;
  read: (e: KeyboardEvent) => Pressed;
  /** Why the default cannot be restored now, or null. */
  resetWhy: string | null;
}

/** A combination that opens or does one thing. */
function combination(value: Shortcut, fallback: Shortcut, taken: Taken[]): Keys {
  return {
    shown: shortcutText(value),
    fallbackShown: shortcutText(fallback),
    byDefault: serializeShortcut(value) === serializeShortcut(fallback),
    prompt: 'Pulsa la combinación…',
    read: (e) => {
      const sc = shortcutFromEvent(e);
      const why = shortcutRefusal(sc, taken);
      return why ? { refused: `${shortcutText(sc)}: ${why}` } : { set: serializeShortcut(sc) };
    },
    resetWhy: shortcutRefusal(fallback, taken),
  };
}

/** The modifiers of a family of number shortcuts, pressed with any of its numbers. */
function numberFamily(id: NumberShortcutId, taken: Taken[]): Keys {
  const value = numberModifiersOf(id);
  const fallback = numberModifiers(id, undefined, isMac);
  const families = NUMBER_SHORTCUT_IDS.filter((other) => other !== id).map((other) => ({ label: NUMBER_SHORTCUTS[other].label, modifiers: numberModifiersOf(other) }));
  return {
    shown: formatModifiers(value, isMac),
    fallbackShown: formatModifiers(fallback, isMac),
    byDefault: serializeModifiers(value) === serializeModifiers(fallback),
    prompt: 'Pulsa los modificadores y un número…',
    read: (e) => {
      const sc = shortcutFromEvent(e);
      if (isAltGr(e)) return { refused: 'AltGr escribe caracteres: usa otros modificadores.' };
      if (!/^Digit[1-9]$/.test(sc.code)) return { refused: `${shortcutText(sc)}: falta un número del 1 al 9.` };
      const why = modifiersRefusal(sc, isMac, families, taken);
      return why ? { refused: `${formatModifiers(sc, isMac)}: ${why}` } : { set: serializeModifiers(sc) };
    },
    resetWhy: modifiersRefusal(fallback, isMac, families, taken),
  };
}

/**
 * One shortcut, changed by pressing «Cambiar» and then the new keys (Escape cancels), and
 * «Restablecer» back to its default while it is another. Keys, or a default, that would
 * type, that the terminal or the quick note's colours use, or that another shortcut holds
 * are refused with the reason. While it listens, no shortcut of the panel acts.
 */
function ShortcutRow(props: { id: string; label: string; desc?: string; keys: Keys; onChange: (v: string | null) => void; note?: string | null }) {
  const { id, label, keys } = props;
  const listening = recordingShortcut.value === id;
  const [problem, setProblem] = useState<string | null>(null);
  // Read by the listener, so a re-render (a hub broadcast) does not restart it.
  const latest = useRef(props);
  latest.current = props;
  // With the frame that shows it, not after: what is pressed next is this row's only while it says so.
  useLayoutEffect(() => {
    if (!listening) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat || ['Control', 'Shift', 'Alt', 'Meta', 'AltGraph', 'CapsLock'].includes(e.key)) return;
      if (e.key === 'Escape' && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) {
        recordingShortcut.value = null;
        return;
      }
      const pressed = latest.current.keys.read(e);
      setProblem('refused' in pressed ? pressed.refused : null);
      if ('refused' in pressed) return;
      latest.current.onChange(pressed.set);
      recordingShortcut.value = null;
    };
    globalThis.addEventListener('keydown', onKey, { capture: true });
    return () => {
      globalThis.removeEventListener('keydown', onKey, { capture: true });
      if (recordingShortcut.value === id) recordingShortcut.value = null;
      setProblem(null);
    };
  }, [listening]);
  // A refused «Restablecer» is explained while the reason holds: once the other shortcut moves, it goes.
  const [resetTried, setResetTried] = useState(false);
  const { resetWhy, byDefault } = keys;
  useEffect(() => {
    if (!resetWhy) setResetTried(false);
  }, [resetWhy]);
  const reset = () => {
    setProblem(null);
    setResetTried(!!resetWhy);
    if (!resetWhy) props.onChange(null);
  };
  const resetProblem = resetTried && !byDefault && resetWhy && `«Restablecer» no se puede: ${keys.fallbackShown} ${resetWhy}`;
  return (
    <section class="setting shortcut-row">
      <h3>{label}</h3>
      {props.desc && <p class="dim small">{props.desc}</p>}
      <div class="row-btns">
        <kbd class="shortcut">{listening ? keys.prompt : keys.shown}</kbd>
        {listening ? (
          <button class="btn" onClick={() => (recordingShortcut.value = null)}>
            Cancelar
          </button>
        ) : (
          <button
            class="btn"
            onClick={() => {
              setProblem(null);
              setResetTried(false);
              recordingShortcut.value = id;
            }}
          >
            Cambiar
          </button>
        )}
        {!listening && !byDefault && (
          <button class="btn" onClick={reset}>
            Restablecer
          </button>
        )}
      </div>
      {(problem || resetProblem) && <p class="settings-state small">{problem || resetProblem}</p>}
      {props.note && <p class="settings-state small">{props.note}</p>}
    </section>
  );
}

/**
 * Ajustes › Atajos: the panel's shortcuts and the modifiers of the number ones, kept on
 * this device, and the dictation's, kept by the hub for every device.
 */
export function ShortcutSettings() {
  const s = hubSettings.value;
  const saved = prefs.value.shortcuts;
  const panel = PANEL_SHORTCUT_IDS.map((id) => ({ id, label: PANEL_SHORTCUTS[id].label, shortcut: shortcutOf(id) }));
  const dictation = dictationShortcutOf(s?.dictationShortcut);
  const all: (Taken & { id: string })[] = [...panel, { id: 'dictation', label: DICTATION, shortcut: dictation }];
  const others = (id: string) => all.filter((t) => t.id !== id);
  const numbers = NUMBER_SHORTCUT_IDS.flatMap((id) => numberCombinations(NUMBER_SHORTCUTS[id].label, numberModifiersOf(id)));
  const setPanel = (id: PanelShortcutId, v: string | null) => {
    const next = { ...saved };
    if (v === null || v === panelDefault(id, isMac)) delete next[id];
    else next[id] = v;
    setPref('shortcuts', next);
  };
  const setNumbers = (id: NumberShortcutId, v: string | null) => {
    const next = { ...prefs.value.numberShortcuts };
    if (v === null || v === NUMBER_SHORTCUTS[id].byDefault) delete next[id];
    else next[id] = v;
    setPref('numberShortcuts', next);
  };
  // The folds act only on a wide window (bindShortcuts): on a narrow one they take no key from another shortcut.
  const acting = panel.filter((t) => isDesktop.value || (t.id !== 'foldList' && t.id !== 'foldPads'));
  const dictationClash = shortcutClash(dictation, [...acting, ...numbers]);
  // The board is checked last: a combination it shares with another panel shortcut (saved before the board had one) acts as that one.
  const tasksClash = shortcutClash(shortcutOf('tasks'), acting.filter((t) => t.id !== 'tasks'));
  return (
    <>
      <ScopeLabel scope="device" />
      {panel.map((p) => (
        <ShortcutRow
          key={p.id}
          id={p.id}
          label={p.label}
          keys={combination(p.shortcut, panelShortcut(p.id, undefined, isMac), [...others(p.id), ...numbers])}
          onChange={(v) => setPanel(p.id, v)}
          note={p.id === 'tasks' && tasksClash ? `En este dispositivo coincide con «${tasksClash}», que es el que actúa.` : null}
        />
      ))}
      {NUMBER_SHORTCUT_IDS.map((id) => (
        <ShortcutRow key={id} id={id} label={NUMBER_SHORTCUTS[id].label} desc={NUMBER_SHORTCUTS[id].desc} keys={numberFamily(id, all)} onChange={(v) => setNumbers(id, v)} />
      ))}
      {s && <ScopeLabel scope="all" />}
      {s && (
        <ShortcutRow
          id="dictation"
          label={DICTATION}
          desc={`Vale para todos tus dispositivos.${s.dictation ? '' : ' El dictado está desactivado (Ajustes › Dictado).'}`}
          keys={combination(dictation, dictationShortcutOf(DEFAULT_DICTATION_SHORTCUT), [...others('dictation'), ...numbers])}
          onChange={(v) => hub.send({ t: 'settings', settings: { dictationShortcut: v ?? DEFAULT_DICTATION_SHORTCUT } })}
          note={dictationClash && `En este dispositivo coincide con «${dictationClash}», que es el que actúa.`}
        />
      )}
    </>
  );
}
