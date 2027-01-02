// Keeps this device's settings (prefs.ts) in the browser's storage, which every tab shares: reads
// them once, writes what this tab changes and takes in what another one does to the silence. Only
// the panel imports it, main.tsx before anything else, so that no module of the panel meets the
// defaults of a device that has settings of its own.

import { effect } from '@preact/signals';
import { storedMascotJumps } from '../../shared/board-jump';
import { prefs, type Prefs } from './prefs';

const KEY = 'tmux-web-bridge:prefs';
const DEFAULTS = prefs.peek();

/** What the storage holds; nothing when it can't be read (private mode, a broken value). */
function held(): Partial<Prefs> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Prefs>;
  } catch {
    return {};
  }
}

/** The settings the device kept, over the defaults. */
function stored(): Prefs {
  const kept: Prefs = { ...DEFAULTS, ...held() };
  return { ...kept, mascotJumps: storedMascotJumps(kept.mascotJumps) };
}

// What this tab last read or wrote: only what differs from it is a change of its own.
let seen = stored();
prefs.value = seen;

effect(() => {
  const now = prefs.value;
  const changed = Object.entries(now).filter(([key, value]) => value !== seen[key as keyof Prefs]);
  if (!changed.length) return;
  try {
    // Over what the storage holds now: writing this tab's copy whole would undo the others' changes.
    localStorage.setItem(KEY, JSON.stringify({ ...held(), ...Object.fromEntries(changed) }));
    seen = now;
  } catch {
    /* private mode or a full storage: this tab keeps the change, and tries again with the next one */
  }
});

// Another tab's change (a null key: it cleared the storage). Only the silence is taken in: tabs
// don't fold their lists or change of tab together. It is a change when the storage differs from
// `seen`, not from `prefs`: what this tab changed and could not store still holds here.
window.addEventListener('storage', (event) => {
  if (event.key !== KEY && event.key !== null) return;
  const { silenceWhilePresent } = stored();
  if (silenceWhilePresent === seen.silenceWhilePresent) return;
  // Seen before it changes here, so this tab never writes it back.
  seen = { ...seen, silenceWhilePresent };
  prefs.value = { ...prefs.value, silenceWhilePresent };
});
