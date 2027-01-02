import { effect, signal, untracked } from '@preact/signals';
import { ENVELOPE_MS, envelopeArc, envelopeNext, mailDue, type MailSeen, type Point } from '../../shared/board-jump';
import { endTask } from '../../shared/board-messages';
import type { AgentMail, MessageSender } from '../../shared/types';
import { endOf, inSight, passOnLayer, seatOf, stillMoving, watchedBoard } from './boardJump';
import { columnPending } from './boardSettle';
import { prefs, reducedMotion } from './prefs';
import { agentMail, agentMessages, tasks } from './state';

// The envelope that flies on the board from the sender of a message to its receiver, once, as the
// message is let through (spec board-agent-messages, design D7): over the layer of the jumps, with
// the Web Animations API. Which ones fly and their curve are of shared/board-jump.ts.

/** Its size, that of its drawing of 16 by 12 squares. */
const WIDTH = 26;
const HEIGHT = 19.5;
/** How long an envelope waits for the card of its sender to be back. */
const WAIT_MS = 3000;
/** How often it looks whether it is. */
const LOOK_MS = 60;
/** How long the mascot of a receiver carries the mark of what arrived. */
const MARK_MS = 4000;
/** The paths of the drawing: the outline, the paper inside it and the flap. */
const DRAWING = [
  ['edge', 'M0 0h16v12H0z'],
  ['paper', 'M1 1h14v10H1z'],
  ['edge', 'M1 2h2v1H1zM3 3h2v1H3zM5 4h2v1H5zM7 5h2v1H7zM9 4h2v1H9zM11 3h2v1h-2zM13 2h2v1h-2z'],
] as const;

/** The cards whose mascot an envelope has just reached. */
export const mailed = signal<ReadonlySet<string>>(new Set());
const marks = new Map<string, ReturnType<typeof setTimeout>>();

function mark(id: string): void {
  clearTimeout(marks.get(id));
  mailed.value = new Set(mailed.peek()).add(id);
  marks.set(
    id,
    setTimeout(() => {
      const left = new Set(mailed.peek());
      left.delete(id);
      mailed.value = left;
    }, MARK_MS),
  );
}

function envelope(): HTMLElement {
  const el = document.createElement('div');
  el.className = 'tb-envelope';
  const svg = el.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
  svg.setAttribute('viewBox', '0 0 16 12');
  svg.setAttribute('shape-rendering', 'crispEdges');
  for (const [name, d] of DRAWING) {
    const path = svg.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path'));
    path.setAttribute('class', name);
    path.setAttribute('d', d);
  }
  return el;
}

/** Measured as it takes off, from where its two ends are then. */
function fly(board: HTMLElement, from: NonNullable<ReturnType<typeof seatOf>>, to: NonNullable<ReturnType<typeof seatOf>>, done: () => void): void {
  const origin = board.getBoundingClientRect();
  const local = ({ x, y }: Point) => ({ x: x - origin.left, y: y - origin.top });
  const end = (seat: typeof from) => local(endOf(seat.column, seat.box, WIDTH / 2).at);
  const at = envelopeArc(end(from), end(to), { left: WIDTH / 2, top: HEIGHT / 2, right: origin.width - WIDTH / 2, bottom: origin.height - HEIGHT / 2 });
  const keyframes = Array.from({ length: 25 }, (_, i) => {
    const p = at(i / 24);
    return { transform: `translate(${p.x - WIDTH / 2}px, ${p.y - HEIGHT / 2}px) scale(${p.scale})` };
  });
  const el = envelope();
  passOnLayer(el, () => el.animate(keyframes, { duration: ENVELOPE_MS, easing: 'cubic-bezier(.4, 0, .35, 1)', fill: 'both' }), done);
}

/** What was seen of the messages the board is sent. */
let seen: MailSeen | null = null;

/**
 * Sends the envelope of a message once the card of its sender is back (no decision left on it here,
 * no change of column to come and nothing moving), or at `until` from where it is. Given up once the
 * board it was due on is not watched: it does not fly later.
 */
function send(message: AgentMail, board: HTMLElement, until: number): void {
  setTimeout(() => {
    if (watchedBoard() !== board) return;
    // One no longer listed has been delivered and followed by another, or has ended.
    const mail = agentMail.peek().find((m) => m.id === message.id);
    // An automation has no card, so its message flies no envelope.
    const card = (end: MessageSender) => endTask(tasks.peek(), end)?.id;
    const from = card((mail ?? message).from);
    const to = card((mail ?? message).to);
    const writing = agentMessages.peek().some((m) => m.id === message.id && m.status === 'pending');
    if (Date.now() < until && from !== undefined && (writing || columnPending(from) || stillMoving(from))) return send(message, board, until);

    const next = envelopeNext(
      { from, to, delivered: !mail || mail.status === 'delivered' },
      {
        still: reducedMotion() || !prefs.peek().mascots,
        free: prefs.peek().mascotJumps - board.querySelectorAll('.tb-envelope').length,
        inSight: (id) => {
          const seat = seatOf(id);
          return !!seat && inSight(seat.box, seat.column);
        },
      },
    );
    if (next === 'hold' && seen) seen = { ...seen, held: new Set(seen.held).add(message.id) };
    if (next !== 'fly') return;
    const start = seatOf(from!);
    const landing = seatOf(to!);
    // Neither is drawn under the board's filter.
    if (start && landing) fly(board, start, landing, () => mark(to!));
  }, LOOK_MS);
}

/** Before the hub sends any: what is there as the panel loads is not a list. */
const unsent = agentMail.peek();

effect(() => {
  const list = agentMail.value;
  if (list === unsent) return;
  untracked(() => {
    const board = watchedBoard();
    const next = mailDue(seen, list, !!board);
    seen = next.seen;
    for (const message of list) if (board && next.due.includes(message.id)) send(message, board, Date.now() + WAIT_MS);
  });
});
