import type { FileReveal, FilesError } from '../../shared/types';
import { api } from './api';
import { localFolders, revealHere } from './localFolder';
import { hosts } from './state';
import type { FileOrigin } from './windowTabs';

// «Abrir carpeta», the one way the panel opens a file manager: the viewer's button, a row of
// the project tree and the explorer's tab. On this computer when the twb extension loaded here
// said its helper answers (localFolders), with the entry's whole path and its machine's home;
// otherwise on the machine that holds it, through the hub. A press the extension does not
// answer is an error, never a fallback to the hub: the folder would open where the owner did
// not expect it.

/**
 * What to reveal besides the path: `open`, a folder opened itself (its contents shown) instead
 * of shown in the folder above, ignored for a file; `whole`, the entry's whole path when the
 * caller already has it (the viewer, once the hub sent the file), which saves asking the hub.
 */
export interface RevealOptions {
  open?: boolean;
  whole?: string;
}

/**
 * Shows a file or a folder of a window's machine in a file manager, and resolves with the
 * sentence that says where; rejects with the reason when nothing opened. `path` is as the
 * hub takes it: absolute, `~/…`, or relative to the origin's panes.
 */
export async function revealEntry(origin: FileOrigin, path: string, opts: RevealOptions = {}): Promise<string> {
  const host = hosts.value.find((h) => h.id === origin.host);
  if (localFolders.value === null) {
    const body: FileReveal = { host: origin.host, window: origin.window, pane: origin.pane, path, ...(opts.open ? { open: true } : {}) };
    await api('/api/files/reveal', body);
    return `Carpeta abierta en ${host?.name ?? origin.host}`;
  }
  const whole = opts.whole?.startsWith('/') ? opts.whole : path.startsWith('/') ? path : await wholePath(origin, path);
  const home = host?.home;
  const { machine } = await revealHere({ path: whole, ...(home ? { home } : {}), ...(opts.open ? { open: true } : {}) });
  return machine ? `Carpeta abierta en este ordenador (${machine})` : 'Carpeta abierta en este ordenador';
}

/** The whole path of a file or a folder on its machine, as the hub finds it: a folder comes back as the refusal's `dir`. */
async function wholePath(origin: FileOrigin, path: string): Promise<string> {
  const q = new URLSearchParams({ host: origin.host, path, probe: '1' });
  if (origin.window) q.set('window', origin.window);
  if (origin.pane) q.set('pane', origin.pane);
  try {
    return (await api<{ path: string }>(`/api/files?${q}`)).path;
  } catch (err) {
    const dir = (err as { data?: Partial<FilesError> }).data?.dir;
    if (typeof dir === 'string') return dir;
    throw err;
  }
}
