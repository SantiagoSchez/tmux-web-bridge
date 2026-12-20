// The images behind a line an agent's provider links in a pane (imageRefs), to open them in the
// panel's viewer: each agent's finder is a script that runs on the pane's machine, and what parses
// its output into paths. The layouts are the agents' own, not APIs: Claude Code's checked with
// 2.1.325, Antigravity's with agy 1.6.1.

import type { AgentId, ImageQuery } from '../../shared/agents.js';
import { shQuote } from './exec.js';

/** A finder, ready for a pane: the script to run on its machine and what reads its output. */
export interface ImageLookup {
  script: string;
  /** The paths the script printed, the images of the reference in order; none when there is no match. */
  parse(out: string): string[];
}

/** The image reference a request asks for, from its query string: `n` (Claude Code) or `count` and `size` (Antigravity), or null. */
export function parseImageQuery(q: { n?: string; count?: string; size?: string }): ImageQuery | null {
  if (q.n !== undefined) return COUNT.test(q.n) ? { n: Number(q.n) } : null;
  return COUNT.test(q.count ?? '') && SIZE.test(q.size ?? '') ? { count: Number(q.count), size: q.size! } : null;
}

/** What the panel tells the user when a reference finds nothing. */
export function imagesMissing(query: ImageQuery): string {
  return 'n' in query ? `No encuentro la imagen ${query.n}` : `No encuentro esas ${query.count} imágenes`;
}

/**
 * The finder of an agent's reference, or null when the agent has no such reference or what
 * identifies the conversation or the image cannot safely go into its script. The session is the
 * agent's own (`PaneInfo.agentSession`): checked here, since it is the only thing a script embeds.
 */
export function imageLookup(agent: AgentId, session: string, query: ImageQuery): ImageLookup | null {
  if (agent === 'claude' && 'n' in query && CLAUDE_SESSION.test(session) && Number.isInteger(query.n) && query.n >= 1 && query.n <= 9999) {
    return { script: claudeScript(session, query.n), parse: parseSavedImage };
  }
  if (agent === 'agy' && 'count' in query && UUID.test(session) && Number.isInteger(query.count) && query.count >= 1 && query.count <= 9999 && SIZE.test(query.size)) {
    const { count, size } = query;
    return { script: agyScript(session), parse: (out) => agyImages(out, session, count, size) };
  }
  return null;
}

const COUNT = /^[1-9]\d{0,3}$/;
/** The size agy writes after a message's images: bytes, whole KB, or MB with a decimal. */
const SIZE = /^\d{1,7}(?:\.\d{1,2})? [KMG]?B$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Claude Code saves every pasted image, sent or not, as
// <tmp>/claude-<uid>/<encoded cwd>/<session>/images/<N>.<ext>. The numbering can start again in a
// session, and the file then holds the latest image with that number.

const CLAUDE_SESSION = /^[0-9a-f-]{36}$/;

/**
 * One shell script: every <N>.* of the session under claude-<uid> of each temporary folder
 * Claude Code may use ($TMPDIR, /tmp, macOS's per-user one), and I and the newest of them.
 * Call only with a session and a number imageLookup accepts.
 */
function claudeScript(session: string, n: number): string {
  return (
    `s=${shQuote(session)}; u=$(id -u); set --; ` +
    `for b in "\${TMPDIR:-}" /tmp "$(getconf DARWIN_USER_TEMP_DIR 2>/dev/null)"; do ` +
    `[ -n "$b" ] || continue; for f in "\${b%/}/claude-$u"/*/"$s"/images/${n}.*; do [ -f "$f" ] && set -- "$@" "$f"; done; done; ` +
    `[ $# -gt 0 ] && printf 'I\\t%s\\n' "$(ls -t "$@" | head -n 1)"; true`
  );
}

/** The path claudeScript printed, as a list of one, or none. */
function parseSavedImage(out: string): string[] {
  const line = out.split('\n').find((l) => l.startsWith('I\t'));
  const path = line?.slice(2);
  return path ? [path] : [];
}

// Antigravity keeps a conversation under ~/.gemini/antigravity-cli/brain/<id>/: its transcript in
// .system_generated/logs/transcript_full.jsonl, one JSON object per line, where each USER_INPUT
// lists its files in media[].uri; and the files the user sent in .user_uploaded/. The status line's
// own `transcript_path` names a folder that does not exist: never used.

/**
 * One shell script: the transcript's lines that hold media (JSON objects, so they start with `{`),
 * then each file of the conversation's upload folder as `S<TAB>bytes<TAB>path`. Call only with a
 * UUID.
 */
function agyScript(conversation: string): string {
  return (
    `d="$HOME/.gemini/antigravity-cli/brain/"${shQuote(conversation)}; t="$d/.system_generated/logs/transcript_full.jsonl"; ` +
    `if [ -f "$t" ]; then grep -F '"media":[' "$t"; ` +
    `for f in "$d"/.user_uploaded/*; do [ -f "$f" ] && printf 'S\\t%s\\t%s\\n' "$(wc -c <"$f" | tr -d ' ')" "$f"; done; fi; true`
  );
}

/** The sizes agy may write for `bytes`: below 1 KiB in bytes, below 1 MiB the whole KB, above MiB with a decimal (truncated or rounded). */
function agySizes(bytes: number): string[] {
  if (bytes < 1024) return [`${bytes} B`];
  if (bytes < 1024 * 1024) return [`${Math.floor(bytes / 1024)} KB`];
  const mb = bytes / (1024 * 1024);
  return [...new Set([(Math.floor(mb * 10) / 10).toFixed(1), mb.toFixed(1)])].map((s) => `${s} MB`);
}

/**
 * The files of the latest user message of the conversation with `count` images whose total, as agy
 * writes it, is `size` (what agyScript printed). The paths are the script's own listing of the
 * conversation's upload folder, matched to the message's files by name, so only a file of that folder
 * is ever answered, whatever a message's uri says.
 */
export function agyImages(out: string, conversation: string, count: number, size: string): string[] {
  const folder = `/brain/${conversation}/.user_uploaded`;
  const inFolder = (path: string) => {
    const slash = path.lastIndexOf('/');
    const name = path.slice(slash + 1);
    return path.startsWith('/') && path.slice(0, slash).endsWith(folder) && name !== '' && name !== '.' && name !== '..' ? name : null;
  };
  const files = new Map<string, { path: string; bytes: number }>();
  const messages: string[][] = [];
  for (const line of out.split('\n')) {
    if (line.startsWith('S\t')) {
      const [bytes, ...path] = line.slice(2).split('\t');
      const name = inFolder(path.join('\t'));
      if (name && /^\d+$/.test(bytes)) files.set(name, { path: path.join('\t'), bytes: Number(bytes) });
    } else if (line.startsWith('{')) {
      let entry: { type?: unknown; media?: unknown };
      try {
        entry = JSON.parse(line);
      } catch {
        continue;
      }
      if (entry.type !== 'USER_INPUT' || !Array.isArray(entry.media)) continue;
      const names = entry.media.map((m: { uri?: unknown } | null) => (typeof m?.uri === 'string' ? inFolder(m.uri) : null));
      // A message with a file outside the conversation's uploads is not one of its uploads.
      if (names.every((n): n is string => n !== null)) messages.push(names);
    }
  }
  for (const names of messages.reverse()) {
    if (names.length !== count) continue;
    const found = names.map((n) => files.get(n));
    if (!found.every((f) => f !== undefined)) continue;
    if (agySizes(found.reduce((sum, f) => sum + f.bytes, 0)).includes(size)) return found.map((f) => f.path);
  }
  return [];
}
