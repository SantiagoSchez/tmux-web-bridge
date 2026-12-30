/**
 * The panel's keyboard shortcuts: how a combination is written down, which ones are
 * refused, the configurable shortcuts and their defaults, the families of number
 * shortcuts and their modifiers, and how all of them are shown. Shared by the hub (which
 * checks the dictation shortcut it keeps) and the panel.
 */

/**
 * A keyboard shortcut as it is kept: the modifiers in this order, then the key's
 * KeyboardEvent.code (where it is on the keyboard, whatever the layout), joined by "+":
 * "ctrl+shift+Space", "alt+KeyD", "F9".
 */
export interface Shortcut {
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
  meta: boolean;
  code: string;
}

const MODS = ['ctrl', 'alt', 'shift', 'meta'] as const;
const CODE = /^(Key[A-Z]|Digit[0-9]|F([1-9]|1[0-2])|Space|Enter|Backspace|Tab|Insert|Delete|Home|End|PageUp|PageDown|Arrow(Up|Down|Left|Right)|Backquote|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|IntlBackslash)$/;

export function parseShortcut(raw: string): Shortcut | null {
  const parts = raw.split('+');
  const code = parts.pop() ?? '';
  if (!CODE.test(code)) return null;
  const sc: Shortcut = { ctrl: false, alt: false, shift: false, meta: false, code };
  let last = -1;
  for (const p of parts) {
    const i = MODS.indexOf(p as (typeof MODS)[number]);
    if (i <= last) return null; // unknown, repeated or out of order: not one we wrote
    sc[MODS[i]] = true;
    last = i;
  }
  return shortcutProblem(sc) ? null : sc;
}

export function serializeShortcut(sc: Shortcut): string {
  return [...MODS.filter((m) => sc[m]), sc.code].join('+');
}

/**
 * Why a combination cannot be a shortcut, or null when it can. Without Ctrl, Alt or Cmd
 * (F1–F12 aside) it would type into the pane; Ctrl+letter is the terminal's (Ctrl+C,
 * Ctrl+R…); Ctrl with a number is kept for the number shortcuts, whatever their modifiers,
 * as the hub checks the dictation's without knowing each device's; Alt+1…5 choose the
 * colour in the quick note. A clash with another shortcut, the number ones of this device
 * included (`numberCombinations`), is `shortcutClash`'s.
 */
export function shortcutProblem(sc: Shortcut): string | null {
  const fn = /^F\d+$/.test(sc.code);
  if (!sc.ctrl && !sc.alt && !sc.meta && !fn) return 'Necesita Ctrl, Alt o Cmd (o una tecla F1–F12): si no, se escribiría en el terminal.';
  if (sc.ctrl && !sc.alt && !sc.shift && !sc.meta && /^Key/.test(sc.code)) return 'Ctrl con una letra es del terminal (Ctrl+C, Ctrl+R…): añade Shift o Alt.';
  if (sc.ctrl && !sc.meta && /^Digit[1-9]$/.test(sc.code)) return 'Ctrl con un número está reservado a los atajos numéricos de la app (ventana, espacio y máquina).';
  if (sc.alt && !sc.ctrl && !sc.shift && !sc.meta && /^Digit[1-5]$/.test(sc.code)) return 'Alt con un número del 1 al 5 elige el color en la nota rápida.';
  return null;
}

/** The shortcuts each device can change, kept in its preferences, in the order the settings list them. */
export const PANEL_SHORTCUT_IDS = ['search', 'foldList', 'foldPads', 'quickNote', 'tasks', 'nextTab', 'prevTab'] as const;
export type PanelShortcutId = (typeof PANEL_SHORTCUT_IDS)[number];

/** Each configurable panel shortcut: its name in the settings and its defaults on a Mac and elsewhere. */
export const PANEL_SHORTCUTS: Readonly<Record<PanelShortcutId, { label: string; mac: string; other: string }>> = {
  search: { label: 'Buscar', mac: 'meta+KeyK', other: 'ctrl+shift+KeyK' },
  foldList: { label: 'Plegar la lista', mac: 'meta+KeyB', other: 'ctrl+shift+KeyB' },
  foldPads: { label: 'Plegar los scratchpads', mac: 'meta+Period', other: 'ctrl+shift+Period' },
  quickNote: { label: 'Nota rápida', mac: 'ctrl+alt+KeyN', other: 'ctrl+alt+KeyN' },
  tasks: { label: 'Abrir el tablero «Agentes»', mac: 'ctrl+alt+KeyT', other: 'ctrl+shift+KeyL' },
  // A browser tab keeps Ctrl+Tab for itself; an installed app's window may hand it over.
  nextTab: { label: 'Pestaña siguiente de la ventana', mac: 'ctrl+Tab', other: 'ctrl+Tab' },
  prevTab: { label: 'Pestaña anterior de la ventana', mac: 'ctrl+shift+Tab', other: 'ctrl+shift+Tab' },
};

/** The default combination of a panel shortcut on a Mac or another computer. */
export function panelDefault(id: PanelShortcutId, mac: boolean): string {
  return mac ? PANEL_SHORTCUTS[id].mac : PANEL_SHORTCUTS[id].other;
}

/** A panel shortcut: the saved combination when it is a valid one, else the default of the device's kind. */
export function panelShortcut(id: PanelShortcutId, saved: string | undefined, mac: boolean): Shortcut {
  return (saved !== undefined && parseShortcut(saved)) || parseShortcut(panelDefault(id, mac))!;
}

/** Whether a key event is this combination: the same key and exactly the same modifiers. */
export function matchesShortcut(e: { code: string; ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey: boolean }, sc: Shortcut): boolean {
  return e.code === sc.code && e.ctrlKey === sc.ctrl && e.altKey === sc.alt && e.shiftKey === sc.shift && e.metaKey === sc.meta;
}

/** The label of the shortcut in `taken` that already uses this combination, or null. */
export function shortcutClash(sc: Shortcut, taken: readonly { label: string; shortcut: Shortcut }[]): string | null {
  const key = serializeShortcut(sc);
  return taken.find((t) => serializeShortcut(t.shortcut) === key)?.label ?? null;
}

/**
 * Why a combination cannot be set, as a new one or by «Restablecer»: a combination
 * `parseShortcut` refuses (with `shortcutProblem`'s reason), or one `taken` already uses.
 * Null when it can.
 */
export function shortcutRefusal(sc: Shortcut, taken: readonly { label: string; shortcut: Shortcut }[]): string | null {
  if (!parseShortcut(serializeShortcut(sc))) return shortcutProblem(sc) ?? 'Esa tecla no se puede usar.';
  const clash = shortcutClash(sc, taken);
  return clash ? `ya es «${clash}».` : null;
}

const KEY_NAMES: Record<string, string> = {
  Space: 'Espacio', Enter: 'Enter', Backspace: '⌫', Tab: 'Tab', Insert: 'Insert', Delete: 'Supr', Home: 'Inicio', End: 'Fin', PageUp: 'RePág', PageDown: 'AvPág',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']',
  Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', IntlBackslash: '<',
};

/** A combination as the keyboard names it: «⌃⌥N», «⌘.» on a Mac (its symbols in its order), «Ctrl+Alt+N» elsewhere. */
export function formatShortcut(sc: Shortcut, mac: boolean): string {
  const key = KEY_NAMES[sc.code] ?? sc.code.replace(/^(Key|Digit)/, '');
  if (mac) return [sc.ctrl && '⌃', sc.alt && '⌥', sc.shift && '⇧', sc.meta && '⌘'].filter(Boolean).join('') + key;
  return [sc.ctrl && 'Ctrl', sc.alt && 'Alt', sc.shift && 'Shift', sc.meta && 'Win', key].filter(Boolean).join('+');
}

/** The modifiers of a number shortcut: a combination without its key, which is a number from 1 to 9. */
export type Modifiers = Omit<Shortcut, 'code'>;

/** The families of number shortcuts: window N of the space, space N and machine N, in the order the settings list them. */
export const NUMBER_SHORTCUT_IDS = ['window', 'space', 'machine'] as const;
export type NumberShortcutId = (typeof NUMBER_SHORTCUT_IDS)[number];

/** Each family: its name in the settings, what else they say of it, and its default modifiers, those of tmux, on every kind of device. */
export const NUMBER_SHORTCUTS: Readonly<Record<NumberShortcutId, { label: string; desc?: string; byDefault: string }>> = {
  window: { label: 'Ir a la ventana N del espacio', byDefault: 'ctrl' },
  space: { label: 'Ir al espacio N', desc: 'Al repetirlo, recorre sus ventanas.', byDefault: 'ctrl+shift' },
  machine: { label: 'Ir a la máquina N', byDefault: 'ctrl+alt+shift' },
};

export function serializeModifiers(m: Modifiers): string {
  return MODS.filter((k) => m[k]).join('+');
}

/** Why these modifiers cannot be those of a number shortcut because the number would type, or null. */
function modifiersProblem(m: Modifiers, mac: boolean): string | null {
  if (!m.ctrl && !m.alt && !m.meta) return 'Necesita Ctrl, Alt o Cmd: si no, se escribiría en el terminal.';
  if (mac && m.alt && !m.ctrl && !m.meta) return 'En un Mac, Option con un número escribe un carácter (como «@»): añade Ctrl o Cmd.';
  return null;
}

/** Modifiers as `serializeModifiers` writes them, or null when they are not, or would type on this kind of device. */
function parseModifiers(raw: string, mac: boolean): Modifiers | null {
  const parts = raw.split('+');
  const m: Modifiers = { ctrl: parts.includes('ctrl'), alt: parts.includes('alt'), shift: parts.includes('shift'), meta: parts.includes('meta') };
  return serializeModifiers(m) === raw && !modifiersProblem(m, mac) ? m : null;
}

/** The modifiers of a family: the saved ones when they are valid, else its default. */
export function numberModifiers(id: NumberShortcutId, saved: string | undefined, mac: boolean): Modifiers {
  return (saved !== undefined && parseModifiers(saved, mac)) || parseModifiers(NUMBER_SHORTCUTS[id].byDefault, mac)!;
}

const NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/** The nine combinations of a family, so that the other shortcuts are checked against them (`shortcutClash`). */
export function numberCombinations(label: string, m: Modifiers): { label: string; shortcut: Shortcut }[] {
  return NUMBERS.map((n) => ({ label, shortcut: { ...m, code: `Digit${n}` } }));
}

/**
 * Why these modifiers cannot be set for a number shortcut, as new ones or by «Restablecer»:
 * the number would type, another family (`families`) has them, or a shortcut of `taken` uses
 * them with a number. Null when they can.
 */
export function modifiersRefusal(
  m: Modifiers,
  mac: boolean,
  families: readonly { label: string; modifiers: Modifiers }[],
  taken: readonly { label: string; shortcut: Shortcut }[],
): string | null {
  const problem = modifiersProblem(m, mac);
  if (problem) return problem;
  const family = families.find((f) => serializeModifiers(f.modifiers) === serializeModifiers(m));
  if (family) return `ya es «${family.label}».`;
  const combinations = new Set(NUMBERS.map((n) => serializeShortcut({ ...m, code: `Digit${n}` })));
  const other = taken.find((t) => combinations.has(serializeShortcut(t.shortcut)));
  return other ? `«${other.label}» ya usa ${formatShortcut(other.shortcut, mac)}.` : null;
}

/** A family as the keyboard names it: «⌃⇧1…9» on a Mac, «Ctrl+Shift+1…9» elsewhere. */
export function formatModifiers(m: Modifiers, mac: boolean): string {
  return formatShortcut({ ...m, code: '1…9' }, mac);
}
