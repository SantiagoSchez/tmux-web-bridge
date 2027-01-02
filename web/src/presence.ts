import { computed, signal } from '@preact/signals';
import { prefs, setPref } from './prefs';
import { toast } from './state';
import { hub } from './ws';

// Idle Detection API (Chromium only): keyboard/mouse activity anywhere on the
// system and whether the screen is locked, even with the app in the background.
declare class IdleDetector extends EventTarget {
  static requestPermission(): Promise<PermissionState>;
  readonly userState: 'active' | 'idle' | null;
  readonly screenState: 'locked' | 'unlocked' | null;
  start(options: { threshold: number; signal?: AbortSignal }): Promise<void>;
}

/** No input for this long, or the screen locked, and you are no longer at this device. */
const IDLE_MS = 5 * 60_000;

export type PresenceState = 'unsupported' | 'denied' | 'off' | 'on';

export const presenceState = signal<PresenceState>('IdleDetector' in window ? 'off' : 'unsupported');

/** The detection starting or running in this tab: aborting it ends either. */
let current: AbortController | null = null;
/** The browser's permission for it, once followPresence has read it. */
let permission: PermissionStatus | undefined;

const wanted = computed(() => prefs.value.silenceWhilePresent);

function halt(): void {
  if (!current) return;
  current.abort();
  current = null;
  hub.setPresent(false);
  presenceState.value = 'off';
}

/** Detects until `run` is aborted; false when that came before the detector had started. */
async function detect(run: AbortController): Promise<boolean> {
  const detector = new IdleDetector();
  const update = () => {
    // An event already queued when the run was aborted still arrives.
    if (!run.signal.aborted) hub.setPresent(detector.userState === 'active' && detector.screenState === 'unlocked');
  };
  detector.addEventListener('change', update);
  try {
    await detector.start({ threshold: IDLE_MS, signal: run.signal });
  } catch (err) {
    if (run.signal.aborted) return false;
    current = null;
    throw err;
  }
  if (run.signal.aborted) return false;
  update();
  presenceState.value = 'on';
  return true;
}

/** Makes the tab do what the setting and the permission say. It never asks for the permission: that needs a click. */
function follow(): void {
  const state = permission?.state;
  if (!state) return;
  if (state !== 'granted') halt();
  if (!wanted.peek()) return;
  if (state === 'denied') presenceState.value = 'denied';
  // Nobody asked for this start: a failure leaves the switch off and says nothing.
  else if (state === 'granted' && !current) void detect((current = new AbortController())).catch(() => {});
}

/** At startup: from here on the tab follows the setting, changed here or in another tab, and the permission. */
export async function followPresence(): Promise<void> {
  if (presenceState.value === 'unsupported') return;
  wanted.subscribe((on) => (on ? follow() : halt()));
  try {
    const status = await navigator.permissions.query({ name: 'idle-detection' as PermissionName });
    status.addEventListener('change', () => {
      if (status.state !== 'denied' && presenceState.value === 'denied') presenceState.value = 'off';
      follow();
    });
    permission = status;
    follow();
  } catch {
    /* no permission to read: only the switch starts it */
  }
}

export async function enablePresence(): Promise<void> {
  current?.abort();
  const run = (current = new AbortController());
  try {
    if ((await IdleDetector.requestPermission()) !== 'granted') {
      halt();
      presenceState.value = 'denied';
    } else if (await detect(run)) {
      setPref('silenceWhilePresent', true);
    }
  } catch (err) {
    if (run.signal.aborted) return;
    current = null;
    toast(`No se pudo activar: ${(err as Error).message}`, 'error');
  }
}

export function disablePresence(): void {
  setPref('silenceWhilePresent', false);
}
