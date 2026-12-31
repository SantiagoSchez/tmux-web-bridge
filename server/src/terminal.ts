import { randomBytes } from 'node:crypto';
import * as pty from 'node-pty';
import type { WebSocket } from 'ws';
import type { TerminalExit } from '../../shared/types.js';
import type { ConnectionRegistry } from './connections.js';
import { shq } from './exec.js';
import { WEB_SESSION_PREFIX, type HostMonitor, type MixedSpace } from './host.js';

export interface TerminalParams {
  session: string;
  window?: string;
  pane?: string;
  cols: number;
  rows: number;
  clientId?: string;
}

type TermInput = { t: 'ping' } | { t: 'i'; d: string } | { t: 'r'; cols: number; rows: number } | { t: 'sel'; window: string; pane?: string };

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.floor(n) || lo));

/**
 * The tmux commands that open `name`, a session grouped with the space `id`, in a group no other
 * space can join. tmux names a group after the session it is made from, keeps that name when the
 * session is renamed and puts a later session of that name into it, with no error: both spaces then
 * keep each other's windows equal and close the ones left over. So a space with no group yet takes a
 * name of its own (`<name>~<suffix>`) while the group is made, and gets its name back, all in one
 * command line, which tmux runs without attending any other client in between.
 */
function groupCommands(id: string, name: string, suffix: string): string[] {
  return [
    'if-shell', '-F', '-t', id, '#{?session_grouped,,1}',
    `set-option -F -t '${id}' @twb_space_name '#{session_name}' ; rename-session -t '${id}' -- '#{session_name}~${suffix}'`,
    // An error ends only the command list it happens in: in one of its own, so the name comes back when it fails.
    ';', 'if-shell', '-F', '1', `new-session -E -t '${id}' -s ${name}`,
    // Not `#{?@twb_space_name,…}`: a space named «0» would count as no name. tmux escapes what it stores
    // (`\` as `\\`, and before 3.5 a `$` as `\$`) and would do it again to the name given back: undo it first.
    ';', 'if-shell', '-F', '-t', id, '#{!=:#{@twb_space_name},}',
    `rename-session -t '${id}' -- '#{s|\\\\([\\\\$])|\\1|:@twb_space_name}' ; set-option -u -t '${id}' @twb_space_name`,
  ];
}

/** Why a mixed space has no terminal, for the panel: a phone shows it whole, with the command below. */
function mixedReason(other: string | null, created: string): string {
  const shared = other === null ? 'otro espacio' : `«${other}»`;
  return `Este espacio comparte sus agentes y terminales con ${shared} por un fallo de una versión anterior: si abres o cierras un agente o un terminal en cualquiera de los dos, se cierran los del otro. Para separarlos, ejecuta en la máquina la orden de abajo. Sus agentes y terminales pasan al espacio «${created}» con lo que se ejecuta en ellos, y la aplicación de terminal donde tengas abierto este espacio se desconecta.`;
}

/** The space a mixed one's windows move to: a name no session of the machine has. */
function separatedName(mix: MixedSpace): string {
  // Only signs that tmux stores as given and reads as a name in a target and inside a command string:
  // `:` ends a target's session part (before 3.5 tmux writes `_` for it and for `.`), `$` starts an id,
  // a backslash is stored doubled, and `#`, `;` and quotes mean something to the command's parser.
  const base = mix.name.replace(/[^\p{L}\p{N} _-]+/gu, '-');
  let n = 2;
  while (mix.taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

/** What the separation command prints instead of running, once the space's windows are others. */
const WINDOWS_CHANGED = 'Los agentes y terminales de este espacio han cambiado y no se ha tocado nada. Vuelve al panel y pulsa «Reconectar».';

/**
 * What the owner runs on the machine to take a mixed space out of its group, which tmux cannot do:
 * its windows are linked into a new session, with what runs in them, and only then is it closed
 * (the first command that fails stops the rest). It may be run long after the notice, and a window
 * opened since would close with the space: so all of it runs only while the space has the windows it
 * was made for; with the session gone there are none to read, and nothing runs either.
 * The hub does not run it: it replaces their space.
 */
function separationCommand(tmux: string, id: string, windows: string[], created: string): string {
  const commands = [
    // -E: the shell it runs in may have no SSH agent, and tmux would remove it from the new space.
    `new-session -d -E -s "${created}"`,
    // Without -d each linked window becomes the current one, and the next goes after it.
    ...windows.map((window) => `link-window -a -s "${id}:${window}" -t "=${created}:"`),
    `kill-session -t "${id}"`,
  ].join(' ; ');
  const asTold = `#{==:#{W:#{window_id} },${windows.map((window) => `${window} `).join('')}}`;
  const words = ['if-shell', '-F', '-t', `${id}:`, asTold, commands, `display-message -p "${WINDOWS_CHANGED}"`];
  return `${tmux} ${words.map(shq).join(' ')}`;
}

/**
 * A full terminal for the browser (xterm.js): a pty running a tmux client on a
 * new session grouped with the target one. The group shares the windows but
 * each web tab picks its own current window, so browsing on the phone never
 * moves the computer's tmux client. destroy-unattached removes the session as
 * soon as the pty (or the SSH behind it) goes away.
 */
export function openTerminal(ws: WebSocket, host: HostMonitor, params: TerminalParams, conns: ConnectionRegistry): void {
  if (!/^\$\d+$/.test(params.session)) {
    ws.close(1008, 'espacio inválido');
    return;
  }
  const end = (exit: Omit<TerminalExit, 't'>) => {
    ws.send(JSON.stringify({ t: 'exit', ...exit } satisfies TerminalExit));
    ws.close();
  };
  const suffix = randomBytes(4).toString('hex');
  const name = `${WEB_SESSION_PREFIX}${suffix}`;
  // What the panel says before there is a terminal counts for the one opened.
  let { cols, rows, window, pane } = params;
  let term: pty.IPty | null = null;

  /**
   * Shows another window of the space. It must be switch-client on this pty's own
   * client: with window-size latest, a plain select-window does not count as this
   * client's activity, so the window keeps the computer's size and the phone only
   * sees its top-left corner until a key is pressed.
   */
  let clientName: string | null = null;
  const retarget = async (window: string, pane?: string) => {
    try {
      clientName ??= (await host.exec.run(['list-clients', '-t', `=${name}`, '-F', '#{client_name}'])).trim().split('\n')[0] || null;
      // -E: same as new-session below, never copy this client's environment into the session.
      const args = clientName ? ['switch-client', '-E', '-c', clientName, '-t', `=${name}:${window}`] : ['select-window', '-t', `=${name}:${window}`];
      if (pane && /^%\d+$/.test(pane)) args.push(';', 'select-pane', '-t', pane);
      await host.exec.run(args);
      // This client is the window's latest now: tmux gives it the terminal's size, which the panel needs to know.
      host.refreshSoon();
    } catch (err) {
      console.warn(`[terminal] no se pudo cambiar ${name} a ${window}: ${(err as Error).message}`);
      clientName = null;
    }
  };

  ws.on('message', (raw, isBinary) => {
    if (isBinary) return;
    let msg: TermInput;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }
    // The app checks the socket is still alive when it comes back to the front.
    if (msg.t === 'ping') ws.send(JSON.stringify({ t: 'pong' }));
    else if (msg.t === 'i' && typeof msg.d === 'string') term?.write(msg.d);
    else if (msg.t === 'r') {
      ({ cols, rows } = msg);
      if (!term) return;
      term.resize(clamp(cols, 10, 500), clamp(rows, 4, 300));
      // The window takes the new size: read it again soon, not at the next poll (the panel finds the pane under a link by it).
      host.refreshSoon();
    } else if (msg.t === 'sel' && /^@\d+$/.test(msg.window)) {
      if (term) void retarget(msg.window, msg.pane);
      else ({ window, pane } = msg);
    }
  });

  const open = () => {
    // Its terminal would show the other space's windows, and what is done in them would close its own.
    const mix = host.mixedWith(params.session);
    if (mix) {
      const created = separatedName(mix);
      end({ reason: mixedReason(mix.other, created), command: separationCommand(host.exec.tmuxCommand, params.session, mix.windows, created) });
      return;
    }
    // -E: the web client comes over SSH from the hub, without an agent; with tmux's
    // update-environment it would mark SSH_AUTH_SOCK as removed (and set SSH_CONNECTION)
    // in the group, and every pane started afterwards could not git push.
    // status off: the app has its own spaces/windows list; the computer's tmux keeps its bar
    // (session option of this web session only).
    // With `new-session` refused, the current session would be another one: what follows names the web session.
    const args = [...groupCommands(params.session, name, suffix), ';', 'set-option', '-t', `=${name}:`, 'destroy-unattached', 'on', ';', 'set-option', '-t', `=${name}:`, 'status', 'off'];
    if (window && /^@\d+$/.test(window)) args.push(';', 'select-window', '-t', `=${name}:${window}`);
    if (pane && /^%\d+$/.test(pane)) args.push(';', 'select-pane', '-t', pane);

    const cmd = host.exec.spawnable(args, true);
    let opened: pty.IPty;
    try {
      opened = pty.spawn(cmd.file, cmd.args, {
        name: 'xterm-256color',
        cols: clamp(cols, 10, 500),
        rows: clamp(rows, 4, 300),
        env: { ...cmd.env, TERM: 'xterm-256color', COLORTERM: 'truecolor' } as Record<string, string>,
      });
    } catch (err) {
      end({ reason: `No se pudo abrir el terminal: ${(err as Error).message}` });
      return;
    }
    term = opened;

    host.liveWebSessions.add(name);
    // Attaching resizes the window to this terminal: the panel finds the pane under a link by the window's size.
    host.refreshSoon();
    if (params.clientId) conns.terminalDelta(params.clientId, +1);

    // Backpressure: stop reading from the pty while the browser is behind.
    let paused = false;
    const drain = () => {
      if (ws.bufferedAmount < 256 * 1024) {
        paused = false;
        opened.resume();
      } else setTimeout(drain, 50);
    };
    opened.onData((data) => {
      if (ws.readyState !== ws.OPEN) return;
      ws.send(Buffer.from(data, 'utf8'));
      if (!paused && ws.bufferedAmount > 2 * 1024 * 1024) {
        paused = true;
        opened.pause();
        setTimeout(drain, 50);
      }
    });
    opened.onExit(({ exitCode }) => {
      if (ws.readyState === ws.OPEN) end({ code: exitCode });
    });

    ws.on('close', () => {
      host.liveWebSessions.delete(name);
      if (params.clientId) conns.terminalDelta(params.clientId, -1);
      try {
        opened.kill();
      } catch {
        /* already gone */
      }
      // Normally destroy-unattached already removed it; this covers a pty that never attached.
      setTimeout(() => host.exec.run(['kill-session', '-t', `=${name}`]).catch(() => {}), 1500);
    });
  };

  // Not read is not «not mixed»: a panel left open asks for its terminals again as soon as the hub starts.
  if (host.hasReading) open();
  else
    void host.firstReading().then((read) => {
      if (ws.readyState !== ws.OPEN) return;
      if (read) open();
      else end({ reason: 'No se han podido leer los espacios de esta máquina, así que no se ha abierto el terminal. Pulsa «Reconectar» para volver a intentarlo.' });
    });
}
