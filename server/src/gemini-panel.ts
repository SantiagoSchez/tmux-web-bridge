import { markedAgentOf } from '../../shared/agents.js';
import { geminiEmail } from '../../shared/gemini.js';
import type { ClientMessage, GeminiOp, HostInfo, ServerMessage } from '../../shared/types.js';
import type { GeminiAccounts } from './gemini-accounts.js';
import { geminiAccountId, type GeminiStore } from './gemini-store.js';
import type { UsageHistory } from './usage.js';

// What index.ts does with the Gemini accounts for the panel, apart from the composition itself: the
// operations of the `gemini` WebSocket message, the snapshot every client gets, and the readings of agy's
// statusline. Kept here so they can be tested without starting the hub.

type GeminiMessage = Extract<ClientMessage, { t: 'gemini' }>;

const BAD_REQUEST = 'Petición inválida';

const isText = (v: unknown): v is string => typeof v === 'string';

/** The operation of a message, checked: the panel is trusted, but a message of another kind must not reach the accounts. */
function checked(msg: GeminiMessage): GeminiOp {
  const m = msg as Record<string, unknown>;
  switch (m.op) {
    case 'loginStart':
      if (isText(m.host)) return { op: 'loginStart', host: m.host };
      break;
    case 'loginFinish':
      if (isText(m.code)) return { op: 'loginFinish', code: m.code };
      break;
    case 'loginCancel':
      return { op: 'loginCancel' };
    case 'switch':
      if (isText(m.id) && isText(m.host)) return { op: 'switch', id: m.id, host: m.host };
      break;
    case 'restart':
      if (isText(m.host)) return { op: 'restart', host: m.host };
      break;
    case 'rename':
      if (isText(m.id) && isText(m.alias)) return { op: 'rename', id: m.id, alias: m.alias };
      break;
    case 'remove':
      if (isText(m.id)) return { op: 'remove', id: m.id };
      break;
  }
  throw new Error(BAD_REQUEST);
}

/**
 * Runs a client's `gemini` message and answers it with `{ t: 'result', id: msg.req }`: `data` is the account
 * `loginFinish` kept, or null when agy refused the code (`info().login` then holds agy's error and a new link),
 * and null for every other operation; an error of the accounts (in Spanish) or an invalid message is `ok: false`.
 */
export async function handleGeminiMessage(accounts: GeminiAccounts, msg: GeminiMessage, send: (msg: ServerMessage) => void): Promise<void> {
  try {
    const op = checked(msg);
    let data: unknown = null;
    switch (op.op) {
      case 'loginStart':
        await accounts.loginStart(op.host);
        break;
      case 'loginFinish':
        data = await accounts.loginFinish(op.code);
        break;
      case 'loginCancel':
        await accounts.loginCancel();
        break;
      case 'switch':
        await accounts.switch(op.id, op.host);
        break;
      case 'restart':
        await accounts.restartAgy(op.host);
        break;
      case 'rename':
        accounts.rename(op.id, op.alias);
        break;
      case 'remove':
        accounts.remove(op.id);
        break;
    }
    send({ t: 'result', id: msg.req, ok: true, data });
  } catch (err) {
    send({ t: 'result', id: msg.req, ok: false, error: (err as Error).message });
  }
}

/** What a client that connects gets of the Gemini accounts. */
export function geminiAccountsMessage(accounts: GeminiAccounts): ServerMessage {
  return { t: 'geminiAccounts', info: accounts.info() };
}

/** Sends every change of the Gemini accounts to every client (`broadcast`). */
export function relayGeminiAccounts(accounts: GeminiAccounts, broadcast: (msg: ServerMessage) => void): void {
  accounts.on('change', () => broadcast(geminiAccountsMessage(accounts)));
}

/**
 * Puts what a machine's agy statusline published of each Gemini account's quota (`HostInfo.quota`) into the usage
 * history, as the Claude Code statusline's readings are, under `agy:<email>`. Only accounts the hub keeps: not a
 * removed one (its readings must not bring it back), nor an email of no account. The plan a reading carries goes to
 * the account when that reading is the freshest one seen (`onPlan` tells the panel when it changed). True when a
 * sample was added.
 */
export function feedGeminiQuota(info: HostInfo, store: GeminiStore, history: UsageHistory, onPlan: () => void): boolean {
  const removed = store.removedEmails();
  let added = false;
  for (const reading of info.quota ?? []) {
    const id = geminiAccountId(reading.email);
    if (removed.has(geminiEmail(reading.email)) || !store.get(id)) continue;
    if (reading.plan && store.setPlan(id, reading.plan, reading.updatedAt)) onPlan();
    added = history.addGemini(id, reading.buckets, reading.updatedAt) || added;
  }
  return added;
}

/**
 * Notices an agy pane signed in with an account other than the one the hub last saw on its machine (the pane's
 * statusline says `@agent_account`): the machine's login was changed behind the hub's back, and the hub should look
 * at it. Says it once per difference, since the panes of a machine whose switch is waiting keep reporting the old
 * account on every poll.
 */
export class AgyAccountWatch {
  private readonly seen = new Map<string, string>();

  /** True when `info`'s agy panes report an email the hub does not have for the machine, and it was not so on the last call. */
  differs(info: HostInfo, store: GeminiStore): boolean {
    const known = store.hostEmail(info.id);
    const other = new Set<string>();
    for (const pane of info.sessions.flatMap((s) => s.windows.flatMap((w) => w.panes))) {
      const email = pane.account && geminiEmail(pane.account);
      if (!pane.dead && email && markedAgentOf(pane)?.id === 'agy' && email !== known) other.add(email);
    }
    const key = [...other].sort().join(',');
    const before = this.seen.get(info.id) ?? '';
    if (key) this.seen.set(info.id, key);
    else this.seen.delete(info.id);
    return key !== '' && key !== before;
  }

  forget(hostId: string): void {
    this.seen.delete(hostId);
  }
}
