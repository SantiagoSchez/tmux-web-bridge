import { randomBytes } from 'node:crypto';
import { dictationSubmits } from '../../shared/dictation.js';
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
 * asked right before it, says the pane no longer takes it. Returns whether Enter was sent.
 */
export async function pasteIntoPane(
  exec: TmuxExec,
  pane: string,
  text: string,
  opts: { submit: boolean; confirm?: () => Promise<boolean> },
): Promise<boolean> {
  const buffer = `tw-${randomBytes(4).toString('hex')}`;
  await exec.run(['load-buffer', '-b', buffer, '-'], 10_000, text);
  await exec.run(['paste-buffer', '-p', '-r', '-d', '-b', buffer, '-t', pane]);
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

/** Whether a text typed for the owner gets Enter: asked for, and the pane polled now takes it (dictationSubmits). */
async function takesEnter(host: HostMonitor, pane: string, text: string, send: boolean): Promise<boolean> {
  if (send) await host.refresh();
  const now = host.snapshot.status === 'ok' ? (host.findPane(pane)?.pane ?? null) : null;
  return dictationSubmits(send, now, text);
}
