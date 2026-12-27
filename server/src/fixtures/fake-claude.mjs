// What a test runs in a tmux pane in Claude Code's place: it draws the screens of a question or of
// the input box as the captured ones of claude-code/ do, takes the keys and the bracketed pastes the
// hub sends, and writes what it was given to a file, one JSON line each.
//
// node --title=claude fake-claude.mjs <single|multi|box|low> <results file> [draft or paste delay in ms]
//
// `low` is a `single` question that only shows its first option in a pane under 20 rows.

import { appendFileSync } from 'node:fs';

const [mode, results, extra = ''] = process.argv.slice(2);
/** How long a paste takes to show, for a test that needs an answer to be in the middle. */
const delay = mode === 'box' ? 0 : Number(extra) || 0;

const RULE = '─'.repeat(60);
const faint = (text) => `\x1b[2m${text}\x1b[22m`;
const given = (what) => appendFileSync(results, `${JSON.stringify(what)}\n`);

const options = mode === 'multi' ? ['Manzana', 'Plátano', 'Fresa'] : ['PostgreSQL', 'SQLite'];
const checked = [false, true, false, false];
let cursor = 0;
/** The text of the input box, or of the question's field. */
let text = mode === 'box' ? extra : '';
let answered = false;

const free = options.length;
const submit = free + 1;

function rows() {
  if (mode === 'box') {
    const [first = '', ...rest] = text.split('\n');
    return ['● Listo.', '', RULE, `❯ ${first || faint('Try "fix lint errors"')}`, ...rest.map((row) => `  ${row}`), RULE, '  ⏵⏵ auto mode on (shift+tab to cycle)'];
  }
  if (answered) return ['● Recibido.'];
  const at = (i) => (cursor === i ? '  ❯ ' : '    ');
  const box = (i) => (mode === 'multi' ? `[${checked[i] ? '✔' : ' '}] ` : '');
  const [first = '', ...rest] = text.split('\n');
  if (mode === 'low' && process.stdout.rows < 20) {
    return [RULE, '  Ask · Base', '', '  ¿Qué base de datos?', `  ❯ 1. ${options[0]}`, '', '  +2 more options', '', '  ↑/↓ to navigate · enter to select · esc to cancel'];
  }
  return [
    RULE,
    mode === 'multi' ? '  Ask · Frutas' : '  Ask · Base',
    '',
    mode === 'multi' ? '  ¿Qué frutas te gustan?' : '  ¿Qué base de datos?',
    ...options.map((option, i) => `${at(i)}${i + 1}. ${box(i)}${option}`),
    `${at(free)}${free + 1}. ${box(free)}${first || faint('Type something else')}`,
    ...rest.map((row) => `       ${row}`),
    ...(mode === 'multi' ? [cursor === submit ? '  ❯    Submit' : '       Submit'] : []),
    '',
    cursor === free
      ? `  ↑/↓ to navigate · enter to ${mode === 'multi' ? 'confirm' : 'submit'} · ctrl+g to edit in Vim · esc to cancel`
      : '  ↑/↓ to navigate · enter to select · esc to cancel',
  ];
}

// At the foot of its pane: in another size it is another screen, as that of an agent is.
const draw = () => {
  const lines = rows();
  process.stdout.write(`\x1b[2J\x1b[H${'\r\n'.repeat(Math.max(0, process.stdout.rows - lines.length))}${lines.join('\r\n')}`);
};

function enter() {
  if (mode === 'box') {
    given({ sent: text });
    text = '';
  } else if (mode === 'single' || mode === 'low') {
    if (cursor === free && !text) return;
    given(cursor === free ? { text } : { option: options[cursor] });
    answered = true;
  } else if (cursor === submit) {
    given({ options: options.filter((_, i) => checked[i]), ...(checked[free] ? { text } : {}) });
    answered = true;
  } else if (cursor === free) {
    cursor = submit;
  } else {
    checked[cursor] = !checked[cursor];
  }
}

function digit(n) {
  if (mode === 'box' || cursor === free) text += n;
  else if (mode === 'multi') {
    if (n <= free + 1) checked[n - 1] = !checked[n - 1];
  } else if (n <= free) {
    given({ option: options[n - 1] });
    answered = true;
  }
}

function paste(pasted) {
  if (mode !== 'box' && cursor !== free) return;
  text += pasted.replace(/\r\n?/g, '\n');
  if (mode === 'multi') checked[free] = true;
}

const KEY = /^(?:\x1b\[200~([\s\S]*?)\x1b\[201~|\x1b[[O]([AB])|(\r)|(\d)|([\s\S]))/;

let pending = '';
process.stdin.setEncoding('utf8');
process.stdin.setRawMode(true);
process.stdin.on('data', (chunk) => {
  pending += chunk;
  // A paste may come in several reads.
  while (pending && !(pending.startsWith('\x1b[200~') && !pending.includes('\x1b[201~'))) {
    const [all, pasted, arrow, cr, n] = KEY.exec(pending);
    pending = pending.slice(all.length);
    if (pasted !== undefined) {
      setTimeout(() => {
        paste(pasted);
        draw();
      }, delay);
      continue;
    }
    if (arrow) cursor = Math.max(0, Math.min(mode === 'multi' ? submit : free, cursor + (arrow === 'A' ? -1 : 1)));
    else if (cr) enter();
    else if (n) digit(Number(n));
  }
  draw();
});
process.stdout.write('\x1b[?2004h');
// As the agents do when their pane changes size.
process.stdout.on('resize', draw);
draw();
