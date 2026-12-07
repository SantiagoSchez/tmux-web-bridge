import { randomBytes } from 'node:crypto';
import { COMPOSER_MAX_CHARS, composerSubmits, type MenuKey } from '../../shared/composer.js';
import { dictationSubmits } from '../../shared/dictation.js';
import type { PasteRequest } from '../../shared/types.js';
import type { TmuxExec } from './exec.js';
import type { HostMonitor } from './host.js';

/**
 * Between the paste and the Enter that submits it: Claude Code reads its input in chunks,
 * and an Enter in the same chunk as the end of a paste can be taken as part of it (a new
 * line) instead of a submit.
 */
const SUBMIT_PAUSE_MS = 150;

/**
 * Types text into a pane as a paste: through a tmux buffer loaded from stdin (no
 * argument parsing, so a trailing ';' survives) and pasted with -p, so an app that
 * asked for bracketed paste (Claude Code, zsh) gets new lines as new lines instead
 * of one Enter per line. With submit, Enter follows it, on its own, unless `confirm`,
 * asked right before it, says the pane no longer takes it. With `key` instead, that
 * character follows it, typed, and never Enter. Returns whether Enter was sent.
 */
export async function pasteIntoPane(
  exec: TmuxExec,
  pane: string,
  text: string,
  opts: { submit: boolean; confirm?: () => Promise<boolean>; key?: MenuKey },
): Promise<boolean> {
  const buffer = `tw-${randomBytes(4).toString('hex')}`;
  await exec.run(['load-buffer', '-b', buffer, '-'], 10_000, text);
  await exec.run(['paste-buffer', '-p', '-r', '-d', '-b', buffer, '-t', pane]);
  if (opts.key) {
    // Typed, after the same pause as Enter: read with the end of the paste, it would be part of it, and open no menu.
    await new Promise((r) => setTimeout(r, SUBMIT_PAUSE_MS));
    await exec.run(['send-keys', '-l', '-t', pane, opts.key]);
    return false;
  }
  if (!opts.submit) return false;
  await new Promise((r) => setTimeout(r, SUBMIT_PAUSE_MS));
  if (opts.confirm && !(await opts.confirm())) return false;
  await exec.run(['send-keys', '-t', pane, 'Enter']);
  return true;
}

/**
 * Types a dictation into a pane: with Enter when «Enviar al terminar» is on (send) and the pane,
 * polled right now, is Claude Code with nothing to answer (dictationSubmits); otherwise followed by
 * a space, so the next dictation does not stick to this one. A poll that fails decides nothing on
 * the last one's panes: no Enter. Returns whether it was sent.
 */
export async function typeDictation(host: HostMonitor, pane: string, text: string, send: boolean): Promise<boolean> {
  const submit = await takesEnter(host, pane, text, send);
  await pasteIntoPane(host.exec, pane, submit ? text : `${text} `, { submit });
  return submit;
}

/**
 * Where a transcribed dictation goes: into the pane (typeDictation), or nowhere on the machine when
 * the panel asked for it for its composer (`into=composer`), which inserts it itself; «Enviar al
 * terminar» then does not apply. Returns whether it was sent.
 */
export async function deliverDictation(host: HostMonitor, pane: string, text: string, send: boolean, into: 'pane' | 'composer'): Promise<boolean> {
  if (into === 'composer') return false;
  return typeDictation(host, pane, text, send);
}

/**
 * Sends the panel's composer: its whole text in one paste, as written (no trailing space: what
 * follows it is the owner's), with Enter only when asked (send) and the pane, polled right now,
 * takes it (composerSubmits): Claude Code with nothing to answer, or working with its input box
 * on the screen captured right now, and again right before the Enter, since a permission can take
 * the box's place during the paste. With a menu `key` (the composer ceding the box to a menu),
 * the key is typed after the paste instead, never with Enter. Returns whether it was sent.
 */
export async function sendComposer(host: HostMonitor, pane: string, text: string, send: boolean, key?: MenuKey): Promise<boolean> {
  if (key) return pasteIntoPane(host.exec, pane, text, { submit: false, key });
  if (send) await host.refresh();
  const now = host.snapshot.status === 'ok' ? (host.findPane(pane)?.pane ?? null) : null;
  // The screen only matters while Claude Code works: a waiting pane costs no capture.
  const working = send && now?.state === 'busy';
  const takes = async () => composerSubmits(send, now, text, (await host.exec.run(['capture-pane', '-p', '-J', '-t', pane]).catch(() => '')).split('\n'));
  const submit = working ? await takes() : composerSubmits(send, now, text, []);
  return pasteIntoPane(host.exec, pane, text, { submit, confirm: working ? takes : undefined });
}

/**
 * The body of POST /api/paste narrowed to a PasteRequest, or the message of its 400: a host name, a pane
 * id, `send`, a text with something besides whitespace within COMPOSER_MAX_CHARS, and a menu key, `/`
 * or `@`, only without Enter. Whether the host and the pane exist is the route's to check.
 */
export function pasteRequestOf(raw: unknown): PasteRequest | string {
  const invalid = 'Petición inválida';
  if (!raw || typeof raw !== 'object') return invalid;
  const body = raw as Partial<Record<keyof PasteRequest, unknown>>;
  const { host, pane, text, send, key } = body;
  if (typeof host !== 'string' || typeof pane !== 'string' || !/^%\d+$/.test(pane) || typeof send !== 'boolean' || typeof text !== 'string' || !text.trim()) return invalid;
  if (key !== undefined && (send || (key !== '/' && key !== '@'))) return invalid;
  if (text.length > COMPOSER_MAX_CHARS) return `El mensaje pasa de ${COMPOSER_MAX_CHARS} caracteres`;
  return key === undefined ? { host, pane, text, send } : { host, pane, text, send, key };
}

/** Whether a text typed for the owner gets Enter: asked for, and the pane polled now takes it (dictationSubmits). */
async function takesEnter(host: HostMonitor, pane: string, text: string, send: boolean): Promise<boolean> {
  if (send) await host.refresh();
  const now = host.snapshot.status === 'ok' ? (host.findPane(pane)?.pane ?? null) : null;
  return dictationSubmits(send, now, text);
}
