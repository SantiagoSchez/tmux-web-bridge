import { effect } from '@preact/signals';
import { parseFolderHref, type FolderLink } from '../../shared/panel-links';
import type { ActionOp } from '../../shared/types';
import { agentProposal, choosesAgent, rememberAction } from './launchAgent';
import { openSessionWhenReady } from './menus';
import { prefs } from './prefs';
import { navigate, route } from './router';
import { hosts, hubSettings, toast, wsStatus } from './state';
import { hub } from './ws';

// A folder link (#/h/<host>/open?folder=…, shared/panel-links.ts), as a Stream Deck «Atajo» key
// opens it: the panel opens the folder's space on that machine, or goes to it when it is open, as
// «Nuevo espacio» does for a folder that is not a repository. The link is an action, not a page:
// the address becomes the list's at once, so going back never runs it again.

/** How long the panel waits for the hub and the machine to answer (a cold start of the app). */
const WAIT_MS = 20_000;
const POLL_MS = 250;

// The settings too: the machine's command says whether the launch names an agent.
const ready = (host: string): boolean => wsStatus.value === 'open' && hubSettings.value !== null && hosts.value.some((h) => h.id === host && h.status === 'ok');

async function openFolder(link: FolderLink): Promise<void> {
  const started = Date.now();
  while (!ready(link.host)) {
    if (Date.now() - started > WAIT_MS) {
      const name = hosts.value.find((h) => h.id === link.host)?.name ?? link.host;
      toast(`No se pudo abrir ${link.sub ?? link.folder}: ${name} no responde`, 'error');
      return;
    }
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
  try {
    // No dialog to choose in: the agent this device launched last in the folder (else on the machine).
    const agent = choosesAgent(link.host) ? agentProposal(link.host, { folder: link.folder, sub: link.sub }) : undefined;
    const op: ActionOp = { op: 'openProject', folder: link.folder, sub: link.sub, skipPermissions: prefs.value.skipPermissions, agent };
    const res = await hub.action<{ session: string }>(link.host, op);
    rememberAction(link.host, op);
    openSessionWhenReady(link.host, res.session);
  } catch {
    // the error is already a toast
  }
}

effect(() => {
  void route.value; // a new route, also a link landing from outside: read the address again
  const link = parseFolderHref(location.hash);
  if (!link) return;
  navigate('#/', true);
  void openFolder(link);
});
