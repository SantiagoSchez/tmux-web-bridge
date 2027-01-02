import { randomBytes } from 'node:crypto';
import { agentOf, inputBoxFree, type AgentProvider, type BoxContent } from '../../shared/agents.js';
import { dictationSubmits } from '../../shared/dictation.js';
import type { TmuxExec } from './exec.js';
import type { HostMonitor } from './host.js';

/**
 * Between the paste and the Enter that submits it: Claude Code reads its input in chunks,
 * and an Enter in the same chunk as the end of a paste can be taken as part of it (a new
 * line) instead of a submit.
 */
const SUBMIT_PAUSE_MS = 150;
/** How often an input box is read again while the screen catches up with what was typed into it. */
const BOX_POLL_MS = 100;
/** How long the screen may take to show a paste or an Escape, on a loaded machine. */
const BOX_WAIT_MS = 2000;
/** How long the screen is given to show an emptied box before the keys are sent again. */
const EMPTY_WAIT_MS = 1000;
/** How many times the keys that empty a box are sent for one paste: a longer draft waits for the next one. */
const EMPTY_ROUNDS = 4;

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
  // tmux makes no buffer of nothing, and there would be none to paste.
  if (text) {
    const buffer = `tw-${randomBytes(4).toString('hex')}`;
    await exec.run(['load-buffer', '-b', buffer, '-'], 10_000, text);
    await exec.run(['paste-buffer', '-p', '-r', '-d', '-b', buffer, '-t', pane]);
  }
  if (!opts.submit) return false;
  await new Promise((r) => setTimeout(r, SUBMIT_PAUSE_MS));
  if (opts.confirm && !(await opts.confirm())) return false;
  await exec.run(['send-keys', '-t', pane, 'Enter']);
  return true;
}

/**
 * Pastes and submits a text into the input box of a pane whose agent may be working, over whatever
 * the box holds (inputBoxFree is the caller's question, asked right before). With `empty`, it first
 * empties the box, the owner's draft included, and takes a pending file out of it with Escape when
 * the agent `waits` or has finished: a working one would be interrupted, so the file goes with the
 * text. Without `empty`, only a box that is already empty takes it. `pasting` is called once the box
 * is ready, right before the paste, and nothing is pasted when it answers false. Enter goes only once
 * the box shows the text: a permission that took its place would be answered by it. Returns whether
 * Enter was sent.
 */
export async function pasteIntoBox(
  exec: TmuxExec,
  pane: string,
  agent: Pick<AgentProvider, 'readBox' | 'emptyBoxKeys' | 'splitPaste'>,
  text: string,
  opts: { empty: boolean; waits: boolean; pasting: () => unknown },
): Promise<boolean> {
  const read = async () => agent.readBox(await exec.run(['capture-pane', '-p', '-e', '-J', '-t', pane]));
  // A screen that cannot be read before the paste is a box not seen: try again later.
  const look = () => read().catch(() => null);
  const until = async (seen: () => Promise<BoxContent | null>, done: (box: BoxContent | null) => boolean, ms: number) => {
    const end = Date.now() + ms;
    let box = await seen();
    while (!done(box) && Date.now() < end) {
      await new Promise((r) => setTimeout(r, BOX_POLL_MS));
      box = await seen();
    }
    return box;
  };

  let box = await look();
  if (opts.empty) {
    for (let round = 0; round < EMPTY_ROUNDS && (box === 'text' || box === 'shell'); round++) {
      await exec.run(['send-keys', '-t', pane, ...agent.emptyBoxKeys]);
      box = await until(look, (b) => b === 'empty' || b === 'attachment', EMPTY_WAIT_MS);
    }
    if (box === 'attachment' && opts.waits) {
      await exec.run(['send-keys', '-t', pane, 'Escape']);
      box = await until(look, (b) => b === 'empty', BOX_WAIT_MS);
    }
  }
  const stays = box === 'attachment' && opts.empty && !opts.waits;
  if (box !== 'empty' && !stays) return false;
  if (opts.pasting() === false) return false;
  const shown = async () => (await until(read, (b) => b === 'text', BOX_WAIT_MS)) === 'text';
  const split = agent.splitPaste?.(text);
  if (split) {
    await pasteIntoPane(exec, pane, split.first, { submit: false });
    // Keys read in the same chunk as a paste can be taken as part of it, and they go only to the box
    // seen to hold it.
    await new Promise((r) => setTimeout(r, SUBMIT_PAUSE_MS));
    if (!(await shown())) return false;
    await exec.run(['send-keys', '-t', pane, ...split.keys]);
  }
  return pasteIntoPane(exec, pane, split ? split.rest : text, { submit: true, confirm: shown });
}

/**
 * Ends a dictation whose phrases were typed into a pane as the owner talked (`typed`, each followed
 * by a space). With a cleaned text and a pane that, polled right now, takes it (inputBoxFree) and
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
  if (o.clean !== null && now && agent && inputBoxFree(now)) {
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
