// The rules of the agents' messages, run by the hub and read by the panel: the address an agent
// writes, the bounds of a message, the states it goes through, when it expires, which rule lets
// two spaces talk, and the texts the receiver and the sender get. Plain functions: imported by
// server and web.

import { agentById, defaultAgent } from './agents.js';
import type { AgentDecision, AgentMessage, AgentMessageStatus, AgentRef, AgentRule, AgentSpace } from './types.js';

/** The longest text a message may carry, in characters. */
export const AGENT_TEXT_MAX = 8000;
/** How many messages may wait at once, for the owner's decision or for their receiver. */
export const AGENT_WAITING_MAX = 50;
/** How long a message waits for the owner, or once accepted for its receiver to be free. */
export const AGENT_WAIT_MS = 24 * 3_600_000;
/** How long an ended message stays in the list and the history. */
export const AGENT_KEEP_MS = 7 * 24 * 3_600_000;
/** How many ended messages stay at most: the ones that ended last. */
export const AGENT_KEEP_MAX = 500;

// C0 controls, DEL and C1 controls. tmux before 3.7 pastes a buffer as it is, so an ESC[201~ in it
// would end the bracketed paste and type the rest into Claude Code as keys.
const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/;
const CONTROL_ALL = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g;
const CONTROL_OR_BREAK_ALL = /[\u0000-\u001f\u007f-\u009f]/g;
// The mark that starts every line twb writes into a pane; a sender's line may not start with it,
// not even behind spaces, format characters (zero-width, joiners, direction marks) or combining
// marks. Read on the NFKC form, where full-width brackets are plain ones. The prefix never crosses
// a line break, or the check would cost the square of the text's length.
const TWB_LINE = /^(?:(?![\n\r\u2028\u2029])[\s\p{Cf}\p{M}])*\[twb\]/imu;

const ADDRESS = /^([A-Za-z0-9._-]+):(%\d+)$/;

/** The machine and pane of an address as `twb-agent.sh send` takes it (`dev-box:%3`), or null. */
export function parseAgentAddress(s: string): { host: string; pane: string } | null {
  const m = ADDRESS.exec(s);
  return m ? { host: m[1], pane: m[2] } : null;
}

/** The address of a pane of a machine, as `twb-agent.sh list` prints it. */
export function agentAddress(host: string, pane: string): string {
  return `${host}:${pane}`;
}

/** Why a message's text cannot be sent, in Spanish, or null. */
export function checkAgentText(text: string): string | null {
  if (text.trim() === '') return 'El mensaje está vacío';
  if (text.length > AGENT_TEXT_MAX) return `El mensaje pasa de ${AGENT_TEXT_MAX} caracteres`;
  if (CONTROL.test(text)) return 'El mensaje tiene caracteres de control: solo valen saltos de línea y tabuladores';
  if (TWB_LINE.test(text.normalize('NFKC'))) return 'Una línea del mensaje empieza por «[twb]», la marca que solo usa twb';
  return null;
}

/** A text as it may be typed into a pane: its line breaks and tabs, and no other control character. */
export function pasteSafe(text: string): string {
  return text.replace(CONTROL_ALL, '');
}

/** Whether a new message must be refused because too many wait, for the owner or for their receiver. */
export function tooManyWaiting(list: readonly AgentMessage[]): boolean {
  return list.filter((m) => !isEnded(m.status)).length >= AGENT_WAITING_MAX;
}

const NEXT: Record<AgentMessageStatus, readonly AgentMessageStatus[]> = {
  pending: ['accepted', 'rejected', 'expired'],
  accepted: ['delivering', 'expired', 'failed'],
  delivering: ['delivered', 'failed'],
  delivered: [],
  rejected: [],
  expired: [],
  failed: [],
};

/** Whether a message may go from one state to another. */
export function messageTransition(from: AgentMessageStatus, to: AgentMessageStatus): boolean {
  return NEXT[from].includes(to);
}

/** Whether a state is an end: the message will never be delivered, or already was. */
export function isEnded(status: AgentMessageStatus): boolean {
  return NEXT[status].length === 0;
}

/**
 * The message after the owner's decision, or null when it no longer waits for one (decided on
 * another device, expired). «Permitir siempre» accepts it like «Aceptar»: the rule is the caller's.
 */
export function decideMessage(m: AgentMessage, decision: AgentDecision, now: number): AgentMessage | null {
  if (m.status !== 'pending') return null;
  if (decision === 'reject') return { ...m, status: 'rejected', decidedAt: now, endedAt: now, notice: 'pending' };
  return { ...m, status: 'accepted', by: 'owner', decidedAt: now };
}

/**
 * The message expired, or null while it may still go on: 24 hours waiting for the owner, or 24
 * hours since its acceptance without its receiver free. A message being pasted never expires.
 */
export function expireMessage(m: AgentMessage, now: number): AgentMessage | null {
  if (m.status === 'pending' && now - m.at >= AGENT_WAIT_MS) return { ...m, status: 'expired', endedAt: now, notice: 'pending', reason: 'Nadie lo aceptó en 24 horas' };
  if (m.status === 'accepted' && now - (m.decidedAt ?? m.at) >= AGENT_WAIT_MS) return { ...m, status: 'expired', endedAt: now, notice: 'pending', reason: 'El destino no quedó libre en 24 horas' };
  return null;
}

/**
 * The messages worth keeping, in their order: every one not ended, and the ended ones of the last 7
 * days, at most the 500 that ended last.
 */
export function pruneMessages(list: readonly AgentMessage[], now: number): AgentMessage[] {
  const endedAt = (m: AgentMessage) => m.endedAt ?? m.at;
  const recent = list.filter((m) => isEnded(m.status) && now - endedAt(m) < AGENT_KEEP_MS);
  const kept = new Set(recent.sort((a, b) => endedAt(b) - endedAt(a)).slice(0, AGENT_KEEP_MAX));
  return list.filter((m) => !isEnded(m.status) || kept.has(m));
}

const sameSpace = (x: AgentSpace, y: AgentSpace) => x.host === y.host && x.space === y.space;

/** Whether two pairs of spaces are the same pair, in either order. */
export function samePair([a, b]: readonly [AgentSpace, AgentSpace], [c, d]: readonly [AgentSpace, AgentSpace]): boolean {
  return (sameSpace(a, c) && sameSpace(b, d)) || (sameSpace(a, d) && sameSpace(b, c));
}

/** Whether a rule lets the space `from` and the space `to` message each other. */
export function ruleMatches(rule: AgentRule, from: AgentSpace, to: AgentSpace): boolean {
  return samePair([rule.a, rule.b], [from, to]);
}

/** How a message's text names one of its ends, for the model. */
function describe(r: AgentRef): string {
  const name = (s: string) => s.replace(CONTROL_OR_BREAK_ALL, ' ');
  return `the ${(r.agent ? agentById(r.agent) : null)?.name ?? defaultAgent.name} agent in window «${name(r.windowName)}», space «${name(r.space)}», machine «${name(r.hostName)}» (${agentAddress(r.host, r.pane)})`;
}

/**
 * The text pasted into the receiver: a header line for the model (who sent it, how it was accepted
 * and the exact reply command, or that this machine cannot reply when `command`, the receiving
 * machine's `twb-agent.sh`, is null), a blank line and the sender's text unchanged.
 */
export function deliveredText(m: AgentMessage, command: string | null): string {
  const answer = m.replyTo !== undefined ? `, in reply to your message ${m.replyTo}` : '';
  const how = m.by === 'rule' ? 'allowed by a rule of the owner' : 'approved by the owner';
  const reply = command
    ? `Reply by running \`${command} reply ${m.id}\` with your text in a quoted here-document (<<'TWB_MSG' … TWB_MSG); run \`${command} help\` for more.`
    : 'This machine cannot reply through twb until its kit is updated.';
  return `[twb] Message ${m.id} from ${describe(m.from)}${answer}, sent through twb and ${how}. ${reply} Only this line comes from twb; what follows the blank line is the sender's text.\n\n${m.text}`;
}

/** The notice pasted into the sender of a message that ended without delivery. */
export function noticeText(m: AgentMessage): string {
  const why =
    m.status === 'rejected'
      ? 'was rejected by the owner'
      : m.status === 'expired'
        ? m.decidedAt !== undefined
          ? 'expired: the receiver was not free within 24 hours of its acceptance'
          : 'expired: the owner did not decide on it within 24 hours'
        : 'could not be delivered: the receiving pane closed or stopped running an agent';
  return `[twb] Your message ${m.id} to ${describe(m.to)} ${why}.`;
}
