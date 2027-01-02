import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agentById } from '../../shared/agents.js';
import type { PaneInfo, TaskPageAnswer, TaskPageUnanswered } from '../../shared/types.js';
import { answerPages, answerQuestion, asksNothing, fingerprintOf, PaneLocks, QuestionReader, readQuestion, taskQuestion, TypedTexts } from './answers.js';
import { BoardError } from './board.js';
import { locate, readList, shownPages } from './question-pages.js';
import type { TmuxExec } from './exec.js';
import { autoContinuing, countingDown } from './fixtures/countdown.js';
import { lowPane } from './fixtures/low-pane.js';
import { capture, plainScreen } from './fixtures/screen.js';
import { TallWindows } from './tall-window.js';

// The tmux of a machine is the boundary: a pane whose screens are those the agents drew
// (fixtures/) and change with the keys that reach it, so what is asserted is what was typed.

const FAST = { step: 1, limit: 40 };
/** A captured screen as `capture-pane -p` gives it, to edit it. */
const plain = (name: string, agent?: 'agy' | 'copilot') => plainScreen(name, agent).join('\n');

const paneOf = (agent: string, state = 'question'): PaneInfo => ({ id: '%1', agent, state }) as unknown as PaneInfo;
const CLAUDE = paneOf('claude');
const AGY = paneOf('agy');
const COPILOT = paneOf('copilot');

/**
 * What takes a fake pane on: the steps it goes through, or what it shows after each thing that reaches it,
 * nothing when that leaves it as it is.
 */
type Steps = [string, string, number?][] | ((did: string) => string | undefined);

/**
 * A pane that shows `start`. Each step names what has to reach it (`keys …` or `paste …`) for it to
 * show the next screen: anything else leaves it as it is. A step can say how many looks still show the
 * screen before it, and keys that do not wait for its own are logged as such. `log` is all that reached it.
 */
function fakeTmux(start: string, steps: Steps = [], published = '') {
  let screen = start;
  let drawing: { next: string; looks: number } | null = null;
  const look = () => {
    if (drawing && drawing.looks-- <= 0) {
      screen = drawing.next;
      drawing = null;
    }
  };
  let buffer = '';
  const log: string[] = [];
  const queue = typeof steps === 'function' ? [] : [...steps];
  const exec = {
    run: async (args: string[], _timeout?: number, input?: string): Promise<string> => {
      if (args.includes('capture-pane')) look();
      // As tmux does: the styles of a screen come only with `-e`.
      if (args[0] === 'capture-pane') return args.includes('-e') ? screen : screen.replace(/\x1b\[[0-9;:]*m/g, '');
      // The screen with the time its window last wrote on the row before it.
      if (args[0] === 'display-message' && args.includes('capture-pane')) return `100 ${published}\n${screen}`;
      if (args[0] === 'load-buffer') {
        buffer = input!;
        return '';
      }
      const did = args[0] === 'paste-buffer' ? `paste ${buffer}` : args[0] === 'send-keys' ? `keys ${args.slice(3).join(' ')}` : args.join(' ');
      log.push(drawing ? `${did} before the screen showed the last` : did);
      if (typeof steps === 'function') screen = steps(did) ?? screen;
      else if (queue[0]?.[0] === did) {
        const [, next, looks] = queue.shift()!;
        if (looks) drawing = { next, looks };
        else screen = next;
      }
      return '';
    },
  } as unknown as TmuxExec;
  return { exec, log };
}

/** The fingerprint the panel holds of the question a screen shows. */
async function seen(screen: string, pane: PaneInfo): Promise<string> {
  const asked = await readQuestion(fakeTmux(screen).exec, pane);
  assert.ok(asked, 'the screen shows no question');
  return fingerprintOf(asked);
}

/** Answers the question of `screen` and gives back what reached the pane, or why it was refused. */
async function answer(pane: PaneInfo, screen: string, steps: [string, string][], given: { options?: string[]; text?: string; fingerprint?: string }) {
  const tmux = fakeTmux(screen, steps);
  const fingerprint = given.fingerprint ?? (await seen(screen, pane));
  const refused = await answerQuestion(tmux.exec, pane, { ...given, fingerprint }, FAST).then(
    () => null,
    (e: unknown) => {
      assert.ok(e instanceof BoardError, String(e));
      return `${e.status} ${e.message}`;
    },
  );
  return { log: tmux.log, refused };
}

const GONE = '409 La pregunta ya no está';
const FAILED = '502 No se ha podido dar la respuesta: revisa el agente';
const DRAFT = '409 Hay algo escrito en el campo de respuesta del agente';
const FIELD_OPEN = '409 El campo de respuesta está abierto en el agente: contesta allí';
const NO_TEXT = '409 Esa pregunta no admite otra respuesta';

const CLAUDE_ONE = capture('2.1.358-question-single');
const CLAUDE_OPEN = capture('2.1.358-question-single-free-open');
const CLAUDE_TYPED = capture('2.1.358-question-single-free-typed');
const CLAUDE_TEXT = 'MariaDB 3\nsegunda línea; con "comillas" $HOME `x`\n\ncuarta;';
const CLAUDE_PERMISSION = capture('2.1.358-permission');
const CLAUDE_REVIEW = capture('2.1.358-question-review');

/** Claude Code's question with several answers: its ticks, what is under the cursor and what is written in its own row. */
function claudeMulti(ticks: [boolean, boolean, boolean, boolean], cursor: 1 | 2 | 3 | 4 | 'submit', draft = ''): string {
  const at = (row: number | 'submit') => (cursor === row ? '❯' : ' ');
  const box = (i: number) => (ticks[i] ? '[✔]' : '[ ]');
  const open = cursor === 4;
  return [
    '─'.repeat(100),
    '  Ask · Frutas',
    '',
    '  ¿Qué frutas te gustan?',
    ...['Manzana', 'Plátano', 'Fresa'].flatMap((fruit, i) => [`  ${at(i + 1)} ${i + 1}. ${box(i)} ${fruit}`, '           Una fruta']),
    `  ${at(4)} 4. ${box(3)} ${draft || '\x1b[2mType something else\x1b[0m'}`,
    `  ${at('submit')}    Submit`,
    '',
    `  ↑/↓ to navigate · enter to confirm · ${open ? 'ctrl+g to edit in Vim · ' : ''}esc to cancel`,
  ].join('\n');
}

const AGY_ONE = capture('question', 'agy');
const AGY_OPEN = capture('question-free-open', 'agy');
const AGY_MULTI = capture('question-multi-checked', 'agy');
/** Antigravity's question with several answers, with these ticked. */
const agyMulti = (ticks: [boolean, boolean, boolean]) =>
  plain('question-multi-checked', 'agy').replace(/\[[ x]\](?= (Manzana|Plátano|Fresa))/g, (_box, fruit: string) => (ticks[['Manzana', 'Plátano', 'Fresa'].indexOf(fruit)] ? '[x]' : '[ ]'));
/** The same question with its field open, holding `text`. */
const agyField = (menu: string, text: string, footer = 'enter Submit All · esc Back') =>
  menu.replace(/^ {2}↑\/↓ Navigate.*$/m, ['  Your answer:', ...(text || '\n').split('\n').map((l) => `  ${l}`), '', `  ${footer}`].join('\n'));

const COPILOT_ONE = capture('question', 'copilot');
const COPILOT_OPEN = capture('question-free-open', 'copilot');
/** The open field of Copilot's question, holding `text`. */
const copilotField = (text: string) => plain('question-free-open', 'copilot').replace('❯ Type your answer...', `❯ ${text.split('\n').join('\n  ')}`);
/** Copilot's question with several answers: its ticks and the row under the cursor (4: its own field). */
function copilotMulti(ticks: [boolean, boolean, boolean], cursor: number): string {
  const rows = ['Manzana', 'Plátano', 'Fresa', 'Other (type your answer)'].map((label, i) => ` ${cursor === i + 1 ? '❯' : ' '} ${ticks[i] ? '✓' : '•'} ${label}`);
  const rule = '─'.repeat(100);
  return [rule, ' Copilot needs information.', ' Cuéntame', '', '  Base  [Frutas]', '', ' Frutas:', ...rows, '', ' ↑/↓ select · space toggle · enter accept · shift+tab prev · ctrl+d decline · esc cancel', rule].join('\n');
}

// One answer

test('an option is chosen with its number in Claude Code and Antigravity, with the arrows in Copilot CLI', async () => {
  assert.deepEqual(await answer(CLAUDE, CLAUDE_ONE, [], { options: ['2'] }), { log: ['keys 2'], refused: null });
  assert.deepEqual(await answer(AGY, AGY_ONE, [], { options: ['2'] }), { log: ['keys 2'], refused: null });
  assert.deepEqual(await answer(COPILOT, COPILOT_ONE, [], { options: ['3'] }), { log: ['keys Down Down Enter'], refused: null });
});

test('with the cursor on the row to write in, Claude Code is taken off it before the number', async () => {
  assert.deepEqual(await answer(CLAUDE, CLAUDE_TYPED, [['keys Up', CLAUDE_ONE]], { options: ['2'] }), { log: ['keys Up', 'keys 2'], refused: null });
});

test('a cursor that does not leave the row to write in gets no number', async () => {
  assert.deepEqual(await answer(CLAUDE, CLAUDE_TYPED, [], { options: ['2'] }), { log: ['keys Up'], refused: FAILED });
});

test('while the field of Antigravity is open no option is picked, and nothing is typed', async () => {
  assert.deepEqual(await answer(AGY, AGY_OPEN, [], { options: ['1'] }), { log: [], refused: FIELD_OPEN });
});

test('a question that is no longer the one shown gets nothing', async () => {
  const fingerprint = await seen(CLAUDE_ONE, CLAUDE);
  assert.deepEqual(await answer(CLAUDE, CLAUDE_PERMISSION, [], { options: ['2'], fingerprint }), { log: [], refused: GONE });
  assert.deepEqual(await answer(CLAUDE, capture('2.1.337-empty'), [], { text: 'MariaDB', fingerprint }), { log: [], refused: GONE });
});

test('an option the question does not offer, both an option and a text, or neither, is a bad request', async () => {
  for (const given of [{ options: ['7'] }, { options: ['1', '2'] }, { options: ['1'], text: 'hola' }]) {
    assert.deepEqual(await answer(CLAUDE, CLAUDE_ONE, [], given), { log: [], refused: '400 petición inválida' }, JSON.stringify(given));
  }
  for (const given of [{}, { options: [] }, { text: '  \n ' }]) {
    assert.deepEqual(await answer(CLAUDE, CLAUDE_ONE, [], given), { log: [], refused: '400 Marca alguna opción o escribe una respuesta' }, JSON.stringify(given));
  }
});

// A free answer

test('Claude Code: the cursor goes to its field with the arrows, the text is pasted trimmed and submitted', async () => {
  const steps: [string, string][] = [
    ['keys Down Down', CLAUDE_OPEN],
    [`paste ${CLAUDE_TEXT}`, CLAUDE_TYPED],
  ];
  assert.deepEqual(await answer(CLAUDE, CLAUDE_ONE, steps, { text: `\n  ${CLAUDE_TEXT}  \n\n` }), { log: ['keys Down Down', `paste ${CLAUDE_TEXT}`, 'keys Enter'], refused: null });
});

test('Antigravity: its number opens the field, and Enter goes once the field shows the end of the text', async () => {
  const text = 'primera línea\nsegunda\ntercera\ncuarta\nquinta';
  const menu = plain('question-free-open', 'agy');
  const shown = menu.replace(/Your answer:\n[\s\S]*?(?= {2}enter Submit)/, 'Your answer:\n  tercera\n  cuarta\n  quinta\n\n');
  const steps: [string, string][] = [
    ['keys 3', AGY_OPEN],
    [`paste ${text}`, shown],
  ];
  assert.deepEqual(await answer(AGY, AGY_ONE, steps, { text }), { log: ['keys 3', `paste ${text}`, 'keys Enter'], refused: null });
});

test('Copilot CLI: the arrows reach its field, and a long paste it folds is submitted when its lines are those sent', async () => {
  const text = Array.from({ length: 200 }, (_, i) => `línea ${i + 1}`).join('\n');
  const steps: [string, string][] = [
    ['keys Down Down Down', COPILOT_OPEN],
    [`paste ${text}`, copilotField('[Paste #1 - 200 lines]')],
  ];
  const question = plain('question-free-open', 'copilot').split('\n');
  const menu = question.slice(0, question.findIndex((row) => row.includes('enter accept')) + 2).join('\n').replace('❯ Other (type your answer below)', '  Other (type your answer)').replace('   PostgreSQL', ' ❯ PostgreSQL').replace('   SQLite', '   SQLite\n   MariaDB');
  assert.deepEqual(await answer(COPILOT, menu, steps, { text }), { log: ['keys Down Down Down', `paste ${text}`, 'keys Enter'], refused: null });
});

test('a field that does not open gets no text and no Enter', async () => {
  assert.deepEqual(await answer(CLAUDE, CLAUDE_ONE, [], { text: 'MariaDB' }), { log: ['keys Down Down'], refused: FAILED });
});

test('a field that does not show the text is not submitted: on an empty one Enter would answer nothing', async () => {
  const steps: [string, string][] = [['keys 3', AGY_OPEN]];
  assert.deepEqual(await answer(AGY, AGY_ONE, steps, { text: 'MariaDB' }), { log: ['keys 3', 'paste MariaDB'], refused: FAILED });
});

test('a permission that takes the place of the field during the paste is not answered', async () => {
  const steps: [string, string][] = [
    ['keys Down Down', CLAUDE_OPEN],
    ['paste MariaDB', CLAUDE_PERMISSION],
  ];
  assert.deepEqual(await answer(CLAUDE, CLAUDE_ONE, steps, { text: 'MariaDB' }), { log: ['keys Down Down', 'paste MariaDB'], refused: FAILED });
});

test('a permission that takes the place of the question stops a free answer at whichever step it comes', async () => {
  // Before the answer reaches the pane: it is another question.
  assert.deepEqual(await answer(CLAUDE, CLAUDE_PERMISSION, [], { text: 'MariaDB', fingerprint: await seen(CLAUDE_ONE, CLAUDE) }), { log: [], refused: GONE });
  // In the place of the field the arrows were for: nothing is pasted on it.
  assert.deepEqual(await answer(CLAUDE, CLAUDE_ONE, [['keys Down Down', CLAUDE_PERMISSION]], { text: 'MariaDB' }), { log: ['keys Down Down'], refused: FAILED });
  // Between the Enter that leaves the field of several answers and the one that sends them.
  const steps: [string, string][] = [
    ['keys 1', claudeMulti([true, false, false, false], 1)],
    ['keys Down Down Down', claudeMulti([true, false, false, false], 4)],
    ['paste MariaDB', claudeMulti([true, false, false, true], 4, 'MariaDB')],
    ['keys Enter', CLAUDE_PERMISSION],
  ];
  assert.deepEqual(await answer(CLAUDE, claudeMulti([false, false, false, false], 1), steps, { options: ['1'], text: 'MariaDB' }), {
    log: ['keys 1', 'keys Down Down Down', 'paste MariaDB', 'keys Enter'],
    refused: FAILED,
  });
});

test('a draft already in the field is kept: nothing is pasted over it', async () => {
  assert.deepEqual(await answer(CLAUDE, CLAUDE_TYPED, [], { text: 'MariaDB' }), { log: [], refused: DRAFT });
  assert.deepEqual(await answer(AGY, agyField(plain('question-free-open', 'agy').replace(/\n {2}Your answer:[\s\S]*?enter Submit · esc Back/, '\n  ↑/↓ Navigate'), 'a medias', 'enter Submit · esc Back'), [], { text: 'MariaDB' }), { log: [], refused: DRAFT });
});

test('a permission and the review of several answers take no text', async () => {
  for (const screen of [CLAUDE_PERMISSION, CLAUDE_REVIEW]) {
    assert.deepEqual(await answer(CLAUDE, screen, [], { text: 'hola' }), { log: [], refused: NO_TEXT });
  }
  assert.deepEqual(await answer(CLAUDE, CLAUDE_REVIEW, [], { options: ['1'] }), { log: ['keys 1'], refused: null });
});

// Several answers

test('Claude Code: only the boxes that differ are pressed, each once seen, and «Submit» sends them', async () => {
  const steps: [string, string][] = [
    ['keys 1', claudeMulti([true, true, false, false], 1)],
    ['keys 2', claudeMulti([true, false, false, false], 1)],
    ['keys 3', claudeMulti([true, false, true, false], 1)],
    ['keys Down Down Down Down', claudeMulti([true, false, true, false], 'submit')],
  ];
  assert.deepEqual(await answer(CLAUDE, claudeMulti([false, true, false, false], 1), steps, { options: ['1', '3'] }), {
    log: ['keys 1', 'keys 2', 'keys 3', 'keys Down Down Down Down', 'keys Enter'],
    refused: null,
  });
});

test('a box that does not change stops the answer before it is sent', async () => {
  assert.deepEqual(await answer(CLAUDE, claudeMulti([false, false, false, false], 1), [], { options: ['1', '3'] }), { log: ['keys 1'], refused: FAILED });
});

test('a tick made in the terminal after the card was drawn refuses the answer', async () => {
  const fingerprint = await seen(claudeMulti([false, false, false, false], 1), CLAUDE);
  assert.deepEqual(await answer(CLAUDE, claudeMulti([false, true, false, false], 1), [], { options: ['1'], fingerprint }), { log: [], refused: GONE });
});

test('«Submit» that the cursor never reaches gets no Enter', async () => {
  assert.deepEqual(await answer(CLAUDE, claudeMulti([true, false, false, false], 1), [], { options: ['1'] }), { log: ['keys Down Down Down Down'], refused: FAILED });
});

test('Claude Code: options and a text, the boxes first and then the field, and Enter twice', async () => {
  const steps: [string, string][] = [
    ['keys 1', claudeMulti([true, false, false, false], 1)],
    ['keys Down Down Down', claudeMulti([true, false, false, false], 4)],
    ['paste y kiwi', claudeMulti([true, false, false, true], 4, 'y kiwi')],
    ['keys Enter', claudeMulti([true, false, false, true], 'submit', 'y kiwi')],
  ];
  assert.deepEqual(await answer(CLAUDE, claudeMulti([false, false, false, false], 1), steps, { options: ['1'], text: 'y kiwi' }), {
    log: ['keys 1', 'keys Down Down Down', 'paste y kiwi', 'keys Enter', 'keys Enter'],
    refused: null,
  });
});

test('Claude Code: a draft left ticked in its row is unticked when the card sends no text', async () => {
  const steps: [string, string][] = [
    ['keys 4', claudeMulti([true, false, false, false], 1, 'a medias')],
    ['keys Down Down Down Down', claudeMulti([true, false, false, false], 'submit', 'a medias')],
  ];
  assert.deepEqual(await answer(CLAUDE, claudeMulti([true, false, false, true], 1, 'a medias'), steps, { options: ['1'] }), {
    log: ['keys 4', 'keys Down Down Down Down', 'keys Enter'],
    refused: null,
  });
});

test('Claude Code: a text over a draft ticked in its row is refused before any box is pressed', async () => {
  assert.deepEqual(await answer(CLAUDE, claudeMulti([false, false, false, true], 1, 'a medias'), [], { options: ['1'], text: 'kiwi' }), { log: [], refused: DRAFT });
});

test('Antigravity: the boxes with their digits, and Enter sends them', async () => {
  const steps: [string, string][] = [
    ['keys 1', agyMulti([true, true, false])],
    ['keys 2', agyMulti([true, false, false])],
  ];
  assert.deepEqual(await answer(AGY, AGY_MULTI, steps, { options: ['1'] }), { log: ['keys 1', 'keys 2', 'keys Enter'], refused: null });
});

test('Antigravity: a text goes after the boxes, in the field its number opens', async () => {
  const steps: [string, string][] = [
    ['keys 1', agyMulti([true, true, false])],
    ['keys 4', agyField(agyMulti([true, true, false]), '')],
    ['paste y kiwi', agyField(agyMulti([true, true, false]), 'y kiwi')],
  ];
  assert.deepEqual(await answer(AGY, agyMulti([false, true, false]), steps, { options: ['1', '2'], text: 'y kiwi' }), {
    log: ['keys 1', 'keys 4', 'paste y kiwi', 'keys Enter'],
    refused: null,
  });
});

test('Copilot CLI: space ticks the option under the cursor, and Enter on an option sends them', async () => {
  const steps: [string, string][] = [
    ['keys Space', copilotMulti([true, false, false], 1)],
    ['keys Down Down Space', copilotMulti([true, false, true], 3)],
  ];
  assert.deepEqual(await answer(COPILOT, copilotMulti([false, false, false], 1), steps, { options: ['1', '3'] }), {
    log: ['keys Space', 'keys Down Down Space', 'keys Enter'],
    refused: null,
  });
});

// The question as the board shows it

const asked = async (screen: string, pane: PaneInfo) => {
  const found = await readQuestion(fakeTmux(screen).exec, pane);
  assert.ok(found);
  return taskQuestion(found, pane);
};

const onRow = (screen: string, row: number) => screen.replace('❯ 3. No', '  3. No').replace(`  ${row}. Yes`, `❯ ${row}. Yes`);
const COPILOT_PERMISSION = onRow(plain('permission-command-on-no', 'copilot'), 1);
const COPILOT_ON_NO = capture('permission-command-on-no', 'copilot');
const COPILOT_NOTE = capture('permission-command-no-typed', 'copilot');
const ASKING = paneOf('copilot', 'attention');

test('Copilot CLI: the number of a permission\'s «No» only puts the cursor on it, and Enter goes once the screen shows it there', async () => {
  assert.deepEqual(await answer(ASKING, COPILOT_PERMISSION, [['keys 3', COPILOT_ON_NO]], { options: ['3'] }), { log: ['keys 3', 'keys Enter'], refused: null });
  assert.deepEqual(await answer(ASKING, COPILOT_PERMISSION, [], { options: ['3'] }), { log: ['keys 3'], refused: FAILED });
  assert.deepEqual(await answer(ASKING, COPILOT_PERMISSION, [], { options: ['1'] }), { log: ['keys 1'], refused: null });
});

test('Copilot CLI: with the cursor on «No», which takes a note, it is moved off before another number', async () => {
  const onTwo = onRow(plain('permission-command-on-no', 'copilot'), 2);
  assert.deepEqual(await answer(ASKING, COPILOT_ON_NO, [['keys Up', onTwo]], { options: ['1'] }), { log: ['keys Up', 'keys 1'], refused: null });
  assert.deepEqual(await answer(ASKING, COPILOT_ON_NO, [], { options: ['1'] }), { log: ['keys Up'], refused: FAILED });
});

test('Copilot CLI: a note left written in «No» is not sent: picking it is refused', async () => {
  assert.deepEqual(await answer(ASKING, COPILOT_NOTE, [], { options: ['3'] }), { log: [], refused: DRAFT });
  // Written and left out of sight, with the cursor elsewhere: it shows once the cursor is on the row.
  assert.deepEqual(await answer(ASKING, COPILOT_PERMISSION, [['keys 3', COPILOT_NOTE]], { options: ['3'] }), { log: ['keys 3'], refused: DRAFT });
});

test('Copilot CLI: a note in «No» does not stop another option, though it goes out of sight with the cursor', async () => {
  const left = onRow(plain('permission-command-on-no', 'copilot'), 2);
  assert.deepEqual(await answer(ASKING, COPILOT_NOTE, [['keys Up', left]], { options: ['1'] }), { log: ['keys Up', 'keys 1'], refused: null });
  // The same menu whether the note is in sight or not, with its «No» named as such.
  const [written, empty] = await Promise.all([COPILOT_NOTE, left].map((screen) => readQuestion(fakeTmux(screen).exec, ASKING)));
  assert.equal(fingerprintOf(written!), fingerprintOf(empty!));
  assert.equal(written!.prompt.choices[2]!.label, 'No, and tell Copilot what to do differently (Esc to stop)');
});

/** Copilot's menu alone, its field out of sight and the cursor on the option of that row. */
const copilotOn = (row: 1 | 2 | 3) => {
  const rows = plain('question-free-list', 'copilot').split('\n');
  const menu = rows.slice(0, rows.findIndex((r) => r.includes('enter accept')) + 2).join('\n').replace('❯ Other (type your answer below)', '  Other (type your answer)');
  return menu.replace(`   ${['rojo', 'verde', 'azul'][row - 1]}`, ` ❯ ${['rojo', 'verde', 'azul'][row - 1]}`);
};

test('Copilot CLI: the cursor goes to the start of a note left in the field, then up, before an option is chosen', async () => {
  // The cursor is on its field, holding three lines: Ctrl+Home takes it to the start, whence an Up leaves.
  const written = capture('question-free-list', 'copilot');
  const climb = 'keys C-Home Up Up Up Up';
  assert.deepEqual(await answer(COPILOT, written, [[climb, copilotOn(1)]], { options: ['2'] }), { log: [climb, 'keys Down Enter'], refused: null });
  // Seen halfway, on the last option, nothing is chosen from there.
  assert.deepEqual(await answer(COPILOT, written, [[climb, copilotOn(3)]], { options: ['2'] }), { log: [climb], refused: FAILED });
});

test('Copilot CLI: on the row to answer in with its box hidden, only arrows are pressed, as Ctrl+Home scrolls the conversation there', async () => {
  // Enter on the empty field hides its box, the cursor left on the row.
  const rows = plain('question-free-list', 'copilot').split('\n');
  const hidden = rows.slice(0, rows.findIndex((r) => r.includes('enter accept')) + 2).join('\n');
  const climb = 'keys Up Up Up Up';
  assert.deepEqual(await answer(COPILOT, hidden, [[climb, copilotOn(1)]], { options: ['2'] }), { log: [climb, 'keys Down Enter'], refused: null });
});

test('Copilot CLI: several answers are sent from an option, never with Enter inside a note of several lines', async () => {
  const rule = '─'.repeat(100);
  const written = [copilotMulti([true, false, false], 4).replace('  • Other', '❯ • Other'), rule, '❯ pasos:', '  1. uno', rule].join('\n');
  const climb = 'keys C-Home Up Up Up Up';
  const steps: [string, string][] = [[climb, copilotMulti([true, false, false], 1)]];
  assert.deepEqual(await answer(COPILOT, written, steps, { options: ['1'] }), { log: [climb, 'keys Enter'], refused: null });
});

test('a question: its text, its options and that it takes a text of the owner', async () => {
  const q = await asked(CLAUDE_ONE, CLAUDE);
  assert.deepEqual({ ...q, fingerprint: q.fingerprint.length }, {
    fingerprint: 64,
    kind: 'question',
    text: '¿Qué base de datos?',
    options: [
      { key: '1', label: 'PostgreSQL' },
      { key: '2', label: 'SQLite' },
    ],
    multiple: false,
    freeText: true,
  });
});

test('several answers: each option with its box apart from its label', async () => {
  const q = await asked(claudeMulti([true, false, true, false], 1), CLAUDE);
  assert.equal(q.multiple, true);
  assert.deepEqual(q.options, [
    { key: '1', label: 'Manzana', checked: true },
    { key: '2', label: 'Plátano', checked: false },
    { key: '3', label: 'Fresa', checked: true },
  ]);
});

test('a permission: what the agent wants to run, and no text of the owner', async () => {
  const q = await asked(CLAUDE_PERMISSION, paneOf('claude', 'attention'));
  assert.equal(q.kind, 'permission');
  assert.equal(q.freeText, false);
  assert.equal(q.text, 'Bash command\nCreate empty file uno.txt\n\ntouch uno.txt\n\nDo you want to proceed?');
  assert.deepEqual(q.options.map((o) => o.key), ['1', '2', '3', '4']);

  const copilot = await asked(capture('permission', 'copilot'), paneOf('copilot', 'attention'));
  assert.equal(copilot.kind, 'permission');
  assert.match(copilot.text, /^Create file\n/);
  assert.match(copilot.text, /hola\.txt[\s\S]*Do you want to create/);
  assert.doesNotMatch(copilot.text, /[│─╭╰]/);
  // Its command has a box of its own inside the permission's.
  const command = await asked(COPILOT_NOTE, paneOf('copilot', 'attention'));
  assert.match(command.text, /^crea marca\n\n *touch marca-5 && echo hola\n\nDo you want to run this command\?$/);

  const agy = await asked(capture('permission', 'agy'), paneOf('agy', 'attention'));
  assert.equal(agy.text, 'Requesting permission for:\n   rm junk.txt\nRun this command?');
});

test('a question wrapped over several rows keeps them all, and the review of the answers has its own text', async () => {
  const wrapped = CLAUDE_ONE.replace('¿Qué base de datos?', '¿Qué base de datos quieres para\n  el proyecto nuevo de la tienda?');
  assert.equal((await asked(wrapped, CLAUDE)).text, '¿Qué base de datos quieres para el proyecto nuevo de la tienda?');
  assert.equal((await asked(CLAUDE_REVIEW, CLAUDE)).text, 'Review your answers');
});

// The screens shared between devices

/** A screen as a tmux command gives it: under the time its window last wrote, when it asked for that too. */
const withWritten = (args: string[], screen: string) => (args[0] === 'display-message' ? `100\n${screen}` : screen);

test('the screen of a pane is read once for the devices that ask at once, and again when it is old or answered', async () => {
  let reads = 0;
  let now = 0;
  const exec = { run: async (args: string[]) => (args.includes('capture-pane') && reads++, withWritten(args, CLAUDE_ONE)) } as unknown as TmuxExec;
  const reader = new QuestionReader(new TallWindows(), () => now);
  const both = await Promise.all([reader.read('mac', exec, CLAUDE), reader.read('mac', exec, CLAUDE)]);
  assert.equal(reads, 1);
  assert.equal(both[0]?.text, '¿Qué base de datos?');
  now = 1000;
  await reader.read('mac', exec, CLAUDE);
  assert.equal(reads, 1);
  now = 1600;
  await reader.read('mac', exec, CLAUDE);
  assert.equal(reads, 2);
  reader.forget('mac', '%1');
  await reader.read('mac', exec, CLAUDE);
  assert.equal(reads, 3);
});

test('a reading still running is shared with whoever asks meanwhile, however long it has taken', async () => {
  let reads = 0;
  let now = 0;
  let answer = () => {};
  const slow = new Promise<void>((resolve) => (answer = resolve));
  const exec = { run: async (args: string[]) => (args.includes('capture-pane') && reads++, await slow, withWritten(args, CLAUDE_ONE)) } as unknown as TmuxExec;
  const reader = new QuestionReader(new TallWindows(), () => now);
  const first = reader.read('mac', exec, CLAUDE);
  now = 5000;
  const second = reader.read('mac', exec, CLAUDE);
  answer();
  assert.deepEqual(await second, await first);
  assert.equal(reads, 1);
});

/** A reader, the clock it looks at and the screen of the pane it reads, which the test changes. */
function reading(screen: string) {
  const pane = { screen, reads: 0, now: 0 };
  const exec = { run: async (args: string[]) => (args.includes('capture-pane') && pane.reads++, withWritten(args, pane.screen)) } as unknown as TmuxExec;
  const reader = new QuestionReader(new TallWindows(), () => pane.now);
  const at = (now: number, since = 100) => ((pane.now = now), reader.read('mac', exec, { ...CLAUDE, since }));
  return { pane, reader, at };
}

test('a screen that cannot be read is no question, once it has been so for a few seconds', async () => {
  const { at } = reading(capture('2.1.354-low-pane-question'));
  assert.equal(await at(0), undefined);
  assert.equal(await at(2900), undefined);
  assert.equal(await at(3000), null);

  let now = 0;
  const other = new QuestionReader(new TallWindows(), () => now);
  const down = { run: async () => Promise.reject(new Error('ssh: no route to host')) } as unknown as TmuxExec;
  assert.equal(await other.read('linux-box', down, CLAUDE), undefined);
  now = 3000;
  assert.equal(await other.read('linux-box', down, CLAUDE), null);
});

test('a question with some of its options out of sight is no question: the ones in sight are not all it offers', async () => {
  const cut = plain('2.1.354-low-pane-question').replace(/^ +\+4 more options/m, '    2. Rewrite it from scratch\n\n  +3 more options');
  assert.match(cut, /2\. Rewrite it from scratch\n\n  \+3 more options/);
  assert.equal(await readQuestion(fakeTmux(cut).exec, CLAUDE), null);
  // The same two options, once they are all of them.
  assert.equal((await readQuestion(fakeTmux(cut.replace(/^ +\+3 more options/m, '')).exec, CLAUDE))?.prompt.choices.length, 1);
});

test('the time a pane has shown no menu that can be read is counted again after a time with nobody looking', async () => {
  const { at } = reading(capture('2.1.354-low-pane-question'));
  await at(0);
  assert.equal(await at(3000), null);
  // The boards go on asking, a slow one included.
  assert.equal(await at(5000), null);
  assert.equal(await at(12_000), null);
  // Nobody looked for a while: the screen may be being drawn right now.
  assert.equal(await at(60_000), undefined);
  assert.equal(await at(62_000), undefined);
  assert.equal(await at(63_000), null);
});

test('a menu about to be drawn is looked for again at once, by one look for the devices that ask together', async () => {
  const { pane, at } = reading(capture('2.1.337-empty'));
  assert.deepEqual(await Promise.all([at(0), at(0)]), [undefined, undefined]);
  assert.equal(pane.reads, 1);
  pane.screen = CLAUDE_ONE;
  assert.equal((await at(100))?.text, '¿Qué base de datos?');
});

test('a menu read, a pane marked again or an answer typed give the next menu its own time to be drawn', async () => {
  const empty = capture('2.1.337-empty');
  const { pane, reader, at } = reading(empty);
  await at(0);
  pane.screen = CLAUDE_ONE;
  await at(2000);
  pane.screen = empty;
  assert.equal(await at(10_000), undefined, 'after a menu');
  assert.equal(await at(13_000), null);
  assert.equal(await at(20_000, 19_000), undefined, 'marked again');
  assert.equal(await at(23_000, 19_000), null);
  reader.forget('mac', '%1');
  assert.equal(await at(30_000, 19_000), undefined, 'after typing');
});

test('an option that goes on in more rows is read whole, and the hash of its menu still answers it', async () => {
  for (const [pane, name, agent, label] of [
    [paneOf('claude', 'attention'), '2.1.358-permission-wrapped-50', undefined, /commands in \/srv\/.*\/shop\/packages\/storefront$/],
    [paneOf('copilot', 'attention'), 'permission-wrapped-50', 'copilot', /in this directory \(\/srv\/shared-1000\/w\/\.\.\.\/copilot\)$/],
  ] as const) {
    // The card is drawn from a plain capture; the answer checks the screen again before typing.
    const drawn = (await readQuestion(fakeTmux(plain(name, agent as 'copilot' | undefined)).exec, pane))!;
    assert.match(taskQuestion(drawn, pane).options[1]!.label, label);
    const styled = agent ? capture(name, agent) : capture(name);
    assert.deepEqual(await answer(pane, styled, [], { options: ['2'], fingerprint: fingerprintOf(drawn) }), { log: ['keys 2'], refused: null });
  }
});

// One at a time

test('a pane is typed into by one at a time, and each machine has its own panes', () => {
  const locks = new PaneLocks();
  const release = locks.take('mac', '%1');
  assert.ok(release);
  assert.equal(locks.take('mac', '%1'), null);
  assert.ok(locks.take('linux-box', '%1'));
  release();
  assert.ok(locks.take('mac', '%1'));
});

// A refused permission fires no hook of any agent: the pane stays marked, and only the screen says
// that it asks nothing any more.

/** A tmux whose pane shows these screens, one per capture, and then the last. */
function showing(...screens: string[]) {
  let looks = 0;
  const exec = { run: async (): Promise<string> => screens[Math.min(looks++, screens.length - 1)]! } as unknown as TmuxExec;
  return { exec, looks: () => looks };
}
const marked = (agent: string, state = 'attention', since: number | undefined = Date.now() - 10_000): PaneInfo => ({ ...paneOf(agent, state), since });
const atOnce = async () => {};

test('a marked pane asks nothing once its screen shows the input box and no menu, with a draft in it or not', async () => {
  for (const [agent, screen] of [
    ['claude', capture('2.1.337-empty')],
    ['claude', capture('2.1.337-three-lines')],
    ['agy', capture('empty', 'agy')],
    ['copilot', capture('empty', 'copilot')],
  ] as const) {
    for (const state of ['attention', 'question']) assert.equal(await asksNothing(showing(screen).exec, marked(agent, state), atOnce), true, `${agent} ${state}`);
  }
});

test('with a menu on the screen, or with neither a menu nor a box, it goes on asking', async () => {
  for (const [agent, screen] of [
    ['claude', capture('2.1.358-permission')],
    ['claude', CLAUDE_ONE],
    ['claude', capture('2.1.358-question-free-cut')],
    ['claude', capture('2.1.354-low-pane-question')],
    ['agy', capture('permission', 'agy')],
    ['copilot', capture('permission', 'copilot')],
    ['copilot', capture('question-free-cut', 'copilot')],
  ] as const)
    assert.equal(await asksNothing(showing(screen).exec, marked(agent), atOnce), false, agent);
});

test('a mark can come before its menu: a pane marked just now is not looked at', async () => {
  const tmux = showing(capture('2.1.337-empty'));
  assert.equal(await asksNothing(tmux.exec, marked('claude', 'attention', Date.now()), atOnce), false);
  assert.equal(tmux.looks(), 0);
  // It had the mark when the hub first saw it: no one knows since when, and it is not just now.
  assert.equal(await asksNothing(tmux.exec, { ...paneOf('claude', 'attention') }, atOnce), true);
});

test('a menu that shows at the second look keeps the pane asking, and a pane with no agent is never free', async () => {
  const redrawing = showing(capture('2.1.337-empty'), capture('2.1.358-permission'));
  assert.equal(await asksNothing(redrawing.exec, marked('claude'), atOnce), false);
  assert.equal(redrawing.looks(), 2);
  assert.equal(await asksNothing(showing(capture('2.1.337-empty')).exec, { ...marked('claude'), agent: null }, atOnce), false);
});

test('whether a marked pane asks nothing is looked at once for the devices that ask at once, and again when that is old or answered', async () => {
  let looks = 0;
  let now = 0;
  const exec = { run: async () => (looks++, capture('2.1.337-empty')) } as unknown as TmuxExec;
  const reader = new QuestionReader(new TallWindows(), () => now);
  const pane = marked('claude');
  const ask = () => reader.asksNothing('mac', exec, pane);
  assert.deepEqual(await Promise.all([ask(), ask()]), [true, true]);
  // One reading for both: its two looks.
  assert.equal(looks, 2);
  now = 1000;
  await ask();
  assert.equal(looks, 2);
  now = 1600;
  await ask();
  assert.equal(looks, 4);
  reader.forget('mac', '%1');
  await ask();
  assert.equal(looks, 6);
  // A screen that cannot be read says nothing about it.
  const down = { run: async () => Promise.reject(new Error('ssh: no route to host')) } as unknown as TmuxExec;
  assert.equal(await reader.asksNothing('linux-box', down, pane), undefined);
});

test("the board shows a question's options whole, as their styles tell them from their descriptions", async () => {
  const asked = await readQuestion(fakeTmux(capture('2.1.358-question-light-second-40')).exec, CLAUDE);
  const question = taskQuestion(asked!, CLAUDE);
  assert.deepEqual(question.options.map((o) => o.label), [
    'Keep the current layout and only move the header of the shop page to the top',
    'Rewrite packages/storefront/src/components/checkout/PaymentMethodSelector.tsx from scratch',
  ]);
  assert.equal(question.freeText, true);
});

test('a question with several answers and wrapped options is answered in a narrow pane: each tick is seen, the same question', async () => {
  const steps: [string, string][] = [
    ['keys 1', capture('2.1.358-question-dark-ticked-40')],
    ['keys Down Down Down', capture('2.1.358-question-dark-next-40')],
    ['keys Enter', capture('2.1.358-question-dark-review-40')],
  ];
  assert.deepEqual(await answer(CLAUDE, capture('2.1.358-question-dark-multiple-40'), steps, { options: ['1'] }), {
    log: ['keys 1', 'keys Down Down Down', 'keys Enter'],
    refused: null,
  });
});

// A question that does not fit in its pane: the window is made tall to read it, once per question.

const CUT = capture('2.1.358-question-tall-15');
const WHOLE = capture('2.1.358-question-tall-200');

/** A moment after a window is put back, which until then may still be drawing itself. */
const settled = () => new Promise((r) => setTimeout(r, 600));

/** Every poll of a board between two moments. */
const polls = (from: number, to: number) => Array.from({ length: (to - from) / 2000 + 1 }, (_, i) => from + i * 2000);

/** A reader of the pane `lowPane` gives, and its question at each moment. */
function lowReading(low: string, tall: string) {
  const { pane, exec } = lowPane(low, tall);
  const windows = new TallWindows();
  const clock = { now: 0 };
  const reader = new QuestionReader(windows, () => clock.now);
  const at = (now: number, since = 100, agent = CLAUDE) => ((clock.now = now), reader.read('mac', exec, { ...agent, since }));
  let asSettled = 0;
  /** Asks at each moment, after `before`: those at which the window was made tall. */
  const madeTall = async (moments: number[], before: (now: number) => void = () => {}, since = 100) => {
    const made: number[] = [];
    for (const now of moments) {
      // Only a window just put back may still be drawing itself.
      if (pane.resizes.length > asSettled) await settled();
      asSettled = pane.resizes.length;
      before(now);
      const resizes = pane.resizes.length;
      await at(now, since);
      if (pane.resizes.length > resizes) made.push(now);
    }
    return made;
  };
  return { pane, exec, windows, reader, at, madeTall };
}

test('a question too tall for its pane is read whole, its window made tall once while its screen stays the same', async () => {
  const { pane, reader, at } = lowReading(CUT, WHOLE);
  assert.equal((await at(0))?.options.length, 4);
  assert.deepEqual([pane.resizes, pane.rows], [['200', '15'], 15]);
  // Its window drawn again: a look at one still settling gives the kept reading whatever it shows.
  await settled();
  assert.equal((await at(2000))?.options.length, 4);
  await settled();
  assert.equal((await at(4000))?.options.length, 4);
  assert.deepEqual(pane.resizes, ['200', '15']);
  // Another question in the same mark, then the pane marked again, then an answer typed.
  await settled();
  pane.low = CUT.replace('catálogo 1', 'catálogo 2');
  pane.tall = WHOLE.replace('catálogo 1', 'catálogo 2');
  assert.match((await at(6000))!.text, /catálogo 2/);
  assert.equal(pane.resizes.length, 4);
  await settled();
  await at(8000, 7000);
  assert.equal(pane.resizes.length, 6);
  reader.forget('mac', '%1');
  await at(10_000, 7000);
  assert.equal(pane.resizes.length, 8);
});

test('a question that cannot be read in a tall window either is tried again after waits that double, up to 30 s', async () => {
  const { at, madeTall } = lowReading(CUT, `${CUT}\n`);
  assert.deepEqual(await madeTall(polls(0, 90_000)), [0, 2000, 6000, 14_000, 30_000, 60_000, 90_000]);
  assert.equal(await at(92_000), null);
});

test('a question its program had not drawn yet when it was read is read whole at the next try', async () => {
  const { pane, at } = lowReading(CUT, CUT);
  assert.equal(await at(0), undefined);
  pane.tall = WHOLE;
  await settled();
  assert.equal((await at(2000))?.options.length, 4);
});

test('a question read from a screen that was not seen to be drawn again is read until it has come out the same three times', async () => {
  const { at, madeTall } = lowReading(WHOLE, WHOLE);
  assert.deepEqual(await madeTall(polls(0, 60_000)), [0, 2000, 6000]);
  assert.equal((await at(62_000))?.options.length, 4);
});

test('a screen that keeps changing around the same question makes its window tall by the same waits, and another question starts them over', async () => {
  const { pane, at, madeTall } = lowReading(CUT, WHOLE);
  let question = 'catálogo 1';
  const changing = (now: number) => {
    pane.low = `${now}\n${CUT.replace('catálogo 1', question)}`;
    pane.tall = WHOLE.replace('catálogo 1', question);
  };
  const made = await madeTall(polls(0, 62_000), changing);
  assert.deepEqual(made, [0, 2000, 4000, 8000, 16_000, 32_000, 62_000]);
  // The last reading is served while it waits.
  assert.match((await at(70_000))!.text, /catálogo 1/);
  assert.deepEqual(await madeTall(polls(72_000, 90_000), changing), []);
  question = 'catálogo 2';
  assert.deepEqual(await madeTall([92_000, 93_600], changing), [92_000, 93_600]);
  assert.match((await at(95_000))!.text, /catálogo 2/);
  // A pane marked again is read at once, however long the wait was.
  assert.deepEqual(await madeTall([97_000, 99_000], changing), [97_000]);
  assert.deepEqual(await madeTall([101_000], changing, 200), [101_000]);
});

for (const [moves, first, later] of [
  ['counts the seconds of its tool', '2.1.357-permission-first', '2.1.357-permission-first-later'],
  ['blinks the bullet of its tool', '2.1.358-permission-blink-on', '2.1.358-permission-blink-off'],
] as const) {
  test(`a permission of Claude Code whose screen ${moves} makes its window tall once`, async () => {
    const { pane, at } = lowReading(capture(first), `${capture(first)}\n`);
    assert.equal((await at(0))?.options.length, 4);
    pane.low = capture(later);
    await settled();
    assert.equal((await at(2000))?.options.length, 4);
    assert.deepEqual(pane.resizes, ['200', '15']);
  });
}

// Claude Code counts down the time left of some permissions, drawn again each second: it is no part
// of what is asked.

const ASKING_CLAUDE = paneOf('claude', 'attention');
/** The captured permission to run a command, with that time left. */
const counting = (time: string, width?: number) => countingDown(capture('2.1.357-permission-first'), time, width);

test('the time a permission counts down makes it no other one, however its sentence wraps', async () => {
  const fingerprint = await seen(counting('0:46'), ASKING_CLAUDE);
  for (const time of ['0:45', '0:09', '9:59', '10:00', '12:05', '1:02:03', '46s', '1m 5s']) {
    for (let width = 30; width <= 120; width++) assert.equal(await seen(counting(time, width), ASKING_CLAUDE), fingerprint, `${time} at ${width} columns`);
  }
});

test('a permission that counts down is still another one when anything but that time differs', async () => {
  const first = counting('0:46');
  const running = (command: string) => changed(first, 'touch /tmp/my-app/uno.txt\n\x1b[38', `${command}\n\x1b[38`);
  const lookalike = (time: string, rest = 'to avoid holding up an unattended session') =>
    running(`echo 'Claude Code will automatically block this request in ${time}, ${rest}'`);
  const pairs: [string, string, string][] = [
    ['command', running('sleep 5s'), running('sleep 9s')],
    ['folder', first, changed(first, '/tmp/my-app \x1b', '/tmp/other \x1b')],
    ['warning', first, changed(first, 'Crear uno.txt con touch', 'Borrar uno.txt')],
    ['option', first, changed(first, 'switch to auto mode', 'switch to plan mode')],
    ['time written in the box', changed(first, 'Crear uno.txt con touch', 'Caduca en 0:46'), changed(first, 'Crear uno.txt con touch', 'Caduca en 0:45')],
    ['lookalike sentence in the command, over the real one', lookalike('5s'), lookalike('9s')],
    ['other words after a lookalike', lookalike('5s'), lookalike('5s', 'to avoid nothing')],
    ['no time where the time goes', counting('a while'), counting('a day')],
  ];
  for (const [what, one, other] of pairs) assert.notEqual(await seen(one, ASKING_CLAUDE), await seen(other, ASKING_CLAUDE), what);
});

test('the card of a permission that counts down says the time left it read', async () => {
  const asked = await readQuestion(fakeTmux(counting('0:46')).exec, ASKING_CLAUDE);
  assert.match(taskQuestion(asked!, ASKING_CLAUDE).text, /⚠ Claude Code will automatically block this request in 0:46, to avoid holding up an unattended session\n\nDo you want to proceed\?$/);
});

test('an answer is typed after the time of its permission went by, and not into another permission', async () => {
  const fingerprint = await seen(counting('1:00'), ASKING_CLAUDE);
  // The shorter time wraps the sentence elsewhere.
  for (const later of [counting('0:40'), counting('0:40', 61)]) {
    assert.deepEqual(await answer(ASKING_CLAUDE, later, [], { options: ['1'], fingerprint }), { log: ['keys 1'], refused: null });
  }
  const another = countingDown(capture('2.1.357-permission-second'), '0:40');
  assert.deepEqual(await answer(ASKING_CLAUDE, another, [], { options: ['1'], fingerprint }), { log: [], refused: GONE });
});

test('a permission that counts down in a low pane makes its window tall once, and the card says the time left now', async () => {
  const [low, tall] = [counting('0:46'), `${counting('0:46')}\n`];
  const { pane, at } = lowReading(low, tall);
  const left = async (now: number) => /in (\S+), to avoid/.exec((await at(now, 100, ASKING_CLAUDE))!.text)?.[1];
  assert.equal(await left(0), '0:46');
  await settled();
  for (const [now, time] of [[2000, '0:44'], [4000, '0:42'], [6000, '0:06']] as const) {
    pane.low = counting(time);
    pane.written = now;
    assert.equal(await left(now), time);
  }
  assert.deepEqual(pane.resizes, ['200', '15']);
});

test('a permission that counts down, from a screen not seen to be drawn again, has come out the same after three readings', async () => {
  const { pane, madeTall } = lowReading(counting('0:59'), counting('0:59'));
  const ticking = (now: number) => {
    pane.low = pane.tall = counting(`0:${59 - now / 1000}`.replace(/:(\d)$/, ':0$1'));
  };
  assert.deepEqual(await madeTall(polls(0, 20_000), ticking), [0, 2000, 6000]);
});

test('a question in a low pane that counts to going on by itself makes its window tall once', async () => {
  const { pane, madeTall } = lowReading(autoContinuing(CUT, 39), autoContinuing(WHOLE, 39));
  const ticking = (now: number) => {
    [pane.low, pane.tall] = [autoContinuing(CUT, 39 - now / 1000), autoContinuing(WHOLE, 39 - now / 1000)];
    pane.written = now;
  };
  assert.deepEqual(await madeTall(polls(0, 20_000), ticking), [0]);
});

test('two permissions that differ only in a time written in what they ask are not taken for one', async () => {
  const asking = (time: string) => capture('2.1.357-permission-first').replace('Crear uno.txt con touch', `Esperar · ${time}`);
  const { pane, at } = lowReading(asking('10s'), `${asking('10s')}\n`);
  await at(0);
  pane.low = asking('19s');
  await settled();
  await at(2000);
  assert.deepEqual(pane.resizes, ['200', '15', '200', '15']);
});

test('the spinner of Antigravity, with the seconds of what it runs, does not make its window tall again', async () => {
  const running = (spinner: string) => `${spinner}\n${capture('permission', 'agy')}`;
  const { pane, at } = lowReading(running('⣯  Running command... 5s'), running('⣯  Running command... 5s\n'));
  const agy = paneOf('agy', 'attention');
  assert.equal((await at(0, 100, agy))?.options.length, 4);
  pane.low = running('⣻  Running command... 7s');
  await settled();
  assert.equal((await at(2000, 100, agy))?.options.length, 4);
  assert.deepEqual(pane.resizes, ['200', '15']);
});

test('a reading during which a terminal came to the window is not kept', async () => {
  const { pane, exec, at } = lowReading(CUT, WHOLE);
  const run = exec.run.bind(exec);
  let visit = true;
  exec.run = (args: string[]) => {
    // It takes the window to its own size just as it is read, and goes.
    if (visit && args.includes('-J') && pane.rows > 15) {
      visit = false;
      pane.clients = 1;
      pane.rows = 15;
    }
    return run(args);
  };
  assert.equal(await at(0), undefined);
  pane.clients = 0;
  await settled();
  assert.equal((await at(2000))?.options.length, 4);
});

test('a window a notice holds at the first reading of the board is made tall once', async () => {
  const { pane, exec, windows, at } = lowReading(CUT, WHOLE);
  let done: () => void = () => {};
  const read = new Promise<void>((resolve) => (done = resolve));
  let held: () => void = () => {};
  const holding = new Promise<void>((resolve) => (held = resolve));
  const notice = windows.hold('mac', exec, '%1', () => (held(), read));
  await holding;
  const card = at(0);
  setTimeout(done, 50);
  assert.equal((await card)?.options.length, 4);
  await notice;
  await settled();
  assert.equal((await at(2000))?.options.length, 4);
  assert.deepEqual(pane.resizes, ['200', '15']);
});

for (const [after, box] of [
  ['a refused permission', capture('2.1.337-empty')],
  ['an allowed command that is running', capture('2.1.358-working-low-10')],
] as const) {
  test(`after ${after}, a low pane with its input box makes no window tall, and its next question is read at the first poll`, async () => {
    const { pane, at } = lowReading(box, `${box}\n`);
    // A board open for a minute.
    let read: unknown;
    for (let now = 0; now <= 60_000; now += 2000) read = await at(now);
    assert.deepEqual([read, pane.resizes], [null, []]);
    pane.low = CUT;
    pane.tall = WHOLE;
    assert.equal((await at(62_000))?.options.length, 4);
    assert.deepEqual(pane.resizes, ['200', '15']);
    // Nothing is kept from before the box: the same question asked once more is read anew.
    await settled();
    pane.low = box;
    await at(64_000);
    pane.low = CUT;
    await at(66_000);
    assert.deepEqual(pane.resizes, ['200', '15', '200', '15']);
  });
}

// A pane of a few rows shows no input box while its command runs: its screen moves, and a question does not.

/** A permission, the second as the first: 5 rows hold the same options of both. */
const LOW_PERMISSION = capture('2.1.358-permission-low-5');
/** The running command at each moment: it counts its seconds. */
const lowWorking = (now: number) => capture('2.1.358-working-low-5').replace('(2s', `(${now / 1000}s`);
const TALL_WORKING = capture('2.1.358-working-low-10');
const NEXT_PERMISSION = capture('2.1.358-permission').replaceAll('uno.txt', 'dos.txt');

/** A pane of 5 rows whose allowed command has run for a minute, polled by a board all along. */
async function lowCommand() {
  const reading = lowReading(LOW_PERMISSION, capture('2.1.358-permission'));
  const first = (await reading.at(0))!;
  reading.pane.tall = TALL_WORKING;
  const made = await reading.madeTall(polls(2000, 64_000), (now) => (reading.pane.low = lowWorking(now)));
  return { ...reading, first, made };
}

test('a low pane with no room for its input box, whose screen changes at every poll, makes its window tall by the same waits', async () => {
  const { made } = await lowCommand();
  assert.deepEqual(made, [2000, 4000, 6000, 10_000, 18_000, 34_000, 64_000]);
});

test('the next question of a low pane with no room for its input box is read at the second poll that shows it', async () => {
  const { pane, at, first } = await lowCommand();
  await settled();
  pane.low = LOW_PERMISSION;
  pane.tall = NEXT_PERMISSION;
  assert.equal(await at(66_000), null);
  const next = (await at(68_000))!;
  assert.equal(next.options.length, 4);
  assert.notEqual(next.fingerprint, first.fingerprint);
});

test('a low screen that moved after a reading with no question and then stays is read at once, and the waits go on when the agent shows it asks nothing', async () => {
  const { pane, madeTall } = lowReading(lowWorking(0), TALL_WORKING);
  await madeTall(polls(0, 32_000), (now) => (pane.low = lowWorking(now)));
  pane.low = capture('2.1.358-refused-low-3');
  assert.deepEqual(await madeTall(polls(34_000, 80_000)), [36_000, 66_000]);
});

/** A tip Claude Code shows now and then where its count of seconds was: the rows stay as they are. */
const TIP = '  ⎿  Tip: Use /btw to ask a side question\n     without interrupting Claude\n';

test('two minutes of work in a low pane cost one reading more for each time its screen stops', async () => {
  const made = async (stops: number[]) => {
    const { pane, madeTall } = lowReading(lowWorking(0), TALL_WORKING);
    return (await madeTall(polls(0, 120_000), (now) => (pane.low = stops.some((at) => now >= at && now < at + 8000) ? TIP : lowWorking(now))));
  };
  assert.deepEqual(await made([]), [0, 2000, 4000, 8000, 16_000, 32_000, 62_000, 92_000]);
  // One more at each stop, at its second poll: 42 000, 78 000 and 112 000.
  assert.deepEqual(await made([40_000, 76_000, 110_000]), [0, 2000, 4000, 8000, 16_000, 32_000, 42_000, 72_000, 78_000, 108_000, 112_000]);
});

for (const [fails, left, tall] of [
  // Grown, a pane gets rows of its history back, an old input box among them.
  ['is not drawn again, over an input box tmux brought back', TALL_WORKING, TALL_WORKING],
  ['is drawn with neither the question nor the input box', null, `${LOW_PERMISSION}\n`],
] as const) {
  test(`a question a low pane stops at, whose tall window ${fails}, is read again after 2 s`, async () => {
    const { pane, exec, madeTall } = lowReading(lowWorking(0), TALL_WORKING);
    await madeTall(polls(0, 32_000), (now) => (pane.low = lowWorking(now)));
    const run = exec.run.bind(exec);
    // What tmux shows as it resizes, before the program draws.
    exec.run = async (args: string[]) => {
      const out = await run(args);
      return left !== null && args[0] === 'resize-window' && args.includes('capture-pane') ? left : out;
    };
    pane.low = LOW_PERMISSION;
    pane.tall = tall;
    assert.deepEqual(await madeTall(polls(34_000, 38_000)), [36_000, 38_000]);
  });
}

test('a low screen that moves and then stays around a question keeps its waits', async () => {
  const { pane, madeTall } = lowReading(CUT, WHOLE);
  assert.deepEqual(await madeTall(polls(0, 8000), (now) => (pane.low = `${now}\n${CUT}`)), [0, 2000, 4000, 8000]);
  pane.low = `as before\n${CUT}`;
  assert.deepEqual(await madeTall(polls(10_000, 16_000)), [16_000]);
});

test('neither two devices asking one right after the other nor a poll during a hold count as a second poll of a low screen', async () => {
  const { pane, exec, windows, at } = lowReading(lowWorking(0), TALL_WORKING);
  await at(0);
  await settled();
  pane.low = lowWorking(100);
  await at(100);
  assert.equal(pane.resizes.length, 4);
  await settled();
  pane.low = LOW_PERMISSION;
  pane.tall = NEXT_PERMISSION;
  await at(200);
  await at(300);
  assert.equal(pane.resizes.length, 4);
  // A notice's button holds the window as the board asks again.
  await windows.hold('mac', exec, '%1', async () => assert.ok(!(await at(1750))));
  assert.equal(pane.resizes.length, 6);
  await settled();
  assert.equal((await at(1900))?.options.length, 4);
});

test('a question nobody asked for in a while is read again, though the low screen is the one of the permission before', async () => {
  const { pane, at } = lowReading(LOW_PERMISSION, capture('2.1.358-permission'));
  const first = (await at(0))!;
  await settled();
  pane.tall = NEXT_PERMISSION;
  const next = (await at(12_000))!;
  assert.notEqual(next.fingerprint, first.fingerprint);
  assert.deepEqual(pane.resizes, ['200', '15', '200', '15']);
});

test('a board that keeps asking makes the window of a question tall once, a poll during a hold counting too', async () => {
  const { pane, exec, windows, at, madeTall } = lowReading(LOW_PERMISSION, capture('2.1.358-permission'));
  assert.deepEqual(await madeTall(polls(0, 60_000)), [0]);
  await windows.hold('mac', exec, '%1', () => at(68_000));
  await settled();
  assert.equal((await at(76_000))?.options.length, 4);
  // The second pair is the hold's.
  assert.deepEqual(pane.resizes, ['200', '15', '200', '15']);
});

// Two permissions in a row can leave the same rows in a low pane: only tmux tells that the window wrote.

for (const [board, quiet, moments] of [
  ['that keeps asking', polls(2000, 4000), polls(10_000, 14_000)],
  ['closed for a few seconds', polls(2000, 4000), [11_000, 13_000, 15_000]],
  ['back 8 s after the reading', [], [8000, 10_000, 12_000]],
  ['that has not asked again since the reading', [], polls(2000, 6000)],
] as const) {
  test(`a second permission that leaves the same rows is read by a board ${board}, once the window stops writing`, async () => {
    const { pane, at, madeTall } = lowReading(LOW_PERMISSION, capture('2.1.358-permission'));
    const first = (await at(0))!;
    // The window is back, and its program has drawn itself there.
    await settled();
    assert.deepEqual(await madeTall([...quiet]), []);
    pane.written = Number(pane.written) + 1;
    pane.tall = NEXT_PERMISSION;
    assert.deepEqual(await madeTall([...moments]), [moments[1]]);
    assert.notEqual((await at(16_000))!.fingerprint, first.fingerprint);
    assert.deepEqual(await madeTall(polls(18_000, 60_000)), []);
  });
}

test('a program that draws itself late once its window is put back has not asked another question', async () => {
  const { pane, madeTall } = lowReading(LOW_PERMISSION, capture('2.1.358-permission'));
  // tmux tells a program of its new size up to 250 ms late.
  pane.drawsAfter = 250;
  assert.deepEqual(await madeTall(polls(0, 30_000)), [0]);
});

test('a window made tall again right after a reading, as by a button of a notice, is put back before the reading looks at it', async () => {
  const { pane, exec, windows, at, madeTall } = lowReading(LOW_PERMISSION, capture('2.1.358-permission'));
  pane.drawsAfter = 250;
  await at(0);
  await windows.hold('mac', exec, '%1', async () => {});
  assert.equal(pane.resizes.length, 4);
  assert.deepEqual(await madeTall(polls(2000, 30_000)), []);
});

/**
 * A board on a permission in a low pane whose program takes `drawsAfter` ms to draw itself in a new
 * size: the real clock goes with the reader's until it has. `madeTall` gives the moments at which the
 * window was made tall.
 */
function slowDrawing(drawsAfter: number) {
  const reading = lowReading(LOW_PERMISSION, capture('2.1.358-permission'));
  reading.pane.drawsAfter = drawsAfter;
  let last: { now: number; real: number } | undefined;
  const madeTall = async (moments: number[]) => {
    const made: number[] = [];
    for (const now of moments) {
      if (last) {
        const wait = Math.min(now - last.now, drawsAfter + 100) - (performance.now() - last.real);
        await new Promise((r) => setTimeout(r, Math.max(0, wait)));
      }
      const resizes = reading.pane.resizes.length;
      await reading.at(now);
      if (reading.pane.resizes.length === resizes) continue;
      made.push(now);
      last = { now, real: performance.now() };
    }
    return made;
  };
  return { ...reading, madeTall };
}

for (const drawsAfter of [700, 1200]) {
  test(`a program that takes ${drawsAfter} ms to draw itself once its window is put back has it made tall twice at most`, async () => {
    const { madeTall } = slowDrawing(drawsAfter);
    // The second time, for a write that came after the hub had looked.
    assert.deepEqual(await madeTall(polls(0, 120_000)), [0, 4000]);
  });
}

test('a second permission is told apart after a reading that gave the same question, once a poll has said when the window had written', async () => {
  const { pane, at, madeTall } = slowDrawing(700);
  assert.deepEqual(await madeTall(polls(0, 6000)), [0, 4000]);
  const first = (await at(6000))!;
  pane.written = Number(pane.written) + 1;
  pane.tall = NEXT_PERMISSION;
  assert.deepEqual(await madeTall(polls(8000, 12_000)), [10_000]);
  assert.notEqual((await at(12_000))!.fingerprint, first.fingerprint);
});

/** The look at when a window wrote that follows a reading, on its way to tmux and back. */
function lookingAfter(exec: TmuxExec, look: (out: string) => Promise<string>) {
  const run = exec.run.bind(exec);
  exec.run = async (args: string[]) => (args.at(-1) === '#{window_activity}' ? look(await run(args)) : run(args));
}

test('a look after the reading that fails leaves it to the next poll to say when the window had written', async () => {
  const { pane, exec, at, madeTall } = lowReading(LOW_PERMISSION, capture('2.1.358-permission'));
  lookingAfter(exec, () => Promise.reject(new Error('ssh: timed out')));
  await at(0);
  await settled();
  assert.deepEqual(await madeTall(polls(2000, 4000)), []);
  pane.written = Number(pane.written) + 1;
  pane.tall = NEXT_PERMISSION;
  assert.deepEqual(await madeTall(polls(6000, 10_000)), [8000]);
});

test('a second permission is told apart though the look after the reading is answered after the next poll', async () => {
  const { pane, exec, at, madeTall } = lowReading(LOW_PERMISSION, capture('2.1.358-permission'));
  let answer!: () => void;
  const answered = new Promise<void>((resolve) => (answer = resolve));
  lookingAfter(exec, (out) => answered.then(() => out));
  await at(0);
  await settled();
  pane.written = Number(pane.written) + 1;
  pane.tall = NEXT_PERMISSION;
  assert.deepEqual(await madeTall([2000]), []);
  answer();
  assert.deepEqual(await madeTall(polls(4000, 8000)), [4000]);
});

test('a window that writes all the time is not made tall again for the same rows', async () => {
  const { pane, madeTall } = lowReading(LOW_PERMISSION, capture('2.1.358-permission'));
  assert.deepEqual(await madeTall(polls(0, 60_000), () => (pane.written = Number(pane.written) + 1)), [0]);
});

test('a tmux that does not tell when a window wrote leaves its questions read as they were', async () => {
  const { pane, at, madeTall } = lowReading(LOW_PERMISSION, capture('2.1.358-permission'));
  pane.written = '';
  assert.deepEqual(await madeTall(polls(0, 30_000)), [0]);
  assert.ok((await at(30_000))?.options.length);
});

test('a window that writes now and then around the same question is made tall ever less often', async () => {
  const { pane, madeTall } = lowReading(LOW_PERMISSION, capture('2.1.358-permission'));
  const made = await madeTall(polls(0, 180_000), (now) => {
    if (now % 8000 === 4000) pane.written = Number(pane.written) + 1;
  });
  assert.deepEqual(made, [0, 6000, 14_000, 22_000, 30_000, 46_000, 78_000, 110_000, 142_000, 174_000]);
});

test('a question cut in a low pane, its field open or not, shows no input box: its window is made tall', async () => {
  const cut = [
    ...['2.1.354-low-pane-permission', '2.1.354-low-pane-question', '2.1.358-question-tall-15', '2.1.358-question-tall-24', '2.1.358-question-tall-multi-24', '2.1.358-question-free-cut'].map((name) => [name, CLAUDE, capture(name)] as const),
    ...['question-low-10', 'question-low-15', 'question-long-scrolled-24', 'question-free-cut', 'question-free-typed-low-8'].map((name) => [name, COPILOT, capture(name, 'copilot')] as const),
  ];
  await Promise.all(
    cut.map(async ([name, agent, screen]) => {
      const { pane, at } = lowReading(screen, `${screen}\n`);
      await at(0, 100, agent);
      assert.deepEqual(pane.resizes, ['200', '15'], name);
    }),
  );
});

test('a window a terminal shows is not made tall for its question, and is once the terminal goes', async () => {
  const { pane, at } = lowReading(CUT, WHOLE);
  pane.clients = 1;
  assert.equal(await at(0), undefined);
  assert.equal(await at(3000), null);
  assert.deepEqual(pane.resizes, []);
  // The window keeps its size when a terminal goes.
  pane.clients = 0;
  assert.equal((await at(5000))?.options.length, 4);
  assert.deepEqual(pane.resizes, ['200', '15']);
});

test('what moves on its own on the screen of a waiting Copilot CLI does not make its window tall again', async () => {
  const waiting = (time: string, cut: string) => `○ Asking user ¿Cómo ordeno el catálo${cut}… ${time}\n\n` + capture('question-low-15', 'copilot');
  const { pane, at } = lowReading(waiting('9s', 'go'), capture('question-tall-200', 'copilot'));
  assert.equal((await at(0, 100, COPILOT))?.options.length, 4);
  pane.low = waiting('10s', 'g');
  assert.equal((await at(2000, 100, COPILOT))?.options.length, 4);
  assert.deepEqual(pane.resizes, ['200', '15']);
});

test('an answer to a question a terminal cuts is told to be given there, and one to a question that went says so', async () => {
  const refused = async (screen: string, room: 'shown' | 'own') => {
    const tmux = fakeTmux(screen);
    await assert.rejects(answerQuestion(tmux.exec, CLAUDE, { fingerprint: 'x', options: ['1'] }, FAST, room), (err: Error) => err instanceof BoardError && err.message !== '');
    assert.deepEqual(tmux.log, []);
    return answerQuestion(tmux.exec, CLAUDE, { fingerprint: 'x', options: ['1'] }, FAST, room).catch((err: BoardError) => `${err.status} ${err.message}`);
  };
  assert.equal(await refused(CUT, 'shown'), '409 La pregunta no cabe en la pantalla del agente, abierto en una terminal: contéstala allí');
  assert.equal(await refused(CUT, 'own'), GONE);
  // Its input box shows: nothing is asked any more.
  assert.equal(await refused(capture('2.1.337-empty'), 'shown'), GONE);
});

// The questions an agent asks at once. Each capture of fixtures/ named `pages-` is one of its pages.

const BASE = { header: 'Base', text: '¿Qué base de datos?', options: ['PostgreSQL', 'SQLite'], multiple: false };
const EXTRAS = { header: 'Extras', text: '¿Qué extras?', options: ['Correo', 'Exportar', 'Avisos'], multiple: true };
const PLACE = { header: 'Sitio', text: '¿Dónde se aloja?', options: ['Nube', 'Local'], multiple: false };
const LONG = {
  header: 'Base',
  text: '¿Qué base de datos quieres que use el servicio de informes que vamos a montar esta semana?',
  options: ['PostgreSQL con réplica de lectura en otra máquina distinta', 'SQLite'],
  multiple: false,
};
/** `agy` names none of its questions. */
const unnamed = ({ header: _header, ...question }: { header: string; text: string; options: string[]; multiple: boolean }) => question;

const published = (questions: unknown[], more: object = {}) => JSON.stringify({ at: 1767225600, ...more, questions });

const CLAUDE_LIST = published([BASE, EXTRAS, PLACE]);
const CLAUDE_LONG = published([LONG, PLACE]);
const AGY_LIST = published([BASE, EXTRAS, PLACE].map(unnamed));
const AGY_LONG = published([LONG, PLACE].map(unnamed));
const COPILOT_LIST = published(
  [
    BASE,
    EXTRAS,
    { header: 'Nombre', text: '¿Cómo se llama?', options: [], multiple: false },
    { header: 'Copias', text: '¿Cuántas?', options: [], multiple: false, default: ['2'] },
    PLACE,
  ],
  { message: '¿Cómo montamos el informe?' },
);
const COPILOT_FORM = published(
  [
    { ...LONG, default: ['SQLite'] },
    { header: 'Avisar', text: '¿Avisamos?', options: ['Yes', 'No'], multiple: false },
    { header: 'Extras', text: 'Extras', options: ['Correo', 'Exportar'], multiple: true },
  ],
  { message: 'Datos del informe' },
);

/** What a capture shows: the page, the rows that carry the mark of an answer, and the text box of a page with no options. */
type Shown = [name: string, list: string, at: number, marked: string[], field?: string];

function readsEvery(agent: 'claude-code' | 'agy' | 'copilot', id: string, shown: Shown[]) {
  const provider = agentById(id)!;
  for (const [name, raw, at, marked, field] of shown) {
    const list = readList(raw, provider);
    assert.ok(list, name);
    const found = locate(provider, capture(name, agent), list);
    assert.deepEqual(
      found && [found.at, (found.page?.rows ?? []).filter((r) => r.marked).map((r) => r.label.replace(/[✔✓] ?/, '').trim()), found.page?.field?.text],
      [at, marked, field],
      name,
    );
  }
}

test('Claude Code: each of its pages is told apart, with the marks of its answers and the step that confirms them', () => {
  readsEvery('claude-code', 'claude', [
    ['2.1.358-pages-first', CLAUDE_LIST, 0, []],
    ['2.1.358-pages-multi', CLAUDE_LIST, 1, []],
    ['2.1.358-pages-answered', CLAUDE_LIST, 0, ['SQLite']],
    ['2.1.358-pages-given-text', CLAUDE_LIST, 2, ['En mi casa']],
    ['2.1.358-pages-given-text-on-field', CLAUDE_LIST, 2, ['En mi casa']],
    ['2.1.358-pages-multi-given-text', CLAUDE_LIST, 1, ['Correo', 'y en PDF']],
    ['2.1.358-pages-multi-given-text-on-field', CLAUDE_LIST, 1, ['Correo', 'y en PDF']],
    ['2.1.358-pages-review', CLAUDE_LIST, 3, []],
    ['2.1.358-pages-wrapped-48', CLAUDE_LONG, 0, []],
    ['2.1.358-pages-wrapped-48-answered', CLAUDE_LONG, 0, [LONG.options[0]!]],
    ['2.1.358-pages-review-unanswered', CLAUDE_LONG, 2, []],
  ]);
});

test('Antigravity: each of its pages is told apart, its given text where «Write-in...» was', () => {
  readsEvery('agy', 'agy', [
    ['pages-first', AGY_LIST, 0, []],
    ['pages-multi', AGY_LIST, 1, []],
    ['pages-answered', AGY_LIST, 0, ['SQLite']],
    ['pages-given-text', AGY_LIST, 0, ['MariaDB']],
    ['pages-given-text-field', AGY_LIST, 0, ['MariaDB']],
    ['pages-multi-given-text', AGY_LIST, 1, ['Correo', 'y en PDF']],
    ['pages-last', AGY_LIST, 2, []],
    ['pages-wrapped-48', AGY_LONG, 0, []],
    ['pages-wrapped-48-answered', AGY_LONG, 0, [LONG.options[0]!]],
  ]);
});

test('Copilot CLI: each of its pages is told apart by the name in brackets, its text and its options, or by its text box', () => {
  readsEvery('copilot', 'copilot', [
    ['pages-first', COPILOT_LIST, 0, []],
    ['pages-answered', COPILOT_LIST, 0, ['SQLite']],
    ['pages-answered-under-cursor', COPILOT_LIST, 0, []],
    ['pages-other-typing', COPILOT_LIST, 0, ['SQLite']],
    ['pages-given-text', COPILOT_LIST, 0, ['Other: MariaDB']],
    ['pages-given-text-under-cursor', COPILOT_LIST, 0, []],
    ['pages-multi', COPILOT_LIST, 1, []],
    ['pages-multi-ticked', COPILOT_LIST, 1, ['Correo']],
    ['pages-multi-other-typing', COPILOT_LIST, 1, ['Correo']],
    ['pages-multi-given-under-cursor', COPILOT_LIST, 1, ['Correo', 'Other (type your answer below)']],
    ['pages-text', COPILOT_LIST, 2, [], ''],
    ['pages-text-typed', COPILOT_LIST, 2, [], 'Informe anual'],
    ['pages-text-wrapped-48', COPILOT_LIST, 2, [], 'Informe anual de ventas del segundo\nsemestre con anexos'],
    ['pages-number-default', COPILOT_LIST, 3, [], '2'],
    ['pages-number-typed', COPILOT_LIST, 3, [], '3'],
    ['pages-last', COPILOT_LIST, 4, []],
    ['pages-default', COPILOT_FORM, 0, []],
    ['pages-default-marked', COPILOT_FORM, 0, ['SQLite']],
    ['pages-boolean', COPILOT_FORM, 1, []],
  ]);
});

test('Claude Code: the older step that confirms lists only the answered questions, each with its text', () => {
  const claude = agentById('claude')!;
  const list = (size: string) =>
    readList(
      published([
        { header: 'Color', text: '¿Cuál es tu color favorito?', options: ['Rojo', 'Verde', 'Azul'], multiple: false },
        { header: 'Frutas', text: '¿Qué frutas te gustan?', options: ['Manzana', 'Plátano', 'Fresa'], multiple: true },
        { header: 'Tamaño', text: size, options: ['Pequeño', 'Grande'], multiple: false },
      ]),
      claude,
    )!;
  const screen = capture('2.1.337-question-submit-tab');
  assert.equal(locate(claude, screen, list('¿Qué tamaño prefieres?'))?.at, 3);
  assert.deepEqual(claude.pages!.confirm!(screen, list('¿Qué tamaño prefieres?').questions), [true, true, false]);
  // A list that holds none of those it shows.
  assert.equal(claude.pages!.confirm!(screen, [{ text: '¿Qué motor?' }, { text: '¿Dónde?' }]), null);
});

test('the list is given as pages: its keys, what the agent proposes and a fingerprint its time changes', () => {
  const copilot = agentById('copilot')!;
  const pages = shownPages(copilot, capture('pages-first', 'copilot'), COPILOT_LIST);
  assert.ok(pages);
  assert.equal(pages.at, 0);
  assert.equal(pages.message, '¿Cómo montamos el informe?');
  assert.deepEqual(pages.pages[0], {
    header: 'Base',
    text: '¿Qué base de datos?',
    options: [
      { key: '1', label: 'PostgreSQL' },
      { key: '2', label: 'SQLite' },
    ],
    multiple: false,
    freeText: true,
  });
  assert.deepEqual(pages.pages[3], { header: 'Copias', text: '¿Cuántas?', options: [], multiple: false, freeText: true, initial: { text: '2' } });
  const proposed = shownPages(copilot, capture('pages-default', 'copilot'), COPILOT_FORM);
  assert.deepEqual(proposed?.pages[0]?.initial, { options: ['2'] });
  const again = shownPages(copilot, capture('pages-first', 'copilot'), COPILOT_LIST.replace('1767225600', '1767225601'));
  assert.ok(again);
  assert.notEqual(again.fingerprint, pages.fingerprint);
});

/** What each page of `list` starts with, from a screen. */
function starts(agent: string, screen: string, list: string) {
  const given = shownPages(agentById(agent)!, screen, list);
  assert.ok(given, list);
  return given.pages.map((page) => page.initial);
}

test('the page the window shows starts with the options marked there, over those proposed', () => {
  // Gone back in the terminal: the first question marked, the rest answered there and then left behind.
  assert.deepEqual(starts('claude', capture('2.1.358-pages-answered'), CLAUDE_LIST), [{ options: ['2'] }, undefined, undefined]);
  assert.deepEqual(starts('agy', capture('pages-answered', 'agy'), AGY_LIST), [{ options: ['2'] }, undefined, undefined]);
  assert.deepEqual(starts('copilot', capture('pages-answered', 'copilot'), published([{ ...BASE, default: ['PostgreSQL'] }, PLACE])), [{ options: ['2'] }, undefined]);
});

test('the boxes ticked in the window and not sent start ticked, and replace what is proposed, ticked or not', () => {
  const tick = (screen: string) => screen.replace('[ ] Correo', '[✔] Correo');
  const proposed = published([BASE, { ...EXTRAS, default: ['Correo', 'Avisos'] }, PLACE]);
  assert.deepEqual(starts('claude', tick(plain('2.1.358-pages-multi')), CLAUDE_LIST)[1], { options: ['1'] });
  assert.deepEqual(starts('agy', plain('pages-multi', 'agy').replace('[ ] Correo', '[x] Correo'), AGY_LIST)[1], { options: ['1'] });
  assert.deepEqual(starts('copilot', capture('pages-multi-ticked', 'copilot'), COPILOT_LIST)[1], { options: ['1'] });
  assert.equal(starts('claude', capture('2.1.358-pages-multi'), proposed)[1], undefined);
  // A page the window does not show keeps what is proposed.
  assert.deepEqual(starts('claude', capture('2.1.358-pages-first'), proposed)[1], { options: ['1', '3'] });
});

test('a page whose text is marked too starts with nothing: the options alone would drop that text', () => {
  assert.equal(starts('claude', capture('2.1.358-pages-multi-given-text'), CLAUDE_LIST)[1], undefined);
  assert.equal(starts('agy', capture('pages-multi-given-text', 'agy'), AGY_LIST)[1], undefined);
  const proposed = published([{ ...BASE, default: ['SQLite'] }, PLACE]);
  assert.equal(starts('copilot', capture('pages-given-text', 'copilot'), proposed)[0], undefined);
});

test('Copilot CLI: what it proposes is left out once no mark shows and the cursor is off it', () => {
  const proposed = (option: string) => published([{ ...BASE, default: [option] }, PLACE]);
  // The cursor on SQLite, which may hide its mark: PostgreSQL would show its own.
  assert.equal(starts('copilot', capture('pages-answered-under-cursor', 'copilot'), proposed('PostgreSQL'))[0], undefined);
  assert.deepEqual(starts('copilot', capture('pages-answered-under-cursor', 'copilot'), proposed('SQLite'))[0], { options: ['2'] });
  // The cursor on the row of a text of the owner's.
  assert.equal(starts('copilot', capture('pages-given-text-under-cursor', 'copilot'), proposed('SQLite'))[0], undefined);
  // Claude Code shows every mark: a cursor elsewhere says nothing of what it proposes.
  assert.deepEqual(starts('claude', capture('2.1.358-pages-first'), proposed('SQLite'))[0], { options: ['2'] });
});

/** A capture with its row to answer in gone, or under another name: what a version the hub does not know would draw. */
const FIELD_NAME = /Type something else|Write-in\.\.\.|Other \(type your answer\)/;
function changed(screen: string, what: string | RegExp, by: string): string {
  const out = screen.replace(what, by);
  assert.notEqual(out, screen, String(what));
  return out;
}
const without = (screen: string) => changed(screen, new RegExp(`\\n[^\\n]*(?:${FIELD_NAME.source})[^\\n]*`), '');
const renamed = (screen: string) => changed(screen, FIELD_NAME, 'Another answer');

test('a page offers a free answer only while the row to answer in is recognised, and the other pages with options take what it says', () => {
  const offered = (agent: string, screen: string, list: string) => shownPages(agentById(agent)!, screen, list)!.pages.map((p) => p.freeText);
  const none = [false, false, false];
  const all = [true, true, true];
  // Claude Code's row has no name to know it by: only its absence tells.
  assert.deepEqual(offered('claude', without(plain('2.1.358-pages-first')), CLAUDE_LIST), none);
  assert.deepEqual(offered('claude', without(plain('2.1.358-pages-multi')), CLAUDE_LIST), none);
  for (const unknown of [without, renamed]) {
    assert.deepEqual(offered('agy', unknown(plain('pages-first', 'agy')), AGY_LIST), none);
    assert.deepEqual(offered('agy', unknown(plain('pages-multi', 'agy')), AGY_LIST), none);
    // The pages with no options say nothing of that row.
    assert.deepEqual(offered('copilot', unknown(bare('pages-first')), COPILOT_LIST), [false, false, true, true, false]);
  }
  // A text given there, or one half written, is that row.
  for (const name of ['2.1.358-pages-given-text', '2.1.358-pages-given-text-on-field', '2.1.358-pages-multi-given-text', '2.1.358-pages-review']) {
    assert.deepEqual(offered('claude', capture(name), CLAUDE_LIST), all, name);
  }
  for (const name of ['pages-given-text', 'pages-given-text-field', 'pages-multi-given-text']) {
    assert.deepEqual(offered('agy', capture(name, 'agy'), AGY_LIST), all, name);
  }
  for (const name of ['pages-long-given', 'pages-long-given-field']) assert.deepEqual(offered('agy', capture(name, 'agy'), published([BASE, PLACE].map(unnamed))), [true, true], name);
  for (const name of ['pages-given-text', 'pages-given-text-under-cursor', 'pages-other-typing', 'pages-multi-other-typing', 'pages-multi-given-under-cursor']) {
    assert.deepEqual(offered('copilot', capture(name, 'copilot'), COPILOT_LIST), [true, true, true, true, true], name);
  }
  assert.deepEqual(offered('copilot', changed(bare('pages-multi'), 'Other (type your answer)', 'Other: y en PDF').replace('• Other: y en PDF', '✓ Other: y en PDF'), COPILOT_LIST), [true, true, true, true, true]);
});

test('a mark an option carries in its own name is no answer', () => {
  const list = (first: string, long = false) => published([{ ...(long ? LONG : BASE), options: [first, (long ? LONG : BASE).options[1]!] }, PLACE]);
  const unnamedList = (first: string, long = false) => published([{ ...(long ? LONG : BASE), options: [first, (long ? LONG : BASE).options[1]!] }, PLACE].map(unnamed));
  const first = (agent: string, screen: string, published: string) => starts(agent, screen, published)[0];
  const marked = { options: ['1'] };
  // Before the name and after it: not answered, then answered, the agent's mark over the name.
  const claude = (name: string) => changed(plain('2.1.358-pages-first'), '1. PostgreSQL', `1. ${name}`);
  for (const name of ['✔ PostgreSQL', 'PostgreSQL ✔']) {
    assert.equal(first('claude', claude(name), list(name)), undefined, name);
    assert.deepEqual(first('claude', claude(`${name} ✔`), list(name)), marked, name);
  }
  const agy = (name: string) => changed(plain('pages-first', 'agy'), '1. PostgreSQL', `1. ${name}`);
  for (const name of ['✓ PostgreSQL', 'PostgreSQL ✓']) {
    assert.equal(first('agy', agy(name), unnamedList(name)), undefined, name);
    assert.deepEqual(first('agy', agy(`✓ ${name}`), unnamedList(name)), marked, name);
  }
  // A name that wraps. Claude Code's styles are what tell its end from the description under it.
  const long = LONG.options[0]!;
  const wrapped = (name: string) => changed(capture(name), /(1\. \x1b\[[0-9;]*m)PostgreSQL/, '$1✔ PostgreSQL');
  assert.equal(first('claude', wrapped('2.1.358-pages-wrapped-48'), list(`✔ ${long}`, true)), undefined);
  assert.deepEqual(first('claude', wrapped('2.1.358-pages-wrapped-48-answered'), list(`✔ ${long}`, true)), marked);
  assert.equal(first('agy', changed(plain('pages-wrapped-48', 'agy'), '1. PostgreSQL', '1. ✓ PostgreSQL'), unnamedList(`✓ ${long}`, true)), undefined);
  assert.deepEqual(first('agy', changed(plain('pages-wrapped-48-answered', 'agy'), '1. ✓ PostgreSQL', '1. ✓ ✓ PostgreSQL'), unnamedList(`✓ ${long}`, true)), marked);
  // With several answers the boxes say them, whatever the names hold.
  const extras = published([BASE, { ...EXTRAS, options: ['✔ Correo', 'Exportar', 'Avisos'] }, PLACE]);
  assert.equal(starts('claude', changed(plain('2.1.358-pages-multi'), '[ ] Correo', '[ ] ✔ Correo'), extras)[1], undefined);
});

test('a published value that is not what the kit writes is no list', () => {
  const claude = agentById('claude')!;
  const values = [
    '',
    'Frutas',
    '[]',
    'null',
    '{"at":1,"questions":{}}',
    published([BASE]),
    published([BASE, { ...PLACE, text: '' }]),
    published([BASE, { ...PLACE, options: [1, 2] }]),
    published([BASE, { header: 'Sitio', text: 'x', options: [] }]),
    published([BASE, { ...PLACE, header: 3 }]),
    published([BASE, { ...PLACE, default: 'Nube' }]),
    published([BASE, null]),
    published([BASE, PLACE], { message: 3 }),
    published([BASE, PLACE], { at: 'ayer' }),
    CLAUDE_LIST.slice(0, -10),
  ];
  for (const value of values) assert.equal(readList(value, claude), null, value);
  assert.ok(readList(CLAUDE_LIST, claude));
});

test('a list the screen does not agree with gives no pages: a stale one, or two pages that cannot be told apart', () => {
  const claude = agentById('claude')!;
  const screen = capture('2.1.358-pages-first');
  const none = (raw: string, shown = screen) => assert.equal(shownPages(claude, shown, raw), null, raw);
  none(published([{ ...BASE, text: '¿Qué motor?' }, PLACE]));
  none(published([{ ...BASE, options: ['PostgreSQL', 'MariaDB'] }, PLACE]));
  none(published([{ ...BASE, options: ['PostgreSQL'] }, PLACE]));
  none(published([BASE, { ...BASE, header: 'Otra' }]));
  none(CLAUDE_LIST, CLAUDE_PERMISSION);
  // The step that confirms other questions.
  none(published([{ ...BASE, header: 'Motor' }, PLACE]), capture('2.1.358-pages-review'));
  assert.ok(shownPages(claude, screen, CLAUDE_LIST));
});

test('Copilot CLI: a page with another name or another text is not that of the list', () => {
  const copilot = agentById('copilot')!;
  const screen = capture('pages-first', 'copilot');
  assert.equal(shownPages(copilot, screen, published([{ ...BASE, header: 'Motor' }, PLACE])), null);
  assert.equal(shownPages(copilot, screen, published([{ ...BASE, text: '¿Cómo montamos el informe?' }, PLACE])), null);
  assert.ok(shownPages(copilot, screen, published([BASE, PLACE])));
});

/** Answers the questions of `list` asked at once, from `screen`, and gives back what reached the pane, or why it was refused. */
async function answerAll(pane: PaneInfo, list: string, screen: string, steps: Steps, answers: (TaskPageAnswer | TaskPageUnanswered | null)[], typed = new TypedTexts()) {
  const tmux = fakeTmux(screen, steps, list);
  const fingerprint = readList(list, agentById(pane.agent!)!)!.fingerprint;
  const refused = await answerPages(tmux.exec, pane, { fingerprint, answers }, typed, FAST).then(
    () => null,
    (e: unknown) => {
      assert.ok(e instanceof BoardError, String(e));
      return `${e.status} ${e.message}${e.page === undefined ? '' : ` (${e.page}${e.unanswered ? ', unanswered' : ''})`}`;
    },
  );
  return { log: tmux.log, refused };
}

const draftOn = (page: number) => `${DRAFT} (${page})`;
const noAnswer = (page: number) => `409 La pregunta ${page + 1} no tiene respuesta. Contéstala, o pulsa «Enviar» otra vez para enviarla así (${page}, unanswered)`;
/** A capture of Copilot without its styles, which tell nothing there, to move its cursor and marks in it. */
const bare = (name: string) => capture(name, 'copilot').replace(/\x1b\[[0-9;:]*m/g, '');

const TWO = published([BASE, PLACE]);
/** The first page with the cursor on its first option and no mark: not answered, or answered under the cursor. */
const BASE_FIRST = bare('pages-first');
const BASE_SECOND = bare('pages-answered-under-cursor');
const BASE_MARKED = bare('pages-answered');
const PLACE_PAGE = bare('pages-last');
const PLACE_MARKED = PLACE_PAGE.replace('   Local', ' ✓ Local');
const PLACE_HIDDEN = PLACE_PAGE.replace(' ❯ Nube', '   Nube').replace('   Local', ' ❯ Local');

test('a Copilot page gone past without an answer stops them all, its cursor on an option or not', async () => {
  // Its cursor on the first option reads as an answer under the cursor would: only moving it tells.
  const gone = await answerAll(COPILOT, TWO, PLACE_PAGE, [['keys BTab', BASE_FIRST], ['keys Down', BASE_SECOND], ['keys Up', BASE_FIRST]], [null, { options: ['2'] }]);
  assert.deepEqual(gone, { log: ['keys BTab', 'keys Down', 'keys Up'], refused: noAnswer(0) });
});

test('a Copilot answer under the cursor is seen by moving it, and the last page gets its keys after it', async () => {
  const sent = await answerAll(
    COPILOT,
    TWO,
    PLACE_PAGE,
    [['keys BTab', BASE_SECOND], ['keys Up', BASE_MARKED], ['keys Down', BASE_SECOND], ['keys Tab', PLACE_PAGE]],
    [null, { options: ['2'] }],
  );
  assert.deepEqual(sent, { log: ['keys BTab', 'keys Up', 'keys Down', 'keys Tab', 'keys Down Enter'], refused: null });
});

test('the last page of Copilot with no answer on the board is given again what is marked there, under its cursor or not', async () => {
  const steps: [string, string][] = [['keys Enter', PLACE_MARKED]];
  assert.deepEqual(await answerAll(COPILOT, TWO, BASE_FIRST, steps, [{ options: ['1'] }, null]), { log: ['keys Enter', 'keys Down Enter'], refused: null });
  const hidden = await answerAll(COPILOT, TWO, BASE_FIRST, [['keys Enter', PLACE_HIDDEN], ['keys Up', PLACE_MARKED], ['keys Down', PLACE_HIDDEN]], [{ options: ['1'] }, null]);
  assert.deepEqual(hidden, { log: ['keys Enter', 'keys Up', 'keys Down', 'keys Enter'], refused: null });
});

const COPIES = published([BASE, { header: 'Copias', text: '¿Cuántas?', options: [], multiple: false, default: ['2'] }]);
const PROPOSED = bare('pages-number-default');
const NO_COPIES = PROPOSED.replace('❯ 2', '❯');
const THREE_COPIES = bare('pages-number-typed');

test('the number Copilot proposes is emptied for another one, which it may hold already', async () => {
  const sent = await answerAll(
    COPILOT,
    COPIES,
    PROPOSED,
    [['keys BTab', BASE_FIRST], ['keys Enter', PROPOSED], ['keys Home C-k', NO_COPIES], ['paste 3', THREE_COPIES]],
    [{ options: ['1'] }, { text: '3' }],
  );
  assert.deepEqual(sent, { log: ['keys BTab', 'keys Enter', 'keys Home C-k', 'paste 3', 'keys Enter'], refused: null });
  const again = await answerAll(COPILOT, COPIES, BASE_FIRST, [['keys Enter', THREE_COPIES]], [{ options: ['1'] }, { text: '3' }]);
  assert.deepEqual(again, { log: ['keys Enter', 'keys Enter'], refused: null });
});

test('another text written in a box of Copilot stops them, and stays there', async () => {
  const other = await answerAll(COPILOT, COPIES, BASE_FIRST, [['keys Enter', PROPOSED.replace('❯ 2', '❯ 7')]], [{ options: ['1'] }, { text: '3' }]);
  assert.deepEqual(other, { log: ['keys Enter'], refused: draftOn(1) });
});

test('what is written in the window and not sent from the board names its page', async () => {
  // In the row of another answer, whose field opens with it.
  const open = bare('pages-other-typing').replace('✓ SQLite', '  SQLite');
  const other = await answerAll(COPILOT, TWO, BASE_FIRST, [['keys Down Down', open]], [{ text: 'Oracle' }, { options: ['1'] }]);
  assert.deepEqual(other, { log: ['keys Down Down'], refused: draftOn(0) });
  // Given with the options of the second page, where Antigravity does not let it be taken off.
  const given = capture('pages-multi-given-text', 'agy');
  const steps: [string, string][] = [['keys Left', capture('pages-first', 'agy')], ['keys 1', given]];
  const multi = await answerAll(AGY, AGY_LIST, given, steps, [{ options: ['1'] }, { options: ['1'] }, { options: ['1'] }]);
  assert.deepEqual(multi, { log: ['keys Left', 'keys 1'], refused: draftOn(1) });
});

const NAMED = published([{ header: 'Nombre', text: '¿Cómo se llama?', options: [], multiple: false }, PLACE]);
const NAMED_LAST = published([BASE, { header: 'Nombre', text: '¿Cómo se llama?', options: [], multiple: false }]);

test('an empty box of Copilot is no answer, and is never sent', async () => {
  const empty = await answerAll(COPILOT, NAMED, bare('pages-text'), [], [null, { options: ['1'] }]);
  assert.deepEqual(empty, { log: [], refused: noAnswer(0) });
  const kept = await answerAll(COPILOT, NAMED, bare('pages-text-typed'), [['keys Tab', PLACE_PAGE]], [null, { options: ['1'] }]);
  assert.deepEqual(kept, { log: ['keys Tab', 'keys Enter'], refused: null });
});

test('a text is written in the row Copilot has for it', async () => {
  const open = bare('pages-other-typing').replace('✓ SQLite', '  SQLite');
  const sent = await answerAll(
    COPILOT,
    TWO,
    BASE_FIRST,
    [['keys Down Down', open.replace('❯ MariaDB', '❯ Type your answer...')], ['paste MariaDB', open], ['keys Enter', PLACE_PAGE]],
    [{ text: 'MariaDB' }, { options: ['1'] }],
  );
  assert.deepEqual(sent, { log: ['keys Down Down', 'paste MariaDB', 'keys Enter', 'keys Enter'], refused: null });
});

const AGY_TWO = published([BASE, PLACE].map(unnamed));
const AGY_FIRST = capture('pages-first', 'agy');
const AGY_GIVEN = capture('pages-given-text', 'agy');
const AGY_FIELD = capture('pages-given-text-field', 'agy');
const AGY_LAST = capture('pages-last', 'agy');
const AGY_LAST_MARKED = AGY_LAST.replace('2. Local', '2. ✓ Local');

test('the last page of agy with no answer on the board is given again what is marked there', async () => {
  const sent = await answerAll(AGY, AGY_TWO, AGY_LAST_MARKED, [['keys Left', AGY_FIRST], ['keys 2', AGY_LAST_MARKED]], [{ options: ['2'] }, null]);
  assert.deepEqual(sent, { log: ['keys Left', 'keys 2', 'keys 2'], refused: null });
});

test('the open field of agy is closed before anything else, when closing it loses nothing', async () => {
  const sent = await answerAll(
    AGY,
    AGY_TWO,
    AGY_FIELD,
    [['keys Escape', AGY_GIVEN], ['keys 3', AGY_FIELD], ['keys Enter', AGY_LAST]],
    [{ text: 'MariaDB' }, { options: ['1'] }],
  );
  assert.deepEqual(sent, { log: ['keys Escape', 'keys 3', 'keys Enter', 'keys 1'], refused: null });
  // Written there and not given: Escape would discard it.
  const unsent = AGY_FIELD.replace(/(Your answer:[^\n]*\n[^\n]*?)MariaDB/, '$1otra cosa');
  assert.notEqual(unsent, AGY_FIELD);
  assert.deepEqual(await answerAll(AGY, AGY_TWO, unsent, [], [{ text: 'MariaDB' }, { options: ['1'] }]), { log: [], refused: draftOn(0) });
});

/** A text longer than the field of any of them shows. */
const LONG_TEXT = `${Array.from({ length: 30 }, (_, i) => `frase número ${i + 1} del texto largo`).join('; ')}; final`;
/** `agy` with that text given on the first page, its row cut after the start, and with its field open again on the end of it. */
const AGY_LONG_GIVEN = capture('pages-long-given', 'agy');
const AGY_LONG_FIELD = capture('pages-long-given-field', 'agy');
/** The same field right after the paste, and before it. */
const AGY_LONG_PASTED = AGY_LONG_FIELD.replace(/3\. ✓ frase[^\n\x1b]*/, '3. Write-in...');
const AGY_EMPTY_FIELD = AGY_LONG_PASTED.replace(/(Your answer:[^\n]*\n)[\s\S]*?(\n[^\n]*enter)/, '$1$2');
/** Gives the long text on the first page of `agy`, which takes it and does not draw the next question in time. */
async function stopWithLongText(typed: TypedTexts) {
  const stopped = await answerAll(
    AGY,
    AGY_TWO,
    AGY_FIRST,
    [['keys 3', AGY_EMPTY_FIELD], [`paste ${LONG_TEXT}`, AGY_LONG_PASTED]],
    [{ text: LONG_TEXT }, { options: ['1'] }],
    typed,
  );
  assert.deepEqual(stopped, { log: ['keys 3', `paste ${LONG_TEXT}`, 'keys Enter'], refused: FAILED });
}

test('after a stop, a text the field of agy shows only the end of is sent, being the one the hub typed there', async () => {
  const typed = new TypedTexts();
  await stopWithLongText(typed);
  const sent = await answerAll(
    AGY,
    AGY_TWO,
    AGY_LAST,
    [['keys Left', AGY_LONG_GIVEN], ['keys 3', AGY_LONG_FIELD], ['keys Enter', AGY_LAST]],
    [{ text: LONG_TEXT }, { options: ['1'] }],
    typed,
  );
  assert.deepEqual(sent, { log: ['keys Left', 'keys 3', 'keys Enter', 'keys 1'], refused: null });
  // Its field left open, on the row of that text.
  const open = await answerAll(
    AGY,
    AGY_TWO,
    AGY_LONG_FIELD,
    [['keys Escape', AGY_LONG_GIVEN], ['keys 3', AGY_LONG_FIELD], ['keys Enter', AGY_LAST]],
    [{ text: LONG_TEXT }, { options: ['1'] }],
    typed,
  );
  assert.deepEqual(open, { log: ['keys Escape', 'keys 3', 'keys Enter', 'keys 1'], refused: null });
});

test('a field that shows only the end of a text is left as it is when the hub did not type that text there', async () => {
  const typed = new TypedTexts();
  await stopWithLongText(typed);
  // Corrected on the card where the field does not show it, and a hub that restarted.
  for (const [memory, text] of [[typed, `Otra ${LONG_TEXT}`], [new TypedTexts(), LONG_TEXT]] as const) {
    const closed = await answerAll(AGY, AGY_TWO, AGY_LONG_GIVEN, [['keys 3', AGY_LONG_FIELD]], [{ text }, { options: ['1'] }], memory);
    assert.deepEqual(closed, { log: ['keys 3'], refused: draftOn(0) });
    const open = await answerAll(AGY, AGY_TWO, AGY_LONG_FIELD, [], [{ text }, { options: ['1'] }], memory);
    assert.deepEqual(open, { log: [], refused: draftOn(0) });
  }
});

test('a text corrected on the card after a stop empties nothing: the first page is named', async () => {
  const sent = await answerAll(AGY, AGY_TWO, AGY_LAST, [['keys Left', AGY_GIVEN], ['keys 3', AGY_FIELD]], [{ text: 'Oracle' }, { options: ['1'] }]);
  assert.deepEqual(sent, { log: ['keys Left', 'keys 3'], refused: draftOn(0) });
});

/** Twelve lines, which Copilot CLI folds into their number when pasted. */
const PASTE = Array.from({ length: 12 }, (_, i) => `línea ${i + 1}`).join('\n');
const FOLD = '[Paste #1 - 12 lines]';
const copilotText = (text: string) => bare('pages-text-typed').replace('Informe anual', text);

test('a paste Copilot folds is taken for the text the hub typed there, and no other of as many lines', async () => {
  const typed = new TypedTexts();
  const stopped = await answerAll(COPILOT, NAMED, bare('pages-text'), [[`paste ${PASTE}`, copilotText(FOLD)]], [{ text: PASTE }, { options: ['1'] }], typed);
  assert.deepEqual(stopped, { log: [`paste ${PASTE}`, 'keys Enter'], refused: FAILED });
  const answers = [{ text: PASTE }, { options: ['1'] }];
  const again = await answerAll(COPILOT, NAMED, copilotText(FOLD), [['keys Enter', PLACE_PAGE]], answers, typed);
  assert.deepEqual(again, { log: ['keys Enter', 'keys Enter'], refused: null });
  // Pasted in the terminal.
  assert.deepEqual(await answerAll(COPILOT, NAMED, copilotText(FOLD), [], answers), { log: [], refused: draftOn(0) });
});

test('a paste with as many lines as the text Copilot proposes is not taken for it, and stays', async () => {
  const list = published([{ header: 'Nombre', text: '¿Cómo se llama?', options: [], multiple: false, default: [PASTE] }, PLACE]);
  const sent = await answerAll(COPILOT, list, copilotText(FOLD), [], [{ text: 'Informe' }, { options: ['1'] }]);
  assert.deepEqual(sent, { log: [], refused: draftOn(0) });
});

const KEEP = { unanswered: 'keep' } as const;
const CLEAR = { unanswered: 'clear' } as const;
const AGY_SECOND_GIVEN = changed(plain('pages-multi', 'agy'), '[ ] Correo', '[x] Correo');
const AGY_SECOND = capture('pages-multi', 'agy');

test('Antigravity passes over a page sent unanswered, its last one with the key that skips it', async () => {
  const runs = [
    { from: AGY_FIRST, answers: [KEEP, null, null], steps: [['keys Right', AGY_SECOND_GIVEN], ['keys Right', AGY_LAST_MARKED]], keys: ['keys Right', 'keys Right', 'keys 2'] },
    { from: capture('pages-answered', 'agy'), answers: [null, KEEP, null], steps: [['keys Right', AGY_SECOND], ['keys Right', AGY_LAST_MARKED]], keys: ['keys Right', 'keys Right', 'keys 2'] },
    { from: capture('pages-answered', 'agy'), answers: [null, null, KEEP], steps: [['keys Right', AGY_SECOND_GIVEN], ['keys Right', AGY_LAST]], keys: ['keys Right', 'keys Right', 'keys Escape'] },
  ] as const;
  for (const { from, answers, steps, keys } of runs) {
    const sent = await answerAll(AGY, AGY_LIST, from, steps.map(([k, s]) => [k, s]), [...answers]);
    assert.deepEqual(sent, { log: [...keys], refused: null });
  }
});

test('the last page of agy sent unanswered is skipped with its field closed, and one with a text there is left alone', async () => {
  const open = agyField(plain('pages-last', 'agy'), '');
  const steps: [string, string][] = [['keys Right', AGY_SECOND_GIVEN], ['keys Right', open], ['keys Escape', AGY_LAST]];
  const sent = await answerAll(AGY, AGY_LIST, capture('pages-answered', 'agy'), steps, [null, null, KEEP]);
  assert.deepEqual(sent, { log: ['keys Right', 'keys Right', 'keys Escape', 'keys Escape'], refused: null });
  const written: [string, string][] = [steps[0]!, ['keys Right', agyField(plain('pages-last', 'agy'), 'En mi casa')]];
  const kept = await answerAll(AGY, AGY_LIST, capture('pages-answered', 'agy'), written, [null, null, KEEP]);
  assert.deepEqual(kept, { log: ['keys Right', 'keys Right'], refused: draftOn(2) });
});

test('a later page answered in the window keeps its answer, and one in between goes with none', async () => {
  const marked = changed(plain('pages-last', 'agy'), '1. Nube', '1. ✓ Nube');
  const sent = await answerAll(AGY, AGY_LIST, AGY_FIRST, [['keys 1', AGY_SECOND], ['keys Right', marked]], [{ options: ['1'] }, KEEP, KEEP]);
  assert.deepEqual(sent, { log: ['keys 1', 'keys Right', 'keys 1'], refused: null });
});

test('the ticks taken off on the card are unticked in the window before its page is skipped', async () => {
  const list = published([BASE, { ...EXTRAS, text: '¿Qué extras añado?' }].map(unnamed));
  const empty = capture('pages-last-multi-empty', 'agy');
  const ticked = changed(plain('pages-last-multi-empty', 'agy'), '[ ] Correo', '[x] Correo');
  const sent = await answerAll(AGY, list, AGY_FIRST, [['keys 2', ticked], ['keys 1', empty]], [{ options: ['2'] }, CLEAR]);
  assert.deepEqual(sent, { log: ['keys 2', 'keys 1', 'keys Escape'], refused: null });
});

test('a text of the window in a page to clear, where it cannot be unticked, stops them and stays', async () => {
  const given = capture('pages-multi-given-text', 'agy');
  const sent = await answerAll(AGY, published([EXTRAS, PLACE].map(unnamed)), given, [], [CLEAR, { options: ['1'] }]);
  assert.deepEqual(sent, { log: [], refused: draftOn(0) });
});

const COPILOT_THREE = published([BASE, EXTRAS, PLACE]);

test('Copilot CLI passes over a first or a middle page sent unanswered with Tab', async () => {
  const ticked = bare('pages-multi-ticked');
  const first = await answerAll(COPILOT, COPILOT_THREE, BASE_FIRST, [['keys Tab', ticked], ['keys Tab', PLACE_MARKED]], [KEEP, null, null]);
  assert.deepEqual(first, { log: ['keys Tab', 'keys Tab', 'keys Down Enter'], refused: null });
  const middle = await answerAll(COPILOT, COPILOT_THREE, BASE_MARKED, [['keys Tab', bare('pages-multi')], ['keys Tab', PLACE_MARKED]], [null, KEEP, null]);
  assert.deepEqual(middle, { log: ['keys Tab', 'keys Tab', 'keys Down Enter'], refused: null });
});

/** The last page of Copilot with one answer and nothing marked, and with its cursor moved to the second option. */
const LAST_SINGLE = bare('pages-last-single');
const LAST_SINGLE_MOVED = changed(changed(LAST_SINGLE, '❯ Nube', '  Nube'), '  Local', '❯ Local');
/** What gives that page first, and looks under its cursor. */
const TO_LAST_SINGLE: [string, string][] = [['keys Enter', LAST_SINGLE], ['keys Down', LAST_SINGLE_MOVED], ['keys Up', LAST_SINGLE]];

test('a last page of Copilot with one answer, sent unanswered, gets «(sin contestar)»', async () => {
  const steps: [string, string][] = [...TO_LAST_SINGLE, ['keys Down Down', capture('pages-last-other-empty', 'copilot')], ['paste (sin contestar)', capture('pages-last-other-typed', 'copilot')]];
  const sent = await answerAll(COPILOT, TWO, BASE_FIRST, steps, [{ options: ['1'] }, KEEP]);
  assert.deepEqual(sent, { log: ['keys Enter', 'keys Down', 'keys Up', 'keys Down Down', 'paste (sin contestar)', 'keys Enter'], refused: null });
});

test('a last page of Copilot that cannot be written in has to be answered, and one with a text there is left alone', async () => {
  const closed: [string, string][] = [['keys Enter', renamed(LAST_SINGLE)], ['keys Down', renamed(LAST_SINGLE_MOVED)], ['keys Up', renamed(LAST_SINGLE)]];
  const must = await answerAll(COPILOT, TWO, BASE_FIRST, closed, [{ options: ['1'] }, KEEP]);
  assert.deepEqual(must, { log: ['keys Enter', 'keys Down', 'keys Up'], refused: '409 La pregunta 2 hay que contestarla: no se puede enviar sin respuesta (1)' });
  const written = changed(bare('pages-last-other-typed'), '❯ (sin contestar)', '❯ En mi casa');
  const steps: [string, string][] = [...TO_LAST_SINGLE, ['keys Down Down', written], ['keys C-Home Up Up Up', LAST_SINGLE], ['keys Down Down', written]];
  const kept = await answerAll(COPILOT, TWO, BASE_FIRST, steps, [{ options: ['1'] }, KEEP]);
  assert.deepEqual(kept, { log: steps.map(([keys]) => keys), refused: draftOn(1) });
});

/** A menu of Copilot with its cursor on no row: the last `❯` of the screen, under those of the conversation. */
const noCursor = (menu: string) => menu.replace(/^ ❯ (?![\s\S]*^ ❯ )/m, '   ');

/** A menu of Copilot with its cursor moved to the row to answer in, and the field that opens under it holding `text`. */
function onOther(menu: string, text = 'Type your answer...'): string {
  const row = /^ (?: {2}|✓ )((?:[•✓] )?)Other(?: \(type your answer\)|: .*?) *$/m;
  const there = changed(noCursor(menu), row, ' ❯ $1Other (type your answer below)').trimEnd();
  const rule = there.match(/^─+$/gm)!.at(-1)!;
  return `${there}\n${rule}\n❯ ${text}\n${rule}`;
}

const NAME = { header: 'Nombre', text: '¿Cómo se llama?', options: [], multiple: false };
/** A text page of Copilot with «(sin contestar)» pasted in its box. */
const NAME_UNANSWERED = copilotText('(sin contestar)');

test('a lone answer of Copilot gets «(sin contestar)» in a last page of several answers, a text or a number', async () => {
  const empty = bare('pages-last-multi-empty');
  const moved = changed(changed(empty, '❯ • Correo', '  • Correo'), '  • Exportar', '❯ • Exportar');
  const extras = published([BASE, { ...EXTRAS, text: '¿Qué extras añado?' }]);
  const steps: [string, string][] = [
    ['keys Enter', empty],
    ['keys Down', moved],
    ['keys Up', empty],
    ['keys Down Down Down', onOther(empty)],
    ['paste (sin contestar)', onOther(empty, '(sin contestar)')],
  ];
  const several = await answerAll(COPILOT, extras, BASE_FIRST, steps, [{ options: ['1'] }, KEEP]);
  assert.deepEqual(several, { log: [...steps.map(([keys]) => keys), 'keys Enter'], refused: null });

  const days = published([BASE, { header: 'Dias', text: '¿Cuántos días lo guardo?', options: [], multiple: false }]);
  const number = bare('pages-last-number-empty');
  const pages = [
    [NAMED_LAST, bare('pages-text'), NAME_UNANSWERED],
    [days, number, changed(number, /^ ❯ *$/m, ' ❯ (sin contestar)')],
  ] as const;
  for (const [list, page, written] of pages) {
    const sent = await answerAll(COPILOT, list, BASE_FIRST, [['keys Enter', page], ['paste (sin contestar)', written]], [{ options: ['1'] }, KEEP]);
    assert.deepEqual(sent, { log: ['keys Enter', 'paste (sin contestar)', 'keys Enter'], refused: null });
  }
});

test('a lone answer to the last page of Copilot gets «(sin contestar)» in the one before', async () => {
  const list = published([BASE, NAME, { header: 'Copias', text: '¿Cuántas?', options: [], multiple: false, default: ['2'] }]);
  const steps: [string, string][] = [
    ['keys Down', BASE_SECOND],
    ['keys Up', BASE_FIRST],
    ['keys Tab', bare('pages-text')],
    ['paste (sin contestar)', NAME_UNANSWERED],
    ['keys Enter', PROPOSED],
    ['keys Home C-k', NO_COPIES],
    ['paste 3', THREE_COPIES],
  ];
  const sent = await answerAll(COPILOT, list, BASE_FIRST, steps, [KEEP, KEEP, { text: '3' }]);
  assert.deepEqual(sent, { log: [...steps.map(([keys]) => keys), 'keys Enter'], refused: null });

  // Of two questions, the one before is the first.
  const two: [string, string][] = [
    ['keys Down', BASE_SECOND],
    ['keys Up', BASE_FIRST],
    ['keys Down Down', onOther(BASE_FIRST)],
    ['paste (sin contestar)', onOther(BASE_FIRST, '(sin contestar)')],
    ['keys Enter', PLACE_PAGE],
  ];
  const first = await answerAll(COPILOT, TWO, BASE_FIRST, two, [KEEP, { options: ['2'] }]);
  assert.deepEqual(first, { log: [...two.map(([keys]) => keys), 'keys Down Enter'], refused: null });
});

test('with another answer in the window of Copilot, no page gets «(sin contestar)» for a lone one of the card', async () => {
  const list = published([BASE, PLACE, NAME]);
  const later = await answerAll(COPILOT, list, BASE_FIRST, [['keys Enter', PLACE_MARKED], ['keys Tab', bare('pages-text')]], [{ options: ['1'] }, KEEP, KEEP]);
  assert.deepEqual(later, { log: ['keys Enter', 'keys Tab', 'keys Enter'], refused: null });

  const copies = published([BASE, NAME, { header: 'Copias', text: '¿Cuántas?', options: [], multiple: false, default: ['2'] }]);
  const last: [string, string][] = [['keys Home C-k', NO_COPIES], ['paste 3', THREE_COPIES]];
  const given = [KEEP, KEEP, { text: '3' }];
  const earlier = await answerAll(COPILOT, copies, BASE_MARKED, [['keys Tab', bare('pages-text')], ['keys Tab', PROPOSED], ...last], given);
  assert.deepEqual(earlier, { log: ['keys Tab', 'keys Tab', 'keys Home C-k', 'paste 3', 'keys Enter'], refused: null });

  // In the very page that would get it.
  const steps: [string, string][] = [['keys Down', BASE_SECOND], ['keys Up', BASE_FIRST], ['keys Tab', bare('pages-text-typed')], ['keys Tab', PROPOSED], ...last];
  const there = await answerAll(COPILOT, copies, BASE_FIRST, steps, given);
  assert.deepEqual(there, { log: [...steps.map(([keys]) => keys), 'keys Enter'], refused: null });
});

test('with two answers on the card, a page of Copilot sent unanswered gets no look on the way nor anything written', async () => {
  const middle = published([BASE, PLACE, { header: 'Copias', text: '¿Cuántas?', options: [], multiple: false, default: ['2'] }]);
  const steps: [string, string][] = [['keys Enter', PLACE_PAGE], ['keys Tab', PROPOSED], ['keys Home C-k', NO_COPIES], ['paste 3', THREE_COPIES]];
  const passed = await answerAll(COPILOT, middle, BASE_FIRST, steps, [{ options: ['1'] }, KEEP, { text: '3' }]);
  assert.deepEqual(passed, { log: [...steps.map(([keys]) => keys), 'keys Enter'], refused: null });

  const list = published([BASE, PLACE, NAME]);
  const last = await answerAll(COPILOT, list, BASE_FIRST, [['keys Enter', PLACE_PAGE], ['keys Enter', bare('pages-text')]], [{ options: ['1'] }, { options: ['1'] }, KEEP]);
  assert.deepEqual(last, { log: ['keys Enter', 'keys Enter', 'keys Enter'], refused: null });
});

test('a page of Copilot that cannot be written in gets no «(sin contestar)» for a lone answer to the last one', async () => {
  const steps: [string, string][] = [['keys Down', renamed(BASE_SECOND)], ['keys Up', renamed(BASE_FIRST)], ['keys Tab', PLACE_PAGE]];
  const sent = await answerAll(COPILOT, TWO, renamed(BASE_FIRST), steps, [KEEP, { options: ['2'] }]);
  assert.deepEqual(sent, { log: ['keys Down', 'keys Up', 'keys Tab', 'keys Down Enter'], refused: null });
});

/** A menu of Copilot with `text` given in its row to answer in: what was typed there and not given does not show. */
const givenOther = (menu: string, text: string) =>
  menu.includes('• Other (type your answer)') ? changed(menu, '• Other (type your answer)', `✓ Other: ${text}`) : changed(menu, '   Other (type your answer)', ` ✓ Other: ${text}`);

const EXTRAS_LAST = published([BASE, { ...EXTRAS, text: '¿Qué extras añado?' }]);
const SEVERAL = bare('pages-last-multi-empty');
const SEVERAL_UNANSWERED = givenOther(SEVERAL, '(sin contestar)');
const PLACE_UNANSWERED = givenOther(PLACE_PAGE, '(sin contestar)');
/** That page with «Avisos» ticked, the cursor on it. */
const onAvisos = (menu: string) => changed(changed(menu, '❯ • Correo', '  • Correo'), '  • Avisos', '❯ ✓ Avisos');

/** Sends `answers` from the first page, where the first one is given with Enter, to a last page the steps go through. */
async function toLast(list: string, page: string, steps: [string, string, number?][], last: TaskPageAnswer | TaskPageUnanswered | null) {
  const all: [string, string, number?][] = [['keys Enter', page], ...steps];
  return answerAll(COPILOT, list, BASE_FIRST, all, [{ options: ['1'] }, last]);
}
const after = (refused: string | null, ...log: string[]) => ({ log: ['keys Enter', ...log], refused });

test('a text of the card takes the place of «(sin contestar)» in a text or number box of Copilot', async () => {
  const text = await toLast(NAMED_LAST, NAME_UNANSWERED, [['keys Home C-k', bare('pages-text')], ['paste ventas', copilotText('ventas')]], { text: 'ventas' });
  assert.deepEqual(text, after(null, 'keys Home C-k', 'paste ventas', 'keys Enter'));
  const number = await toLast(COPIES, PROPOSED.replace('❯ 2', '❯ (sin contestar)'), [['keys Home C-k', NO_COPIES], ['paste 3', THREE_COPIES]], { text: '3' });
  assert.deepEqual(number, after(null, 'keys Home C-k', 'paste 3', 'keys Enter'));
});

test('a text of the card takes the place of «(sin contestar)» in the row for another answer of Copilot, with one answer or several', async () => {
  const pages = [
    [TWO, PLACE_UNANSWERED, 'keys Down Down'],
    [EXTRAS_LAST, SEVERAL_UNANSWERED, 'keys Down Down Down'],
  ] as const;
  for (const [list, page, reach] of pages) {
    const steps: [string, string, number?][] = [
      [reach, onOther(page, '(sin contestar)')],
      ['keys C-u', onOther(page), 2],
      ['paste Fax', onOther(page, 'Fax')],
    ];
    assert.deepEqual(await toLast(list, page, steps, { text: 'Fax' }), after(null, reach, 'keys C-u', 'paste Fax', 'keys Enter'));
  }
});

test('an option of the card takes the place of «(sin contestar)» in a page of Copilot with one answer', async () => {
  assert.deepEqual(await toLast(TWO, PLACE_UNANSWERED, [], { options: ['2'] }), after(null, 'keys Down Enter'));
});

test('options of the card alone take «(sin contestar)» off a page of Copilot with several answers', async () => {
  const steps: [string, string, number?][] = [
    ['keys Down Down Down', onOther(SEVERAL_UNANSWERED, '(sin contestar)')],
    // Each drawn late: a key sent before it shows would be typed in the box, as Space is.
    ['keys C-u', onOther(SEVERAL_UNANSWERED), 2],
    // The box hides, with the cursor left on the row.
    ['keys Enter', changed(noCursor(SEVERAL_UNANSWERED), '   ✓ Other:', ' ❯ ✓ Other:'), 2],
    ['keys Space', changed(noCursor(SEVERAL), '   • Other', ' ❯ • Other')],
    ['keys Up Space', onAvisos(SEVERAL)],
  ];
  const sent = await toLast(EXTRAS_LAST, SEVERAL_UNANSWERED, steps, { options: ['3'] });
  assert.deepEqual(sent, after(null, ...steps.map(([keys]) => keys), 'keys Enter'));
});

test('options and a text of the card take the place of «(sin contestar)» in a page of Copilot with several answers', async () => {
  const ticked = onAvisos(SEVERAL_UNANSWERED);
  const steps: [string, string][] = [
    ['keys Down Down Space', ticked],
    ['keys Down', onOther(ticked, '(sin contestar)')],
    ['keys C-u', onOther(ticked)],
    ['paste Fax', onOther(ticked, 'Fax')],
  ];
  const sent = await toLast(EXTRAS_LAST, SEVERAL_UNANSWERED, steps, { options: ['3'], text: 'Fax' });
  assert.deepEqual(sent, after(null, ...steps.map(([keys]) => keys), 'keys Enter'));
});

test('a «(sin contestar)» in the window of Copilot stays in a page the card gives no answer or clears, and is sent with a last one', async () => {
  for (const last of [KEEP, CLEAR, null]) {
    const row = await toLast(TWO, PLACE_UNANSWERED, [['keys Down Down', onOther(PLACE_UNANSWERED, '(sin contestar)')]], last);
    assert.deepEqual(row, after(null, 'keys Down Down', 'keys Enter'));
    assert.deepEqual(await toLast(EXTRAS_LAST, SEVERAL_UNANSWERED, [], last), after(null, 'keys Enter'));
    assert.deepEqual(await toLast(NAMED_LAST, NAME_UNANSWERED, [], last), after(null, 'keys Enter'));
  }
});

test('a last page of Copilot with something else half written over its «(sin contestar)» and one answer is not sent', async () => {
  // Enter in its box would give what is written there.
  for (const last of [KEEP, CLEAR, null]) {
    const sent = await toLast(TWO, PLACE_UNANSWERED, [['keys Down Down', onOther(PLACE_UNANSWERED, 'Fax')]], last);
    assert.deepEqual(sent, after(draftOn(1), 'keys Down Down'));
  }
});

test('a page of Copilot cleared on the way keeps the «(sin contestar)» of its window', async () => {
  const list = published([BASE, NAME, PLACE]);
  const passed = await answerAll(COPILOT, list, BASE_FIRST, [['keys Enter', NAME_UNANSWERED], ['keys Tab', PLACE_PAGE]], [{ options: ['1'] }, CLEAR, { options: ['2'] }]);
  assert.deepEqual(passed, after(null, 'keys Tab', 'keys Down Enter'));
});

test('any other text in the window of Copilot is still refused, and stays', async () => {
  const box = await toLast(NAMED_LAST, copilotText('Informe anual'), [], { text: 'ventas' });
  assert.deepEqual(box, after(draftOn(1)));
  assert.deepEqual(await toLast(NAMED_LAST, copilotText('Informe anual'), [], CLEAR), after(draftOn(1)));

  const given = givenOther(SEVERAL, 'Fax');
  assert.deepEqual(await toLast(EXTRAS_LAST, given, [], { options: ['3'] }), after(draftOn(1)));
  assert.deepEqual(await toLast(EXTRAS_LAST, given, [], CLEAR), after(draftOn(1)));
  const another = await toLast(EXTRAS_LAST, given, [['keys Down Down Down', onOther(given, 'Fax')]], { text: 'Otro' });
  assert.deepEqual(another, after(draftOn(1), 'keys Down Down Down'));

  // A text that only ends as it is not it.
  for (const answer of [{ options: ['3'] }, CLEAR]) {
    assert.deepEqual(await toLast(EXTRAS_LAST, givenOther(SEVERAL, 'x (sin contestar)'), [], answer), after(draftOn(1)));
  }

  // Something else half written over it does not show in the row: the field tells.
  for (const answer of [{ options: ['3'] }, { text: 'Otro' }]) {
    const sent = await toLast(EXTRAS_LAST, SEVERAL_UNANSWERED, [['keys Down Down Down', onOther(SEVERAL_UNANSWERED, 'Fax')]], answer);
    assert.deepEqual(sent, after(draftOn(1), 'keys Down Down Down'));
  }
});

test('«(sin contestar)» in the field of a single question of Copilot is a draft like any other', async () => {
  const screen = changed(bare('question-free-open'), 'Type your answer...', '(sin contestar)');
  assert.deepEqual(await answer(COPILOT, screen, [], { text: 'Oracle' }), { log: [], refused: DRAFT });
});

/** What a page of Copilot with several answers is looked under its cursor with, to see whether it is answered. */
const SEVERAL_MOVED = changed(changed(SEVERAL, '❯ • Correo', '  • Correo'), '  • Exportar', '❯ • Exportar');

test('a last page of Copilot with something half written gets no «(sin contestar)», and goes without it when it can', async () => {
  const several: [string, string, number?][] = [
    ['keys Down', SEVERAL_MOVED],
    ['keys Up', SEVERAL],
    ['keys Down Down Down', onOther(SEVERAL, 'Fax')],
    // Drawn late: the page is gone on with only once the cursor is off the field.
    ['keys C-Home Up Up Up Up', SEVERAL, 2],
  ];
  const sent = await toLast(EXTRAS_LAST, SEVERAL, several, KEEP);
  assert.deepEqual(sent, after(null, ...several.map(([keys]) => keys), 'keys Enter'));

  // With one answer no key sends it with none.
  const open = onOther(PLACE_PAGE, 'Fax');
  const single: [string, string][] = [['keys Down', LAST_SINGLE_MOVED], ['keys Up', PLACE_PAGE], ['keys Down Down', open], ['keys C-Home Up Up Up', PLACE_PAGE], ['keys Down Down', open]];
  assert.deepEqual(await toLast(TWO, PLACE_PAGE, single, KEEP), after(draftOn(1), ...single.map(([keys]) => keys)));
});

test('a «(sin contestar)» left half written in a last page of Copilot is sent as it is', async () => {
  const steps: [string, string][] = [['keys Down', SEVERAL_MOVED], ['keys Up', SEVERAL], ['keys Down Down Down', onOther(SEVERAL, '(sin contestar)')]];
  assert.deepEqual(await toLast(EXTRAS_LAST, SEVERAL, steps, KEEP), after(null, ...steps.map(([keys]) => keys), 'keys Enter'));
});

/** A draft of 25 rows, of which Copilot shows the last ones only. */
const LONG_DRAFT = Array.from({ length: 25 }, (_, i) => `renglón ${i + 1}`).join('\n  ');

/**
 * A menu of Copilot with several answers where the owner has left the cursor on the row to answer in, with
 * `draft` half written there, of which the field shows six rows at most. The arrows move the cursor as they
 * do there, a row each, those of the draft included, stopping at both ends: down into the field, to its
 * last row, where it was left. Ctrl+Home takes it to the draft's first row, and from an option it scrolls
 * the question out of sight. The draft shows only with the cursor there. The keys of `then` work only off
 * it, the first one taking the pane on.
 */
function leftInTheBox(menu: string, draft: string, then: [string, string][] = []) {
  const bareMenu = noCursor(menu);
  const rows = bareMenu.match(/^ {3}[•✓] .*$/gm)!;
  const field = rows.length - 1;
  const end = field + draft.split('\n').length - 1;
  const inSight = draft.split('\n').slice(-6).join('\n');
  let at = end;
  let gone = false;
  const shown = () => (at >= field ? onOther(bareMenu, inSight) : changed(bareMenu, rows[at]!, ` ❯${rows[at]!.slice(2)}`));
  const next = (did: string) => {
    if ((gone || at < field) && then[0]?.[0] === did) {
      gone = true;
      return then.shift()![1];
    }
    const pressed = /^keys ((?:C-Home|Up|Down)(?: (?:Up|Down))*)$/.exec(did);
    if (gone || !pressed) return undefined;
    for (const key of pressed[1]!.split(' ')) {
      if (key === 'C-Home' && at < field) return capture('empty', 'copilot');
      at = key === 'C-Home' ? field : key === 'Up' ? Math.max(0, at - 1) : at === field - 1 ? end : Math.min(end, at + 1);
    }
    return shown();
  };
  return { start: shown(), next };
}

test('a lone answer of Copilot with the cursor left on something half written in the page before goes without «(sin contestar)»', async () => {
  const list = published([EXTRAS, { header: 'Copias', text: '¿Cuántas?', options: [], multiple: false, default: ['2'] }]);
  // Whatever rows it takes, blank ones and those out of sight too.
  for (const draft of ['Fax', 'Fax\n  \n  ', '\n  \n  Fax', LONG_DRAFT]) {
    const page = leftInTheBox(bare('pages-multi'), draft, [['keys Tab', PROPOSED], ['keys Home C-k', NO_COPIES], ['paste 3', THREE_COPIES]]);
    const sent = await answerAll(COPILOT, list, page.start, page.next, [KEEP, { text: '3' }]);
    assert.equal(sent.refused, null, JSON.stringify(draft));
    assert.deepEqual(sent.log.slice(-4), ['keys Tab', 'keys Home C-k', 'paste 3', 'keys Enter']);
    assert.ok(!sent.log.includes('paste (sin contestar)'));
  }
});

test('a last page of Copilot with the cursor left on something half written goes without it', async () => {
  for (const [last, draft] of [[KEEP, 'Fax'], [CLEAR, 'Fax'], [KEEP, LONG_DRAFT]] as const) {
    const page = leftInTheBox(SEVERAL, draft);
    let there = false;
    const next = (did: string) => (there ? page.next(did) : did === 'keys Enter' ? ((there = true), page.start) : undefined);
    const sent = await answerAll(COPILOT, EXTRAS_LAST, BASE_FIRST, next, [{ options: ['1'] }, last]);
    assert.equal(sent.refused, null, JSON.stringify(draft));
    // Sent with Enter from an option, where what is half written does not go.
    assert.equal(sent.log.at(-1), 'keys Enter');
    assert.ok(!sent.log.includes('paste (sin contestar)'));
  }
});

test('the page before a lone last answer of Copilot with something half written is passed over, and keeps it', async () => {
  const steps: [string, string][] = [
    ['keys Down', BASE_SECOND],
    ['keys Up', BASE_FIRST],
    ['keys Down Down', onOther(BASE_FIRST, 'Fax')],
    ['keys C-Home Up Up Up', BASE_FIRST],
    ['keys Tab', PLACE_PAGE],
  ];
  const sent = await answerAll(COPILOT, TWO, BASE_FIRST, steps, [KEEP, { options: ['2'] }]);
  assert.deepEqual(sent, { log: [...steps.map(([keys]) => keys), 'keys Down Enter'], refused: null });
});

/**
 * Screens of real windows of 17 and 18 rows. A question's box fills the pane there: at 17 rows it cannot
 * be read once the cursor leaves its first option, and in both the open field leaves no option in sight.
 */
const low = (rows: 17 | 18) => ({
  first: capture(`pages-low-${rows}-first`, 'copilot'),
  second: capture(`pages-low-${rows}-second`, 'copilot'),
  /** The row to answer in open, with «Fax» half written there. */
  field: capture(`pages-low-${rows}-field`, 'copilot'),
  number: capture(`pages-low-${rows}-number-empty`, 'copilot'),
  given: changed(bare(`pages-low-${rows}-number-empty`), /^ ❯ *$/m, ' ❯ 3'),
});
const LOW_EXTRAS = { header: 'Extras', text: '¿Qué extras?', options: ['Correo', 'Avisos'], multiple: true };
const LOW_COPIES = { header: 'Copias', text: '¿Cuántas copias?', options: [], multiple: false };
const LOW = published([LOW_EXTRAS, LOW_COPIES]);
/** From the second page of `low` to the form sent with 3 copies. */
const thirdCopies = (rows: 17 | 18): [string, string][] => [['keys Tab', low(rows).number], ['paste 3', low(rows).given]];
const answered3 = (rows: 17 | 18, first: [string, string, number?][]) =>
  answerAll(COPILOT, LOW, low(rows).first, [...first, ...thirdCopies(rows)], [KEEP, { text: '3' }]);
const logged = (first: [string, string, number?][]) => ({ log: [...first.map(([keys]) => keys), 'keys Tab', 'paste 3', 'keys Enter'], refused: null });

test('a page of Copilot passed over whose box fills the pane is not looked at, so it does not stop a lone answer, and gets no «(sin contestar)»', async () => {
  assert.deepEqual(await answered3(17, []), logged([]));
});

/** The first page of `BASE` with one option only, from which an arrow down goes to the row to answer in. */
const ONE_OPTION = changed(BASE_FIRST, /^ {3}SQLite *\n/m, '');
const ONE_OPTION_LIST = published([{ ...BASE, options: ['PostgreSQL'] }, PLACE]);

test('a page of Copilot passed over with a single option is not looked at either: the field under its row takes rows from its box', async () => {
  const sent = await answerAll(COPILOT, ONE_OPTION_LIST, ONE_OPTION, [['keys Tab', PLACE_PAGE]], [KEEP, { options: ['2'] }]);
  assert.deepEqual(sent, { log: ['keys Tab', 'keys Down Enter'], refused: null });
});

test('the field of a page of Copilot opened to name a lone answer, where no option is left in sight, is left to see the page', async () => {
  const { first, second, field } = low(18);
  const steps: [string, string, number?][] = [['keys Down', second], ['keys Up', first], ['keys Down Down', field], ['keys C-Home Up Up Up', first, 2]];
  assert.deepEqual(await answered3(18, steps), logged(steps));
});

test('a last page of Copilot whose open field leaves no option in sight is sent with a lone answer', async () => {
  const { first, second, field } = low(18);
  const list = published([BASE, LOW_EXTRAS]);
  const steps: [string, string, number?][] = [['keys Down', second], ['keys Up', first], ['keys Down Down', field], ['keys C-Home Up Up Up', first, 2]];
  const sent = await toLast(list, first, steps, KEEP);
  assert.deepEqual(sent, after(null, ...steps.map(([keys]) => keys), 'keys Enter'));
});

test('after a page of Copilot it did not look at, no later page gets «(sin contestar)» for the lone answer', async () => {
  const list = published([LOW_EXTRAS, NAME, PLACE]);
  const steps: [string, string][] = [
    ['keys Tab', bare('pages-text')],
    ['keys Tab', PLACE_PAGE],
  ];
  const sent = await answerAll(COPILOT, list, low(17).first, steps, [KEEP, KEEP, { options: ['1'] }]);
  assert.deepEqual(sent, { log: [...steps.map(([keys]) => keys), 'keys Enter'], refused: null });
});

test('a look a send of Copilot already needed, at a page answered in the window or at the last one, is taken, and stops it where the page cannot be read', async () => {
  const { first, second } = low(17);
  const inWindow = await answerAll(COPILOT, LOW, first, [['keys Down', second]], [null, { text: '3' }]);
  assert.deepEqual(inWindow, { log: ['keys Down'], refused: FAILED });

  const last = await toLast(published([BASE, LOW_EXTRAS]), first, [['keys Down', second]], KEEP);
  assert.deepEqual(last, after(FAILED, 'keys Down'));

  const steps: [string, string][] = [['keys Down', onOther(ONE_OPTION)], ['keys Up', ONE_OPTION]];
  const single = await answerAll(COPILOT, ONE_OPTION_LIST, ONE_OPTION, steps, [null, { options: ['2'] }]);
  assert.deepEqual(single, { log: ['keys Down', 'keys Up'], refused: noAnswer(0) });
});

test('a question of Copilot cancelled in the terminal while a page is looked at gets no more keys', async () => {
  // Its input box, where an arrow up brings an earlier prompt.
  const sent = await answerAll(COPILOT, LOW, low(18).first, [['keys Down', capture('empty', 'copilot')]], [KEEP, { text: '3' }]);
  assert.deepEqual(sent, { log: ['keys Down'], refused: FAILED });
});

test('Copilot CLI is given the database, the extras and another number of copies than it proposes', async () => {
  const list = published([BASE, EXTRAS, { header: 'Copias', text: '¿Cuántas?', options: [], multiple: false, default: ['2'] }]);
  const steps: [string, string][] = [
    ['keys Enter', bare('pages-multi')],
    ['keys Space', bare('pages-multi-ticked')],
    ['keys Enter', PROPOSED],
    ['keys Home C-k', NO_COPIES],
    ['paste 3', THREE_COPIES],
  ];
  const sent = await answerAll(COPILOT, list, BASE_FIRST, steps, [{ options: ['1'] }, { options: ['1'] }, { text: '3' }]);
  assert.deepEqual(sent, { log: [...steps.map(([keys]) => keys), 'keys Enter'], refused: null });
});

test('a proposal of Copilot taken off on the card does not reach it: its ticks are unticked, its text emptied', async () => {
  const list = published([{ ...EXTRAS, text: '¿Qué extras añado?', default: ['Correo'] }, PLACE]);
  const proposed = bare('pages-multi-default');
  const unticked = changed(proposed, '✓ Correo', '• Correo');
  // The answer of the other page is the only one: the one cleared gets «(sin contestar)», last or not.
  const named: [string, string][] = [
    ['keys Space', unticked],
    ['keys Down Down Down', onOther(unticked)],
    ['paste (sin contestar)', onOther(unticked, '(sin contestar)')],
    ['keys Enter', PLACE_PAGE],
  ];
  const several = await answerAll(COPILOT, list, proposed, named, [CLEAR, { options: ['2'] }]);
  assert.deepEqual(several, { log: [...named.map(([keys]) => keys), 'keys Down Enter'], refused: null });
  const steps: [string, string][] = [['keys Enter', PROPOSED], ['keys Home C-k', NO_COPIES], ['paste (sin contestar)', PROPOSED.replace('❯ 2', '❯ (sin contestar)')]];
  const number = await answerAll(COPILOT, COPIES, BASE_FIRST, steps, [{ options: ['1'] }, CLEAR]);
  assert.deepEqual(number, { log: [...steps.map(([keys]) => keys), 'keys Enter'], refused: null });
  const other = await answerAll(COPILOT, COPIES, BASE_FIRST, [['keys Enter', PROPOSED.replace('❯ 2', '❯ 7')]], [{ options: ['1'] }, CLEAR]);
  assert.deepEqual(other, { log: ['keys Enter'], refused: draftOn(1) });
});

test('a next page that never shows stops them, with nothing else typed', async () => {
  const stuck = await answerAll(AGY, AGY_TWO, AGY_FIRST, [], [{ options: ['1'] }, { options: ['1'] }]);
  assert.deepEqual(stuck, { log: ['keys 1'], refused: FAILED });
});

test('questions that are no longer the ones seen take no answer', async () => {
  const tmux = fakeTmux(AGY_FIRST, [], AGY_TWO);
  await assert.rejects(answerPages(tmux.exec, AGY, { fingerprint: 'otra', answers: [null, null] }, new TypedTexts(), FAST), { status: 409, message: 'La pregunta ya no está' });
  assert.deepEqual(tmux.log, []);
});

test('nothing is submitted while the step that confirms them says one is not answered', async () => {
  const page = (name: string) => capture(`2.1.358-pages-${name}`);
  const review = page('review');
  const unanswered = review.replace(/(Extras: +[^\n]*?)Correo/, '$1Not answered');
  assert.notEqual(unanswered, review);
  const sent = await answerAll(
    CLAUDE,
    CLAUDE_LIST,
    review,
    [
      ['keys Left', page('given-text')],
      ['keys Left', page('multi-given-text')],
      ['keys Left', page('answered')],
      ['keys Right', page('multi-given-text')],
      ['keys Right', page('given-text')],
      ['keys Right', unanswered],
    ],
    [null, null, null],
  );
  assert.deepEqual(sent, { log: ['keys Left', 'keys Left', 'keys Left', 'keys Right', 'keys Right', 'keys Right'], refused: noAnswer(1) });
});

/** Claude Code's pages with their answers given in the window, and as they are with none. */
const PAGE_ONE = capture('2.1.358-pages-answered');
const PAGE_TWO = changed(plain('2.1.358-pages-multi'), '[ ] Correo', '[✔] Correo');
const PAGE_THREE = plain('2.1.358-pages-given-text');
const PAGE_THREE_EMPTY = changed(PAGE_THREE, 'En mi casa ✔', 'Type something else');
const unansweredStep = (which: 'first' | 'middle' | 'last') => capture(`2.1.358-pages-unanswered-${which}`);

test('Claude Code passes over a page sent unanswered, first, middle or last, and confirms the others', async () => {
  const keep = { unanswered: 'keep' } as const;
  const runs = [
    { from: capture('2.1.358-pages-first'), answers: [keep, null, null], pages: [PAGE_TWO, PAGE_THREE, unansweredStep('first')] },
    { from: PAGE_ONE, answers: [null, keep, null], pages: [capture('2.1.358-pages-multi'), PAGE_THREE, unansweredStep('middle')] },
    { from: PAGE_ONE, answers: [null, null, keep], pages: [PAGE_TWO, PAGE_THREE_EMPTY, unansweredStep('last')] },
  ];
  for (const { from, answers, pages } of runs) {
    const sent = await answerAll(CLAUDE, CLAUDE_LIST, from, pages.map((page) => ['keys Right', page]), answers);
    assert.deepEqual(sent, { log: ['keys Right', 'keys Right', 'keys Right', 'keys 1'], refused: null });
  }
});

test('Claude Code unticks a page to clear before passing over it', async () => {
  const steps: [string, string][] = [
    ['keys Right', PAGE_TWO],
    ['keys 1', plain('2.1.358-pages-multi')],
    ['keys Right', PAGE_THREE],
    ['keys Right', unansweredStep('middle')],
  ];
  const sent = await answerAll(CLAUDE, CLAUDE_LIST, PAGE_ONE, steps, [null, CLEAR, null]);
  assert.deepEqual(sent, { log: ['keys Right', 'keys 1', 'keys Right', 'keys Right', 'keys 1'], refused: null });
});

test('three answers sent while the window shows the third page each reach their question, and are confirmed', async () => {
  const unticked = plain('2.1.358-pages-multi');
  const onNext = changed(changed(PAGE_TWO, '❯ 1.', '  1.'), /^ +Next *$/m, '❯    Next');
  const steps: [string, string][] = [
    ['keys Left', unticked],
    ['keys Left', capture('2.1.358-pages-first')],
    ['keys 1', unticked],
    ['keys 1', PAGE_TWO],
    ['keys Down Down Down Down', onNext],
    ['keys Enter', PAGE_THREE_EMPTY],
    ['keys 1', capture('2.1.358-pages-review')],
  ];
  const sent = await answerAll(CLAUDE, CLAUDE_LIST, PAGE_THREE_EMPTY, steps, [{ options: ['1'] }, { options: ['1'] }, { options: ['1'] }]);
  assert.deepEqual(sent, { log: [...steps.map(([keys]) => keys), 'keys 1'], refused: null });
});

test('questions all answered in the terminal are confirmed as they are', async () => {
  const review = capture('2.1.358-pages-review');
  const given = capture('2.1.358-pages-given-text');
  const multi = capture('2.1.358-pages-multi-given-text');
  const steps: [string, string][] = [['keys Left', given], ['keys Left', multi], ['keys Left', PAGE_ONE], ['keys Right', multi], ['keys Right', given], ['keys Right', review]];
  const sent = await answerAll(CLAUDE, CLAUDE_LIST, review, steps, [null, null, null]);
  assert.deepEqual(sent, { log: [...steps.map(([keys]) => keys), 'keys 1'], refused: null });
});

test('the step that confirms them says one is not answered only of those sent so', async () => {
  const pages: [string, string][] = [['keys Right', PAGE_TWO], ['keys Right', PAGE_THREE], ['keys Right', unansweredStep('middle')]];
  const sent = await answerAll(CLAUDE, CLAUDE_LIST, capture('2.1.358-pages-first'), pages, [{ unanswered: 'keep' }, null, null]);
  assert.deepEqual(sent, { log: ['keys Right', 'keys Right', 'keys Right'], refused: noAnswer(1) });
});

test('a text left unticked in its row is ticked before it is sent', async () => {
  const list = published([{ header: 'Frutas', text: '¿Qué frutas te gustan?', options: ['Manzana', 'Plátano', 'Fresa'], multiple: true }, BASE]);
  const row = (ticked: boolean, cursor: 1 | 4 | 'submit') => claudeMulti([false, false, false, ticked], cursor, 'kiwi');
  const sent = await answerAll(
    CLAUDE,
    list,
    row(false, 1),
    [['keys 4', row(true, 1)], ['keys Down Down Down', row(true, 4)], ['keys Enter', row(true, 'submit')], ['keys Enter', capture('2.1.358-pages-first')]],
    [{ text: 'kiwi' }, null],
  );
  assert.deepEqual(sent, { log: ['keys 4', 'keys Down Down Down', 'keys Enter', 'keys Enter'], refused: noAnswer(1) });
});

test('the cursor of Claude Code on «Next», where neither its digits nor the arrows of the pages work, is taken off it', async () => {
  const list = published([{ header: 'Frutas', text: '¿Qué frutas te gustan?', options: ['Manzana', 'Plátano', 'Fresa'], multiple: true }, BASE]);
  const row = (cursor: 3 | 'submit') => claudeMulti([false, false, true, false], cursor);
  const sent = await answerAll(CLAUDE, list, row('submit'), [['keys Up Up', row(3)], ['keys Right', capture('2.1.358-pages-first')]], [null, null]);
  assert.deepEqual(sent, { log: ['keys Up Up', 'keys Right'], refused: noAnswer(1) });
});

const noText = (page: number) => `409 Esa pregunta no admite otra respuesta (${page})`;

test('a text for a page whose row to answer in is not recognised stops them all before any key of the page', async () => {
  const two = published([EXTRAS, PLACE]);
  const agyTwo = published([EXTRAS, PLACE].map(unnamed));
  const both = [{ options: ['1'], text: 'y en PDF' }, { options: ['1'] }];
  const nothing = { log: [], refused: noText(0) };
  assert.deepEqual(await answerAll(CLAUDE, two, without(plain('2.1.358-pages-multi')), [], both), nothing);
  assert.deepEqual(await answerAll(AGY, agyTwo, renamed(plain('pages-multi', 'agy')), [], both), nothing);
  assert.deepEqual(await answerAll(COPILOT, two, renamed(bare('pages-multi')), [], both), nothing);
  assert.deepEqual(await answerAll(AGY, AGY_TWO, renamed(plain('pages-first', 'agy')), [], [{ text: 'MariaDB' }, { options: ['1'] }]), nothing);
  // Found out on the way: nothing typed nor confirmed on that page.
  const late = await answerAll(AGY, AGY_TWO, AGY_FIRST, [['keys 2', renamed(plain('pages-last', 'agy'))]], [{ options: ['2'] }, { text: 'En casa' }]);
  assert.deepEqual(late, { log: ['keys 2'], refused: noText(1) });
});

test('with no row to answer in, the last option is still ticked as an option', async () => {
  const list = published([EXTRAS, PLACE]);
  const screen = without(plain('2.1.358-pages-multi'));
  const ticked = changed(screen, '[ ] Avisos', '[✔] Avisos');
  const onNext = changed(changed(ticked, '❯ 1.', '  1.'), /^ +Next *$/m, '❯    Next');
  const sent = await answerAll(
    CLAUDE,
    list,
    screen,
    [['keys 3', ticked], ['keys Down Down Down', onNext], ['keys Enter', capture('2.1.358-pages-given-text')]],
    [{ options: ['3'] }, null],
  );
  assert.deepEqual(sent.log.slice(0, 3), ['keys 3', 'keys Down Down Down', 'keys Enter']);
});

test('a question gone past in agy stops them all, though an option of its has the mark in its name', async () => {
  const list = published([{ ...BASE, options: ['✓ PostgreSQL', 'SQLite'] }, PLACE].map(unnamed));
  const screen = changed(plain('pages-first', 'agy'), '1. PostgreSQL', '1. ✓ PostgreSQL');
  assert.deepEqual(await answerAll(AGY, list, screen, [], [null, { options: ['1'] }]), { log: [], refused: noAnswer(0) });
});
