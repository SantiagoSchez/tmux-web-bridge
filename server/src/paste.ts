import { randomBytes } from 'node:crypto';
import { agentOf } from '../../shared/agents.js';
import { dictationSubmits, takesCleanText } from '../../shared/dictation.js';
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
 * Ends a dictation whose phrases were typed into a pane as the owner talked (`typed`, each followed
 * by a space). With a cleaned text and a pane that, polled right now, takes it (takesCleanText) and
 * whose input box holds no attachment (boxHoldsAttachment, `attachment` in the result otherwise), it
 * empties the box with clearKeys and pastes the cleaned text in its place; otherwise the phrases
 * stay as typed. Either way Enter follows when «Enviar al terminar» is on (send) and the pane takes it
 * (dictationSubmits). A poll that fails decides nothing on the last one's panes: no keys at all.
 */
export async function finishDictation(
  host: HostMonitor,
  pane: string,
  o: { typed: string; clean: string | null; send: boolean },
): Promise<{ replaced: boolean; submitted: boolean; attachment?: true }> {
  if (o.clean === null && !o.send) return { replaced: false, submitted: false };
  await host.refresh();
  const now = host.snapshot.status === 'ok' ? (host.findPane(pane)?.pane ?? null) : null;
  let kept: { attachment?: true } = {};
  const agent = now ? agentOf(now) : null;
  if (o.clean !== null && now && agent && takesCleanText(now)) {
    const screen = await host.exec.run(['capture-pane', '-p', '-J', '-t', pane]);
    if (!agent.boxHoldsAttachment(screen)) {
      await host.exec.run(['send-keys', '-t', pane, ...agent.clearKeys(o.typed, now.width)]);
      const submitted = await pasteIntoPane(host.exec, pane, o.clean, { submit: dictationSubmits(o.send, now, o.clean) });
      return { replaced: true, submitted };
    }
    kept = { attachment: true };
  }
  if (!dictationSubmits(o.send, now, o.typed)) return { replaced: false, submitted: false, ...kept };
  await new Promise((r) => setTimeout(r, SUBMIT_PAUSE_MS));
  await host.exec.run(['send-keys', '-t', pane, 'Enter']);
  return { replaced: false, submitted: true, ...kept };
}
