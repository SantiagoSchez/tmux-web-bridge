import { randomBytes } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pruneMessages, samePair } from '../../shared/agent-messages.js';
import type { AgentMessage, AgentRule, AgentSpace } from '../../shared/types.js';

// What the hub keeps of the agents' messages: the messages, waiting or on their way and the
// outcomes of the last 7 days (dataDir/agent-messages.json), and the owner's rules that let two
// spaces message each other (dataDir/agent-rules.json). A message found being pasted when the
// hub starts counts as delivered: a hub that stopped in the middle never pastes it twice.

function load<T>(file: string, tag: string): T | null {
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as T;
  } catch {
    console.warn(`[agentes] ${tag} ilegible: se empieza de cero`);
    return null;
  }
}

function save(file: string, data: unknown): void {
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, JSON.stringify(data), { mode: 0o600 });
  renameSync(tmp, file);
}

/** The agents' messages. Events: 'change' (AgentMessage[]). */
export class AgentMessageStore extends EventEmitter {
  private readonly file: string;
  private messages: AgentMessage[] = [];
  private nextId = 1;

  constructor(
    dataDir: string,
    private readonly now: () => number = Date.now,
  ) {
    super();
    this.file = join(dataDir, 'agent-messages.json');
    const data = load<{ nextId?: unknown; messages?: unknown }>(this.file, 'agent-messages.json');
    const list = Array.isArray(data?.messages) ? (data.messages as AgentMessage[]).filter((m) => typeof m?.id === 'number' && typeof m.status === 'string') : [];
    const at = this.now();
    this.messages = pruneMessages(
      list.map((m) => {
        if (m.status === 'delivering') m = { ...m, status: 'delivered', endedAt: at };
        if (m.notice === 'delivering') m = { ...m, notice: 'delivered' };
        return m;
      }),
      at,
    );
    this.nextId = Math.max(typeof data?.nextId === 'number' ? data.nextId : 1, ...this.messages.map((m) => m.id + 1));
  }

  get list(): AgentMessage[] {
    return [...this.messages];
  }

  get(id: number): AgentMessage | undefined {
    return this.messages.find((m) => m.id === id);
  }

  /** Keeps a new message under the next id. */
  add(m: Omit<AgentMessage, 'id'>): AgentMessage {
    const added = { ...m, id: this.nextId++ } as AgentMessage;
    this.messages.push(added);
    this.changed();
    return added;
  }

  /** Replaces the message of the same id. */
  update(m: AgentMessage): void {
    const i = this.messages.findIndex((x) => x.id === m.id);
    if (i < 0) return;
    this.messages[i] = m;
    this.changed();
  }

  private changed(): void {
    this.messages = pruneMessages(this.messages, this.now());
    save(this.file, { nextId: this.nextId, messages: this.messages });
    this.emit('change', this.list);
  }
}

/** The owner's «Permitir siempre» rules. Events: 'change' (AgentRule[]). */
export class AgentRuleStore extends EventEmitter {
  private readonly file: string;
  private rules: AgentRule[] = [];

  constructor(
    dataDir: string,
    private readonly now: () => number = Date.now,
  ) {
    super();
    this.file = join(dataDir, 'agent-rules.json');
    const data = load<{ rules?: unknown }>(this.file, 'agent-rules.json');
    const ok = (s: unknown): s is AgentSpace => typeof (s as AgentSpace)?.host === 'string' && typeof (s as AgentSpace).space === 'string';
    if (Array.isArray(data?.rules)) this.rules = (data.rules as AgentRule[]).filter((r) => typeof r?.id === 'string' && ok(r.a) && ok(r.b));
  }

  get list(): AgentRule[] {
    return [...this.rules];
  }

  /** The rule between two spaces: the one there was for the pair, in either order, or a new one. */
  add(a: AgentSpace, b: AgentSpace): AgentRule {
    const existing = this.rules.find((r) => samePair([r.a, r.b], [a, b]));
    if (existing) return existing;
    const rule: AgentRule = { id: randomBytes(6).toString('hex'), a: { host: a.host, space: a.space }, b: { host: b.host, space: b.space }, createdAt: this.now() };
    this.rules.push(rule);
    this.changed();
    return rule;
  }

  /** Removes a rule; false when there was none with that id. */
  revoke(id: string): boolean {
    const before = this.rules.length;
    this.rules = this.rules.filter((r) => r.id !== id);
    if (this.rules.length === before) return false;
    this.changed();
    return true;
  }

  private changed(): void {
    save(this.file, { rules: this.rules });
    this.emit('change', this.list);
  }
}
