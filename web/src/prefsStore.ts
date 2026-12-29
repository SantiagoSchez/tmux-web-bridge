// Keeps this device's settings (prefs.ts) in the browser's storage: reads them once and writes them
// at each change. Only the panel imports it, main.tsx before anything else, so that no module of the
// panel meets the defaults of a device that has settings of its own.

import { effect } from '@preact/signals';
import { storedMascotJumps } from '../../shared/board-jump';
import { prefs, type Prefs } from './prefs';

const KEY = 'tmux-web-bridge:prefs';

/** The settings the device kept, over the defaults. */
function stored(defaults: Prefs): Prefs {
  try {
    const kept: Prefs = { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
    return { ...kept, mascotJumps: storedMascotJumps(kept.mascotJumps) };
  } catch {
    return defaults;
  }
}

prefs.value = stored(prefs.peek());

effect(() => {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs.value));
  } catch {
    /* private mode: preferences last for this tab only */
  }
});
