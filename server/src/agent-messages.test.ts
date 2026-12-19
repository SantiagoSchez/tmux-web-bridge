import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  AGENT_PENDING_MAX,
  AGENT_TEXT_MAX,
  agentAddress,
  checkAgentText,
  decideMessage,
  deliveredText,
  expireMessage,
  isAgentPane,
  messageTransition,
  noticeText,
  parseAgentAddress,
  pruneMessages,
  ruleMatches,
  samePair,
  tooManyPending,
} from '../../shared/agent-messages.js';
import type { AgentMessage, AgentMessageStatus, AgentRef, AgentRule } from '../../shared/types.js';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const ref = (host: string, hostName: string, space: string, windowName: string, pane: string): AgentRef => ({ host, hostName, space, window: '@1', windowName, pane, serverPid: 100 });
const A = ref('dev-box', 'Dev box', 'shop', 'checkout', '%3');
const B = ref('mac', 'Mac', 'api', 'server', '%2');

function msg(over: Partial<AgentMessage> = {}): AgentMessage {
  return { id: 42, at: 0, from: A, to: B, text: 'hola', status: 'pending', ...over };
}

test('an address is a machine id and a pane id, and nothing else', () => {
  assert.deepEqual(parseAgentAddress('dev-box:%3'), { host: 'dev-box', pane: '%3' });
  assert.deepEqual(parseAgentAddress('mac.local_2:%17'), { host: 'mac.local_2', pane: '%17' });
  assert.equal(agentAddress('mac', '%2'), 'mac:%2');
  for (const bad of ['mac:2', 'mac%2', ':%2', 'mac:%', 'mac:%2;ls', 'ma c:%2', 'mac:%2 ', 'mac:@2', 'mac:%2:%3', ''])
    assert.equal(parseAgentAddress(bad), null, bad);
});

test('a text must hold something and stay within the limit', () => {
  assert.equal(checkAgentText('hola'), null);
  assert.equal(checkAgentText('x'.repeat(AGENT_TEXT_MAX)), null);
  assert.match(checkAgentText('x'.repeat(AGENT_TEXT_MAX + 1)) ?? '', /8000 caracteres/);
  assert.match(checkAgentText('') ?? '', /vacío/);
  assert.match(checkAgentText('  \n\t ') ?? '', /vacío/);
});

test('a new message is refused once 50 wait for the owner', () => {
  const waiting = (n: number) => Array.from({ length: n }, (_, i) => msg({ id: i }));
  assert.equal(AGENT_PENDING_MAX, 50);
  assert.equal(tooManyPending(waiting(49)), false);
  assert.equal(tooManyPending(waiting(50)), true);
  // Accepted or ended messages do not count.
  assert.equal(tooManyPending([...waiting(49), msg({ id: 99, status: 'accepted' }), msg({ id: 98, status: 'delivered' })]), false);
});

test('each state moves only to the states that follow it', () => {
  const allowed: Record<AgentMessageStatus, AgentMessageStatus[]> = {
    pending: ['accepted', 'rejected', 'expired'],
    accepted: ['delivering', 'expired', 'failed'],
    delivering: ['delivered', 'failed'],
    delivered: [],
    rejected: [],
    expired: [],
    failed: [],
  };
  const all = Object.keys(allowed) as AgentMessageStatus[];
  for (const from of all)
    for (const to of all) assert.equal(messageTransition(from, to), allowed[from].includes(to), `${from} → ${to}`);
});

test('accepting or allowing always accepts it by the owner; rejecting ends it with a notice to the sender', () => {
  assert.deepEqual(decideMessage(msg(), 'accept', 5), { ...msg(), status: 'accepted', by: 'owner', decidedAt: 5 });
  assert.deepEqual(decideMessage(msg(), 'always', 5), { ...msg(), status: 'accepted', by: 'owner', decidedAt: 5 });
  assert.deepEqual(decideMessage(msg(), 'reject', 5), { ...msg(), status: 'rejected', decidedAt: 5, endedAt: 5, notice: 'pending' });
});

test('a decision on a message that no longer waits changes nothing', () => {
  for (const status of ['accepted', 'delivering', 'delivered', 'rejected', 'expired', 'failed'] as const)
    for (const decision of ['accept', 'reject', 'always'] as const) assert.equal(decideMessage(msg({ status }), decision, 5), null, `${status} ${decision}`);
});

test('a message waiting 24 hours for the owner expires, with a notice to the sender', () => {
  assert.equal(expireMessage(msg({ at: 0 }), DAY - 1), null);
  assert.deepEqual(expireMessage(msg({ at: 0 }), DAY), { ...msg(), status: 'expired', endedAt: DAY, notice: 'pending', reason: 'Nadie lo aceptó en 24 horas' });
});

test('an accepted message not delivered within 24 hours of its acceptance expires', () => {
  const accepted = msg({ at: 0, status: 'accepted', by: 'owner', decidedAt: 10 * HOUR });
  assert.equal(expireMessage(accepted, 10 * HOUR + DAY - 1), null);
  assert.deepEqual(expireMessage(accepted, 10 * HOUR + DAY), { ...accepted, status: 'expired', endedAt: 10 * HOUR + DAY, notice: 'pending', reason: 'El destino no quedó libre en 24 horas' });
});

test('a message being pasted, or ended, never expires', () => {
  for (const status of ['delivering', 'delivered', 'rejected', 'expired', 'failed'] as const)
    assert.equal(expireMessage(msg({ status, decidedAt: 0 }), 10 * DAY), null, status);
});

test('a rule matches two spaces in either direction, and no third space', () => {
  const rule: AgentRule = { id: 'r1', a: { host: 'dev-box', space: 'shop' }, b: { host: 'mac', space: 'api' }, createdAt: 0 };
  assert.equal(ruleMatches(rule, { host: 'dev-box', space: 'shop' }, { host: 'mac', space: 'api' }), true);
  assert.equal(ruleMatches(rule, { host: 'mac', space: 'api' }, { host: 'dev-box', space: 'shop' }), true);
  assert.equal(ruleMatches(rule, { host: 'dev-box', space: 'web' }, { host: 'mac', space: 'api' }), false);
  // The same space name on another machine is another space.
  assert.equal(ruleMatches(rule, { host: 'mac', space: 'shop' }, { host: 'mac', space: 'api' }), false);
});

test('two pairs are the same whatever their order', () => {
  const shop = { host: 'dev-box', space: 'shop' };
  const api = { host: 'mac', space: 'api' };
  assert.equal(samePair([shop, api], [api, shop]), true);
  assert.equal(samePair([shop, api], [shop, api]), true);
  assert.equal(samePair([shop, api], [shop, { host: 'mac', space: 'web' }]), false);
});

test('the delivered text names the sender, how it was accepted and the reply command, then the text unchanged', () => {
  const text = 'Revisa el endpoint /api/x\n\ny dime "qué" pasa con $HOME';
  const owner = deliveredText(msg({ text, status: 'delivering', by: 'owner' }), '~/tmux-web-bridge/host-kit/twb-agent.sh');
  const [header, blank, ...rest] = owner.split('\n');
  assert.match(header, /^\[twb\] Message 42 from the Claude Code agent in window «checkout», space «shop», machine «Dev box» \(dev-box:%3\)/);
  assert.match(header, /approved by the owner/);
  assert.match(header, /~\/tmux-web-bridge\/host-kit\/twb-agent\.sh reply 42/);
  assert.equal(blank, '');
  assert.equal(rest.join('\n'), text);

  const rule = deliveredText(msg({ status: 'delivering', by: 'rule' }), '~/k/host-kit/twb-agent.sh');
  assert.match(rule, /allowed by a rule of the owner/);
  assert.doesNotMatch(rule, /approved by the owner/);
});

test('the delivered text of a reply says which message it answers', () => {
  assert.match(deliveredText(msg({ replyTo: 40, by: 'owner' }), '/k/twb-agent.sh').split('\n')[0], /in reply to your message 40/);
});

test('a receiver that cannot reply is told so instead of a command', () => {
  const header = deliveredText(msg({ by: 'owner' }), null).split('\n')[0];
  assert.doesNotMatch(header, /twb-agent\.sh/);
  assert.match(header, /cannot reply through twb until its kit is updated/);
});

test('the notice names the message, its receiver and why it was not delivered', () => {
  assert.equal(
    noticeText(msg({ status: 'rejected' })),
    '[twb] Your message 42 to the Claude Code agent in window «server», space «api», machine «Mac» (mac:%2) was rejected by the owner.',
  );
  assert.match(noticeText(msg({ status: 'expired' })), /^\[twb\] Your message 42 to .* expired: the owner did not decide on it within 24 hours\.$/);
  assert.match(noticeText(msg({ status: 'expired', decidedAt: 5 })), /expired: the receiver was not free within 24 hours of its acceptance\.$/);
  assert.match(noticeText(msg({ status: 'failed' })), /could not be delivered: the receiving pane closed or stopped running Claude Code\.$/);
});

test('ended messages stay 7 days; waiting and accepted ones stay whatever their age', () => {
  const now = 30 * DAY;
  const list = [
    msg({ id: 1, status: 'delivered', endedAt: now - 7 * DAY + 1 }),
    msg({ id: 2, status: 'rejected', endedAt: now - 7 * DAY }),
    msg({ id: 3, status: 'pending', at: 0 }),
    msg({ id: 4, status: 'accepted', at: 0, decidedAt: 0 }),
  ];
  assert.deepEqual(
    pruneMessages(list, now).map((m) => m.id),
    [1, 3, 4],
  );
});

test("a pane is an agent when it runs claude, or when the kit published its Claude Code session", () => {
  assert.equal(isAgentPane({ command: 'claude' }), true);
  assert.equal(isAgentPane({ command: 'zsh', claudeSession: 'abc' }), true);
  assert.equal(isAgentPane({ command: 'zsh' }), false);
  assert.equal(isAgentPane({ command: 'zsh', claudeSession: '' }), false);
});
