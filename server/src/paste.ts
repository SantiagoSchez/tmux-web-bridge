import { randomBytes } from 'node:crypto';
import type { TmuxExec } from './exec.js';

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
 * of one Enter per line. With submit, Enter follows it, on its own.
 */
export async function pasteIntoPane(exec: TmuxExec, pane: string, text: string, opts: { submit: boolean }): Promise<void> {
  const buffer = `tw-${randomBytes(4).toString('hex')}`;
  await exec.run(['load-buffer', '-b', buffer, '-'], 10_000, text);
  await exec.run(['paste-buffer', '-p', '-r', '-d', '-b', buffer, '-t', pane]);
  if (!opts.submit) return;
  await new Promise((r) => setTimeout(r, SUBMIT_PAUSE_MS));
  await exec.run(['send-keys', '-t', pane, 'Enter']);
}
