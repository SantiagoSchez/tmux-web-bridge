// What a test runs in a tmux pane in Claude Code's place: it draws the screens of a question or of
// the input box as the captured ones of claude-code/ do, takes the keys and the bracketed pastes the
// hub sends, and writes what it was given to a file, one JSON line each.
//
// node --title=claude fake-claude.mjs <single|multi|box|low|pages> <results file> [draft or paste delay in ms]
//
// `low` is a `single` question that only shows its first option in a pane under 20 rows. `pages` is
// three questions asked at once, gone through with the side arrows, and the step that confirms them; of
// a long text given there it shows only the end, as Claude Code does in a pane with too few rows.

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
/** How much of a long text the field of a page shows. */
const SHOWN = 60;

/** The questions of `pages`, each with what is chosen in it: the numbers of its options, and a text. */
const PAGES = [
  { header: 'Base', text: '¿Qué base de datos?', options: ['PostgreSQL', 'SQLite'] },
  { header: 'Frutas', text: '¿Qué frutas te gustan?', options: ['Manzana', 'Plátano', 'Fresa'], multiple: true },
  { header: 'Sitio', text: '¿Dónde se aloja?', options: ['Nube', 'Local'] },
].map((page) => ({ ...page, chosen: new Set(), own: '', ownChosen: false }));
/** The page on screen; as many as there are on the step that confirms them. */
let at = 0;

const answerOf = (page) => [...page.options.filter((_, i) => page.chosen.has(i)), ...(page.ownChosen ? [page.own] : [])];
const onField = () => at < PAGES.length && cursor === PAGES[at].options.length;

function pageRows() {
  const tabs = `  Ask  ${PAGES.map((p) => `${p.header}${answerOf(p).length ? ' ✔' : ''}`).join('   ')}   Submit`;
  const mark = (i) => (cursor === i ? '  ❯ ' : '    ');
  const footer = (rest) => `  ↑/↓ to navigate · ${rest} · esc to cancel`;
  if (at === PAGES.length) {
    const listed = PAGES.map((p) => `  ${`${p.header}:`.padEnd(9)}${answerOf(p).join(', ') || 'Not answered'}`);
    return [RULE, tabs, '', ...listed, '', `${mark(0)}1. Submit answers`, `${mark(1)}2. Cancel`, '', footer('←/→ to switch · enter to select')];
  }
  const page = PAGES[at];
  const box = (ticked) => (page.multiple ? `[${ticked ? '✔' : ' '}] ` : '');
  const tick = (given) => (!page.multiple && given ? ' ✔' : '');
  const n = page.options.length;
  return [
    RULE,
    tabs,
    '',
    `  ${page.text}`,
    ...page.options.map((option, i) => `${mark(i)}${i + 1}. ${box(page.chosen.has(i))}${option}${tick(page.chosen.has(i))}`),
    `${mark(n)}${n + 1}. ${box(page.ownChosen)}${page.own ? `${page.own.slice(-SHOWN)}${tick(page.ownChosen) && ` ${tick(page.ownChosen)}`}` : faint('Type something else')}`,
    ...(page.multiple ? [`${cursor === n + 1 ? '  ❯    ' : '       '}Next`] : []),
    '',
    onField()
      ? footer(`enter to ${page.multiple ? 'confirm' : 'submit'} · ctrl+g to edit in Vim`)
      : footer(`←/→ to switch · ${page.multiple ? 'space to toggle' : 'enter to select'}`),
  ];
}

function goTo(page) {
  at = Math.max(0, Math.min(PAGES.length, page));
  cursor = 0;
}

/** Chooses row `i` of a page with one answer, the one to write in being past its options, and goes on. */
function choose(i) {
  const page = PAGES[at];
  page.chosen = new Set(i < page.options.length ? [i] : []);
  page.ownChosen = i === page.options.length;
  goTo(at + 1);
}

function toggle(i) {
  const page = PAGES[at];
  if (i === page.options.length) page.ownChosen = !page.ownChosen;
  else if (!page.chosen.delete(i)) page.chosen.add(i);
}

function confirm() {
  given({ answers: PAGES.map(answerOf) });
  answered = true;
}

function pageKey({ pasted, arrow, cr, n }) {
  const page = PAGES[at];
  if (pasted !== undefined) {
    if (!onField()) return;
    page.own += pasted;
    if (page.multiple) page.ownChosen = true;
  } else if (arrow === 'A' || arrow === 'B') {
    const last = !page ? 1 : page.options.length + (page.multiple ? 1 : 0);
    cursor = Math.max(0, Math.min(last, cursor + (arrow === 'A' ? -1 : 1)));
  } else if (arrow) {
    // In the field they move inside its text.
    if (!onField()) goTo(at + (arrow === 'D' ? -1 : 1));
  } else if (cr) {
    if (!page) {
      if (cursor === 0) confirm();
    } else if (!page.multiple) {
      if (!onField() || page.own) choose(cursor);
    } else if (onField()) cursor = page.options.length + 1;
    else if (cursor > page.options.length) goTo(at + 1);
    else toggle(cursor);
  } else if (n) {
    if (onField()) page.own += n;
    else if (!page) {
      if (n === '1') confirm();
    } else if (page.multiple) {
      if (n <= page.options.length + 1) toggle(n - 1);
    } else if (n <= page.options.length) choose(n - 1);
  }
}

function rows() {
  if (mode === 'pages') return answered ? ['● Recibido.'] : pageRows();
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

const KEY = /^(?:\x1b\[200~([\s\S]*?)\x1b\[201~|\x1b[[O]([ABCD])|(\r)|(\d)|([\s\S]))/;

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
        if (mode === 'pages') pageKey({ pasted });
        else paste(pasted);
        draw();
      }, delay);
      continue;
    }
    if (mode === 'pages') {
      pageKey({ arrow, cr, n });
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
