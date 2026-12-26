// An agent's input box for tests on a real tmux: it draws a box as Claude Code or Antigravity do
// and edits its draft with the keys the hub types, as they do (Ctrl+U and Backspace before the
// cursor, Ctrl+K and Delete after it, `!` for the shell mode, Home, End, a bracketed paste, Escape). What
// Enter submits, and each Escape, goes to a file, one JSON line each.
//
// Run: node fake-box.mjs '<options as JSON>', with the options of `Box` below.

import { appendFileSync } from 'node:fs';

/**
 * @typedef {object} Box
 * @property {'claude' | 'agy'} agent
 * @property {string} out      The file of what was submitted.
 * @property {string} [draft]  What the box holds at the start.
 * @property {number} [cursor] Where the cursor is in it (its end by default).
 * @property {boolean} [shell] In shell mode.
 * @property {boolean} [attachment] A file pending above the box (agy).
 * @property {boolean} [scrolls] The box grows with its draft and the pane scrolls it out of sight, as
 *   Claude Code in its normal mode. Without it, a tall box scrolls its own text and says on its rules
 *   how many rows are hidden, as Claude Code in full-screen mode.
 * @property {boolean} [stuck] No key deletes anything.
 * @property {boolean} [permission] A paste finds a permission on screen instead of the box.
 * @property {number} [drawMs] How long the screen takes to show a change.
 */

/** @type {Box} */
const o = JSON.parse(process.argv[2]);
let text = o.draft ?? '';
let cursor = o.cursor ?? text.length;
let shell = o.shell ?? false;
let attachment = o.attachment ?? false;
let asking = false;

const RULE = '─'.repeat(60);
const ROWS = 6;
const record = (entry) => appendFileSync(o.out, `${JSON.stringify(entry)}\n`);

/** The screen: the conversation, then the box between two rules, or the permission in its place. */
function screen() {
  if (asking) return ['● Bash(rm -rf build)', RULE, 'Do you want to proceed?', '❯ 1. Yes', '  2. No'];
  const lines = text.split('\n');
  const agy = o.agent === 'agy';
  // A long draft shows the rows around the cursor: agy marks the first of them with its prompt and
  // keeps plain rules; Claude Code marks only the first row of the draft and labels its rules.
  const height = o.scrolls ? lines.length : ROWS;
  const at = text.slice(0, cursor).split('\n').length - 1;
  const from = Math.max(0, Math.min(at - 2, lines.length - height));
  const mark = shell ? '!' : agy ? '>' : '❯';
  const pending = attachment ? ['  ▸ 📎 1 media attached (file, 75 B, image/png)'] : [];
  const rule = (arrow, hidden) => (hidden > 0 && !agy ? `─── ${arrow} ${hidden} more ${'─'.repeat(40)}` : RULE);
  const rows = lines.slice(from, from + height).map((line, i) => `${(agy ? i : from + i) ? ' ' : mark} ${line}`);
  return ['● Listo.', ...pending, rule('↑', from), ...rows, rule('↓', lines.length - from - rows.length), '  ? for shortcuts'];
}

let drawing = null;
function draw() {
  drawing ??= setTimeout(() => {
    drawing = null;
    process.stdout.write(`\x1b[2J\x1b[H${screen().join('\r\n')}`);
  }, o.drawMs ?? 0);
}

const remove = (from, to) => {
  if (o.stuck) return;
  text = text.slice(0, from) + text.slice(to);
  cursor = from;
};
const insert = (s) => {
  text = text.slice(0, cursor) + s + text.slice(cursor);
  cursor += s.length;
};
/** The ends of the line the cursor is on. */
const lineStart = () => text.lastIndexOf('\n', cursor - 1) + 1;
const lineEnd = () => (text.indexOf('\n', cursor) + 1 || text.length + 1) - 1;

const KEYS = {
  '\x15': () => remove(cursor ? lineStart() : 0, cursor),
  '\x0b': () => remove(cursor, lineEnd()),
  '\x7f': () => {
    if (cursor) remove(cursor - 1, cursor);
    else if (!text && !o.stuck) shell = false;
  },
  '\x1b[3~': () => remove(cursor, cursor + 1),
  // Home and End, as tmux sends them.
  '\x1b[1~': () => {
    cursor = lineStart();
  },
  '\x1b[4~': () => {
    cursor = lineEnd();
  },
  '\x1b': () => {
    record({ escape: true });
    attachment = false;
  },
  '\r': () => {
    if (asking) return record({ answered: true });
    record({ text, shell, attachment });
    text = '';
    cursor = 0;
    shell = false;
    attachment = false;
  },
};

/** Claude Code takes the `!` that starts a paste into its empty box as the key of its shell mode. */
function paste(s) {
  const bang = o.agent === 'claude' && !text && !shell && s.startsWith('!');
  if (bang) shell = true;
  insert(bang ? s.slice(1) : s);
}

const PASTE = '\x1b[200~';
const END = '\x1b[201~';
let input = '';
function read() {
  while (input) {
    if (input.startsWith(PASTE)) {
      const end = input.indexOf(END);
      if (end < 0) return;
      if (o.permission) asking = true;
      else paste(input.slice(PASTE.length, end).replace(/\r/g, '\n'));
      input = input.slice(end + END.length);
      continue;
    }
    // Part of a longer sequence still on its way.
    const sequences = ['\x1b[3~', '\x1b[1~', '\x1b[4~'];
    if (input.length > 1 && [PASTE, ...sequences].some((s) => s.startsWith(input))) return;
    const key = [...sequences, '\x1b', '\r', '\x15', '\x0b', '\x7f'].find((k) => input.startsWith(k));
    if (key) {
      KEYS[key]();
      input = input.slice(key.length);
    } else {
      if (input[0] === '!' && !text && !shell) shell = true;
      else insert(input[0]);
      input = input.slice(1);
    }
  }
}

process.stdin.setRawMode(true);
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  input += chunk;
  read();
  draw();
});
// Ask for bracketed pastes, as both agents do: tmux marks a paste only for an app that did.
process.stdout.write('\x1b[?2004h');
draw();
