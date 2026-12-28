import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agentByProcess, agentById, launchAgent, machineAgent } from '../../shared/agents.js';
import { answerKeys, boxHoldsAttachment, copilot, findInputBox, parseChoices, readBox } from '../../shared/agent-copilot.js';
import { capture, plainScreen } from './fixtures/screen.js';

// The captures come from Copilot CLI 1.0.129 in an isolated tmux of 120 × 40, in a throwaway repository.

test('Copilot CLI is the pane\'s agent when tmux names its process copilot, or node under the title it sets', () => {
  assert.equal(agentByProcess('copilot')?.id, 'copilot');
  assert.equal(agentByProcess('node', 'GitHub Copilot')?.id, 'copilot');
  assert.equal(agentByProcess('node', 'Create hola.txt File - GitHub Copilot')?.id, 'copilot');
  assert.equal(agentByProcess('node', 'vite'), null);
  assert.equal(agentByProcess('node'), null);
  assert.equal(agentByProcess('node', 'Not GitHub Copilot at all'), null);
  assert.equal(agentByProcess('copilotx'), null);
  // Claude Code and Antigravity keep being found by their process alone.
  assert.equal(agentByProcess('claude', 'GitHub Copilot')?.id, 'claude');
  assert.equal(agentByProcess('agy')?.id, 'agy');
  assert.equal(agentById('copilot')?.shortName, 'Copilot');
});

test('a machine whose command is copilot launches Copilot CLI, with its options', () => {
  assert.equal(machineAgent('copilot')?.id, 'copilot');
  assert.equal(machineAgent('/home/dev/.local/bin/copilot --model gpt-5')?.id, 'copilot');
  assert.equal(machineAgent('NODE_OPTIONS=--title=copilot copilot')?.id, 'copilot');
  assert.equal(machineAgent('copilotx'), null);
  assert.deepEqual(launchAgent('copilot --model gpt-5').command, 'copilot --model gpt-5');
  assert.equal(launchAgent('claude', 'copilot').command, 'copilot');
});

test('the launch line names its process copilot, skips the permissions with --yolo, trusts the folder and passes the prompt to -i', () => {
  assert.equal(copilot.launch({ command: 'copilot', skipPermissions: false }), 'NODE_OPTIONS=--title=copilot copilot');
  assert.equal(copilot.launch({ command: 'copilot', skipPermissions: true }), 'NODE_OPTIONS=--title=copilot COPILOT_ALLOW_ALL=true copilot --yolo');
  assert.equal(copilot.launch({ command: 'copilot', skipPermissions: false, prompt: 'cd $HOME; echo `id`' }), "NODE_OPTIONS=--title=copilot copilot -i 'cd $HOME; echo `id`'");
  assert.equal(copilot.launch({ command: 'copilot', skipPermissions: false, cd: '/home/dev/my shop' }), "cd '/home/dev/my shop' && NODE_OPTIONS=--title=copilot copilot");
  // It makes no worktree itself: the hub prepares it and `cd` starts it there.
  assert.equal(copilot.worktrees, false);
  assert.equal(copilot.launch({ command: 'copilot', skipPermissions: false, worktree: '142-login' }), 'NODE_OPTIONS=--title=copilot copilot');
  // A command that already names the process keeps its own; skipping permissions still trusts the folder.
  assert.equal(copilot.launch({ command: 'NODE_OPTIONS=--title=copilot copilot --model x', skipPermissions: false }), 'NODE_OPTIONS=--title=copilot copilot --model x');
  assert.equal(copilot.launch({ command: 'NODE_OPTIONS=--title=copilot copilot --model x', skipPermissions: true }), 'COPILOT_ALLOW_ALL=true NODE_OPTIONS=--title=copilot copilot --model x --yolo');
});

test('a session is resumed by its id, and without one the latest of the folder', () => {
  assert.equal(copilot.resume({ path: '/home/dev/shop', session: 'e81178a4-620e-4788-bebd-9cd4e9d68d59' }), "cd /home/dev/shop && NODE_OPTIONS=--title=copilot copilot --resume=e81178a4-620e-4788-bebd-9cd4e9d68d59");
  assert.equal(copilot.resume({ path: '/home/dev/shop' }), 'cd /home/dev/shop && NODE_OPTIONS=--title=copilot copilot --continue');
});

test('the input box is the ❯ row between the last two rules, empty, typed, while working or in shell mode', () => {
  for (const name of ['empty', 'typed', 'working', 'done']) {
    const rows = plainScreen(name, 'copilot');
    const box = findInputBox(rows);
    assert.ok(box, name);
    assert.match(rows[box.top]!, /^❯/, name);
    assert.equal(box.height, 1, name);
    assert.match(rows[box.top - 1]!, /^─{10,}/, name);
    assert.match(rows[box.top + box.height]!, /^─{10,}/, name);
  }
  assert.equal(readBox(capture('empty', 'copilot')), 'empty');
  assert.equal(readBox(capture('done', 'copilot')), 'empty');
  assert.equal(readBox(capture('working', 'copilot')), 'empty');
  assert.equal(readBox(capture('typed', 'copilot')), 'text');
  assert.equal(readBox(capture('shell-mode', 'copilot')), 'shell');
});

test('a permission, a question and the folder\'s trust have no input box: the hub types nothing over them', () => {
  for (const name of ['permission', 'question', 'question-second', 'trust']) {
    assert.equal(findInputBox(plainScreen(name, 'copilot')), null, name);
    assert.equal(readBox(capture(name, 'copilot')), null, name);
  }
});

test('a permission is a numbered menu, with its question, answered by its number', () => {
  const prompt = parseChoices(plainScreen('permission', 'copilot').join('\n'));
  assert.ok(prompt);
  assert.equal(prompt.question, 'Do you want to create /tmp/cplab-repo/hola.txt?');
  assert.deepEqual(
    prompt.choices.map((c) => [c.key, c.selected]),
    [['1', true], ['2', false], ['3', false]],
  );
  assert.match(prompt.choices[2]!.label, /^No, and tell Copilot what to do differently/);
  assert.equal(prompt.arrows, undefined);
  assert.deepEqual(answerKeys(prompt, '2'), ['2']);
});

test('a question lists its options without numbers or the row to write one\'s own, and the arrows answer it', () => {
  const prompt = parseChoices(plainScreen('question', 'copilot').join('\n'));
  assert.ok(prompt);
  assert.equal(prompt.question, '¿Qué color prefieres?');
  assert.deepEqual(
    prompt.choices.map((c) => [c.key, c.label, c.selected]),
    [['1', 'rojo', true], ['2', 'verde', false], ['3', 'azul', false]],
  );
  assert.equal(prompt.arrows, true);
  assert.deepEqual(answerKeys(prompt, '1'), ['Enter']);
  assert.deepEqual(answerKeys(prompt, '3'), ['Down', 'Down', 'Enter']);
  // Its identity: the box under its rule, down to the last option it offers, without the cursor.
  assert.deepEqual(prompt.identity.split('\n'), [' Copilot needs information.', ' ¿Qué color prefieres?', '', ' Color:', '   rojo', '   verde', '   azul']);
  // With the cursor on the second option the menu is the same, and the arrows go from there.
  const moved = parseChoices(plainScreen('question-second', 'copilot').join('\n'));
  assert.ok(moved);
  assert.equal(moved.identity, prompt.identity);
  assert.deepEqual(answerKeys(moved, '1'), ['Up', 'Enter']);
  assert.deepEqual(answerKeys(moved, '3'), ['Down', 'Enter']);
});

test('only the last row, «Other (type your answer)», is left out: an option that starts with «Other» keeps its place for the arrows', () => {
  const prompt = parseChoices(plainScreen('question-other', 'copilot').join('\n'));
  assert.ok(prompt);
  assert.equal(prompt.question, '¿Qué uso?');
  assert.deepEqual(
    prompt.choices.map((c) => [c.key, c.label, c.selected]),
    [['1', 'Mantener la cookie', true], ['2', 'Other framework', false], ['3', 'Usar un token', false]],
  );
  assert.deepEqual(answerKeys(prompt, '3'), ['Down', 'Down', 'Enter']);
});

test('a numbered list above a question, still on screen, is not taken for the menu', () => {
  // The captured question, with a message of the owner that lists two steps above it, and two options.
  const screen = plainScreen('question', 'copilot')
    .join('\n')
    .replace(/❯ Usa tu herramienta.*$/m, '❯ 1. lee el código')
    .replace(/^ {3}solo responde OK\..*$/m, '   2. pregúntame el color')
    .replace(/^ {3}azul.*\n/m, '');
  const prompt = parseChoices(screen);
  assert.ok(prompt);
  assert.equal(prompt.question, '¿Qué color prefieres?');
  assert.deepEqual(
    prompt.choices.map((c) => [c.key, c.label, c.selected]),
    [['1', 'rojo', true], ['2', 'verde', false]],
  );
  assert.equal(prompt.arrows, true);
  assert.deepEqual(answerKeys(prompt, '2'), ['Down', 'Enter']);
});

test('options with a number in their text are still a question, answered with the arrows', () => {
  const screen = plainScreen('question', 'copilot')
    .join('\n')
    .replace(/^ ❯ rojo/m, ' ❯ 1. rojo')
    .replace(/^ {3}verde/m, '   2. verde')
    .replace(/^ {3}azul/m, '   3. azul');
  const prompt = parseChoices(screen);
  assert.ok(prompt);
  assert.equal(prompt.question, '¿Qué color prefieres?');
  assert.deepEqual(
    prompt.choices.map((c) => [c.key, c.label, c.selected]),
    [['1', '1. rojo', true], ['2', '2. verde', false], ['3', '3. azul', false]],
  );
  assert.equal(prompt.arrows, true);
  assert.deepEqual(answerKeys(prompt, '3'), ['Down', 'Down', 'Enter']);
});

test('a question with one option of its own besides the row to write one is a question with that one choice', () => {
  // The captured question, with «verde» and «azul» gone, under a message of the owner that lists two steps.
  const screen = plainScreen('question', 'copilot')
    .join('\n')
    .replace(/❯ Usa tu herramienta.*$/m, '❯ 1. lee el código')
    .replace(/^ {3}solo responde OK\..*$/m, '   2. pregúntame el color')
    .replace(/^ {3}(verde|azul).*\n/gm, '');
  const prompt = parseChoices(screen);
  assert.ok(prompt);
  assert.equal(prompt.question, '¿Qué color prefieres?');
  assert.deepEqual(
    prompt.choices.map((c) => [c.key, c.label, c.selected]),
    [['1', 'rojo', true]],
  );
  assert.equal(prompt.arrows, true);
  assert.deepEqual(answerKeys(prompt, '1'), ['Enter']);
  // With the cursor on the row to write an answer, the option is one row up.
  const writing = parseChoices(screen.replace(/^ ❯ rojo/m, '   rojo').replace(/^ {3}Other/m, ' ❯ Other'));
  assert.ok(writing);
  assert.equal(writing.identity, prompt.identity);
  assert.deepEqual(answerKeys(writing, '1'), ['Up', 'Enter']);
});

test('a question that cannot be read is no menu: the numbers on screen are never read over its footer', () => {
  // No row under the cursor, under a message of the owner that lists two steps.
  const screen = plainScreen('question', 'copilot')
    .join('\n')
    .replace(/❯ Usa tu herramienta.*$/m, '❯ 1. lee el código')
    .replace(/^ {3}solo responde OK\..*$/m, '   2. pregúntame el color')
    .replace(/^ ❯ rojo/m, '   rojo');
  assert.equal(parseChoices(screen), null);
});

test('a question and its options wrapped over several rows of a narrow pane are each read as one text', () => {
  const prompt = parseChoices(plainScreen('question-narrow', 'copilot').join('\n'));
  assert.ok(prompt);
  assert.equal(prompt.question, '¿Cómo guardo la sesión del usuario entre visitas a la tienda?');
  assert.deepEqual(
    prompt.choices.map((c) => [c.key, c.label, c.selected]),
    [
      ['1', 'Mantener la cookie de sesión actual y alargar su caducidad a treinta días', true],
      ['2', 'Usar un token firmado', false],
      ['3', 'Other framework con su propia gestión de sesiones y su propio almacén', false],
    ],
  );
  assert.deepEqual(answerKeys(prompt, '3'), ['Down', 'Down', 'Enter']);
});

test('no menu on a screen that only waits, works or has text typed', () => {
  for (const name of ['empty', 'typed', 'working', 'done', 'done-after-question']) assert.equal(parseChoices(plainScreen(name, 'copilot').join('\n')), null, name);
});

test('an image or a long paste in the input box is an attachment the box holds, read with or without colours', () => {
  for (const name of ['image', 'pasted']) {
    assert.equal(copilot.boxHoldsAttachment(capture(name, 'copilot')), true, name);
    assert.equal(boxHoldsAttachment(plainScreen(name, 'copilot').join('\n')), true, `${name} plain`);
  }
});

test('an image or a paste sent earlier, shown in the conversation, is no attachment of the box', () => {
  const earlier = ' ❯ mira [image: red.png]\n\n ❯ [Paste #1 - 40 lines]\n\n';
  for (const name of ['empty', 'typed', 'working', 'done']) {
    assert.equal(boxHoldsAttachment(capture(name, 'copilot')), false, name);
    assert.equal(boxHoldsAttachment(earlier + capture(name, 'copilot')), false, `${name} with the marks above`);
  }
});

test('without a box on the screen, an attachment anywhere on it counts: the box is never emptied over it', () => {
  assert.equal(boxHoldsAttachment(' ❯ mira [image: red.png]\n$ '), true);
  assert.equal(boxHoldsAttachment('[Paste #2 - 12 lines]\n$ '), true);
  assert.equal(boxHoldsAttachment('$ ls\n$ '), false);
});

const menu = (name: string) => copilot.parseChoices(plainScreen(name, 'copilot').join('\n'));
const field = (name: string) => copilot.freeAnswer!.read(capture(name, 'copilot'));
const options = (name: string) => menu(name)?.choices.map((c) => [c.key, c.label, c.checked]);

test("a question's row to write an answer is reported apart, under either of its labels", () => {
  assert.deepEqual(menu('question')!.freeRow, { key: '4', selected: false, away: 3 });
  const open = menu('question-free-open')!;
  assert.deepEqual(open.choices.map((c) => c.label), ['PostgreSQL', 'SQLite']);
  // With the cursor on it, the rows its field takes, which the arrows go through.
  assert.deepEqual(open.freeRow, { key: '3', selected: true, away: 0, height: 1 });
  assert.equal(menu('permission')!.freeRow, undefined);
});

test('a question is still read with a long text in the field under its footer', () => {
  const prompt = menu('question-free-long');
  assert.ok(prompt);
  assert.equal(prompt.question, '¿Qué base de datos?');
  assert.equal(prompt.identity, menu('question-free-open')!.identity);
});

test('a question with several answers: each option with its mark, and its field', () => {
  const prompt = menu('question-multi-checked')!;
  assert.ok(prompt);
  assert.equal(prompt.multiple, true);
  assert.equal(prompt.question, 'Cuéntame');
  assert.deepEqual(options('question-multi-checked'), [
    ['1', 'Manzana', true],
    ['2', 'Plátano', false],
    ['3', 'Fresa', true],
  ]);
  assert.deepEqual(prompt.freeRow, { key: '4', selected: false, away: 1, checked: false });
  assert.equal(menu('question-multi-free-closed')!.freeRow?.selected, true);
});

test('the field reads as closed while its box is hidden, as empty on its placeholder, and then what it holds', () => {
  assert.equal(field('question'), null);
  assert.equal(field('question-multi-checked'), null);
  assert.equal(field('question-multi-free-closed'), null);
  assert.equal(field('empty'), null);
  assert.deepEqual(field('question-free-open'), { text: '' });
  assert.deepEqual(field('question-free-typed'), { text: 'MariaDB 3\nsegunda línea; con "comillas" $HOME `x`\n\ncuarta;' });
  assert.deepEqual(field('question-multi-free-typed'), { text: 'y kiwi,\n"con dos líneas"' });
});

test('a long paste reads as the number of lines Copilot says it has', () => {
  assert.deepEqual(field('question-free-collapsed'), { text: '[Paste #1 - 200 lines]', pastedLines: 200 });
});

test('the field is read in a pane too short for its question', () => {
  assert.equal(menu('question-free-cut'), null);
  assert.match(field('question-free-cut')!.text, /final$/);
});

test("a question's field is no input box: nothing may be pasted there as a message", () => {
  // In the last one the footer is out of sight: the rule that closes the question is what tells.
  for (const name of ['question-free-open', 'question-free-typed', 'question-free-long', 'question-free-cut', 'question-multi-free-typed', 'question-free-typed-low-8']) {
    assert.equal(readBox(capture(name, 'copilot')), null, name);
    assert.equal(findInputBox(plainScreen(name, 'copilot')), null, name);
  }
});

test('a text that starts with «!» is refused: Copilot CLI runs it as a command, blanks before it included', () => {
  const why = 'Copilot CLI ejecutaría este texto como una orden: no lo empieces por «!»';
  for (const text of ['!rm notas.txt es lo que sobra', '  !ls', '\n\n!ls', '!']) assert.equal(copilot.commandRefusal?.(text), why, JSON.stringify(text));
  for (const text of ['hola', '¡ojo!', 'no hagas !rm', '/help']) assert.equal(copilot.commandRefusal?.(text), null, text);
  // The others take such a text as a text, one way or another.
  assert.deepEqual([agentById('claude')?.commandRefusal, agentById('agy')?.commandRefusal], [undefined, undefined]);
});

const readings = (name: string) => [plainScreen(name, 'copilot').join('\n'), capture(name, 'copilot')];

test('an option of a permission that goes on in the rows below is read whole, a path cut at a slash without a space', () => {
  const where = 'in this directory (/srv/shared-1000/w/.../copilot)';
  const many = `Yes, and don't ask again for \`npm run\`, \`pnpm --filter\`, \`yarn workspace\`, \`cargo test\`, and \`docker\` ${where}`;
  for (const [name, second] of [
    ['permission-wrapped-80', `Yes, and don't ask again for \`touch\` ${where}`],
    ['permission-wrapped-50', many],
    ['permission-wrapped-40', many],
  ] as const) {
    for (const screen of readings(name)) {
      const prompt = parseChoices(screen)!;
      assert.deepEqual(prompt.choices.map((c) => c.label), ['Yes', second, 'No, and tell Copilot what to do differently (Esc to stop)'], name);
      assert.deepEqual(prompt.note, { key: '3', selected: false, written: false }, name);
    }
  }
});

test('a permission\'s option broken after the two hyphens of a flag is joined without a space, and after a dash of its own with one', () => {
  // Made up from a real menu: Copilot breaks its rows after a hyphen, as in the command of the captures.
  const box = (first: string, second: string) => [
    `╭${'─'.repeat(38)}╮`,
    `│ ${'Do you want to run this command?'.padEnd(36)} │`,
    `│ ${'❯ 1. Yes'.padEnd(36)} │`,
    `│   ${`2. ${first}`.padEnd(34)} │`,
    `│   ${second.padEnd(34)} │`,
    `╰${'─'.repeat(38)}╯`,
  ].join('\n');
  assert.equal(parseChoices(box('Yes, and approve cargo test --', 'workspace'))!.choices[1]!.label, 'Yes, and approve cargo test --workspace');
  assert.equal(parseChoices(box('Yes, and approve git log -', 'and the rest'))!.choices[1]!.label, 'Yes, and approve git log - and the rest');
});

test('an option of a question wrapped on several rows is read whole, a word cut mid-row without a space', () => {
  for (const name of ['question-wrapped-80', 'question-wrapped-50', 'question-wrapped-40']) {
    for (const screen of readings(name)) {
      assert.deepEqual(parseChoices(screen)!.choices.map((c) => c.label), [
        'Keep the current layout and only move the header of the shop page to the top so that nothing changes for customers',
        'Rewrite /home/dev/shop/packages/storefront/src/components/checkout/PaymentMethodSelector.tsx from scratch',
      ], name);
    }
  }
});

// Copilot CLI 1.0.129 in panes of 48 columns, where its dialog takes all but three rows when it does not fit.
const sized = (name: string) => parseChoices(capture(name, 'copilot'));
const ORDERS = ['Por precio, de menor a mayor, con las ofertas delante', 'Por novedad, con lo último que ha llegado arriba del todo', 'Por nombre, de la A a la Z, sin contar mayúsculas ni tildes', 'Como está ahora, en el orden en que se dio de alta cada cosa'];
/** A capture without the row to write one's own answer, as a form of another MCP server draws it. */
const withoutOther = (name: string) => capture(name, 'copilot').split('\n').filter((row) => !row.includes('Other (type your answer)')).join('\n');

test('a question cut in a low pane, which shows no «Other» row, is not taken as whole', () => {
  for (const name of ['question-low-10', 'question-low-15']) assert.equal(sized(name), null, name);
});

test('a cut list scrolled to its end shows «Other» and not its first options: it is not taken as whole', () => {
  assert.equal(sized('question-long-scrolled-24'), null);
});

test('a question in sight is read whole, and the same one in a low pane as in a tall one', () => {
  for (const name of ['question-low-24', 'question-tall-200']) assert.deepEqual(sized(name)?.choices.map((c) => c.label), ORDERS, name);
  assert.equal(sized('question-low-24')!.identity, sized('question-tall-200')!.identity);
});

test('a question that fills its pane, the cursor on its first option, is read whole', () => {
  const rows = capture('question-low-24', 'copilot').split('\n');
  // The pane as short as the dialog allows: one row over its rule.
  const top = rows.findIndex((row) => row.includes('Copilot needs information')) - 1;
  assert.deepEqual(parseChoices(rows.slice(top - 1).join('\n'))?.choices.map((c) => c.label), ORDERS);
});

test('a question with no «Other» row whose dialog leaves room over it is still offered', () => {
  for (const name of ['question-low-24', 'question-tall-200']) {
    const prompt = parseChoices(withoutOther(name));
    assert.deepEqual(prompt?.choices.map((c) => c.label), ORDERS, name);
    assert.equal(prompt!.freeRow, undefined, name);
  }
});

test('the line that counts how long Copilot CLI has waited does not count in what its screen shows', () => {
  const at = (line: string) => copilot.steady!(`${line}\n────\n Copilot needs information.`);
  assert.equal(at('○ Asking user ¿Cómo ordeno el catálogo… 9s'), at('◉ Asking user ¿Cómo ordeno el catálo… 1m 2s'));
  assert.equal(at('○ Asking user ¿Cómo ordeno el catálogo… 9s'), ' Copilot needs information.'.replace(/^/, '────\n'));
});

test('in a form, a row with the mark of an answer is an option of its own, not what goes on of the one above', () => {
  const labels = (name: string) => parseChoices(capture(name, 'copilot'))?.choices.map((c) => c.label);
  assert.deepEqual(labels('pages-answered'), ['PostgreSQL', 'SQLite']);
});

test('a page of a form with no options is no menu, whatever list is written in its box', () => {
  const screen = capture('pages-text-typed', 'copilot').replace('❯ Informe anual', '❯ 1. Ventas\n   2. Compras');
  assert.equal(parseChoices(screen), null);
});
