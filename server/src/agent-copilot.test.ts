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
  // With the cursor on the second option the menu is the same, and the arrows go from there.
  const moved = parseChoices(plainScreen('question-second', 'copilot').join('\n'));
  assert.ok(moved);
  assert.equal(moved.fingerprint, prompt.fingerprint);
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
