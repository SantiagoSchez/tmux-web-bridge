import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Downsampler, boxHoldsAttachment, clearKeys, dictationKeyStep, dictationSubmits, takesCleanText } from '../../shared/dictation.js';
import type { PaneState } from '../../shared/types.js';
import { modelLabel, screenWords } from './dictation.js';

test('screenWords keeps names, files and commands, newest line first, once each', () => {
  const screen = ['$ pnpm test', '● Read(web/src/components/TerminalView.tsx)', '  ⎿  keepFocus usa keyboardShown() y pnpm', '╰──────╯'].join('\n');
  assert.deepEqual(screenWords(screen), ['keepFocus', 'usa', 'keyboardShown', 'pnpm', 'Read', 'web/src/components/TerminalView.tsx', 'test']);
});

test('screenWords skips short words and box drawing, and stops at the limit', () => {
  assert.deepEqual(screenWords('│ a de la │ ── ✻ ok'), []);
  assert.deepEqual(screenWords('uno dos tres cuatro', 2), ['uno', 'dos']);
  assert.deepEqual(screenWords('Docker docker DOCKER'), ['Docker']);
});

test('modelLabel names the model whether llama-server got it with -hf or -m', () => {
  assert.equal(modelLabel('unsloth/Qwen3.5-4B-GGUF:Q4_K_M'), 'Qwen3.5-4B Q4_K_M');
  assert.equal(modelLabel('/models/Qwen3.5-4B-Q4_K_M.gguf'), 'Qwen3.5-4B Q4_K_M');
  assert.equal(modelLabel('mi-modelo'), 'mi-modelo');
});

test('in hold mode the shortcut records while held: release sends, a release within 300 ms discards', () => {
  assert.equal(dictationKeyStep('hold', { type: 'down', state: 'idle' }), 'start');
  assert.equal(dictationKeyStep('hold', { type: 'up', heldMs: 300 }), 'stop');
  assert.equal(dictationKeyStep('hold', { type: 'up', heldMs: 2000 }), 'stop');
  assert.equal(dictationKeyStep('hold', { type: 'up', heldMs: 299 }), 'discard-short');
});

test('in tap mode a press starts and the next one sends; releasing does nothing, however long it was held', () => {
  assert.equal(dictationKeyStep('toggle', { type: 'down', state: 'idle' }), 'start');
  assert.equal(dictationKeyStep('toggle', { type: 'up', heldMs: 100 }), 'ignore');
  assert.equal(dictationKeyStep('toggle', { type: 'up', heldMs: 2000 }), 'ignore');
  assert.equal(dictationKeyStep('toggle', { type: 'down', state: 'recording' }), 'stop');
});

test('a press of the shortcut sends a recording already going, and does nothing while the hub transcribes', () => {
  for (const mode of ['hold', 'toggle'] as const) {
    assert.equal(dictationKeyStep(mode, { type: 'down', state: 'recording' }), 'stop', mode);
    assert.equal(dictationKeyStep(mode, { type: 'down', state: 'sending' }), 'ignore', mode);
  }
});

/** A pane as the hub sees it: its kit state, its command (`claude` for Claude Code), and whether it is in copy mode. */
const pane = (state: PaneState | null, command = 'claude', inMode = false) => ({ state, command, inMode });

test('with «Enviar al terminar» on, a dictation is sent with Enter to Claude Code waiting or finished', () => {
  for (const state of ['claude', 'done'] as const) assert.equal(dictationSubmits(true, pane(state), 'revisa los tests'), true, state);
});

test('a dictation is not sent while Claude Code works: a permission may be open before the kit marks it', () => {
  assert.equal(dictationSubmits(true, pane('busy'), 'revisa los tests'), false);
});

test('a dictation is not sent to a permission or a question of Claude Code, a terminal or a pane without the kit', () => {
  for (const state of ['question', 'attention', 'ssh', null] as const) assert.equal(dictationSubmits(true, pane(state), 'revisa los tests'), false, String(state));
  assert.equal(dictationSubmits(true, null, 'revisa los tests'), false);
});

test('a dictation is not sent to a shell the kit still marks as Claude Code waiting', () => {
  assert.equal(dictationSubmits(true, pane('claude', 'zsh'), 'borra la carpeta build'), false);
});

test('a dictation is not sent to a pane in copy mode, which would take the Enter as its own key', () => {
  assert.equal(dictationSubmits(true, pane('claude', 'claude', true), 'revisa los tests'), false);
});

test('a dictation is not sent with the setting off, or when nothing was understood', () => {
  assert.equal(dictationSubmits(false, pane('claude'), 'revisa los tests'), false);
  assert.equal(dictationSubmits(true, pane('claude'), ''), false);
  assert.equal(dictationSubmits(true, pane('claude'), '  '), false);
});

test('the microphone at 48 kHz or 44.1 kHz reaches the hub as 16 kHz samples, a steady signal kept', () => {
  for (const [rate, n] of [[48_000, 4800], [44_100, 4410]] as const) {
    const out = new Downsampler(rate).push(new Float32Array(n).fill(0.5));
    assert.equal(out.length, 1600, String(rate));
    assert.ok(out.every((v) => v === Math.round(0.5 * 0x7fff)), String(rate));
  }
});

test('a block cut anywhere downsamples as the whole of it: what a block leaves over goes into the next', () => {
  const signal = Float32Array.from({ length: 44_100 / 10 }, (_, i) => Math.sin(i / 7));
  const whole = new Downsampler(44_100).push(signal);
  const split = new Downsampler(44_100);
  const parts = [...split.push(signal.subarray(0, 1001)), ...split.push(signal.subarray(1001, 2999)), ...split.push(signal.subarray(2999))];
  assert.deepEqual(parts, [...whole]);
});

test('a sample beyond full scale is clamped to 16 bits instead of wrapping around', () => {
  const out = new Downsampler(16_000).push(Float32Array.from([2, -2, 1, -1]));
  assert.deepEqual([...out], [0x7fff, -0x7fff, 0x7fff, -0x7fff]);
});

test('the cleaned text replaces the typed one on Claude Code working, waiting or finished', () => {
  for (const state of ['busy', 'claude', 'done'] as const) assert.equal(takesCleanText(pane(state)), true, state);
});

test('the cleaned text replaces nothing in a question, a permission, copy mode, a shell, or a pane not known now', () => {
  for (const state of ['question', 'attention', 'ssh', null] as const) assert.equal(takesCleanText(pane(state)), false, String(state));
  assert.equal(takesCleanText(pane('claude', 'claude', true)), false);
  assert.equal(takesCleanText(pane('claude', 'zsh')), false);
  assert.equal(takesCleanText(null), false);
});

/** How many Ctrl+U and Backspace pairs clearKeys sends, after checking it sends nothing else, in that order. */
function pairs(keys: string[]): number {
  keys.forEach((k, i) => assert.equal(k, i % 2 ? 'BSpace' : 'C-u'));
  assert.equal(keys.length % 2, 0);
  return keys.length / 2;
}

test('the box is emptied line by line: one more Ctrl+U and Backspace per line the dictation takes, and 50 for what was there before', () => {
  assert.equal(pairs(clearKeys('', 80)), 50);
  assert.equal(pairs(clearKeys('x'.repeat(760), 80)), 60);
  assert.ok(pairs(clearKeys('x'.repeat(760), 40)) > pairs(clearKeys('x'.repeat(760), 80)));
  assert.equal(pairs(clearKeys('uno\ndos\ntres', 80)), 53);
});

test('emptying the box never sends more than 400 pairs, however long the dictation or narrow the pane', () => {
  assert.equal(pairs(clearKeys('x'.repeat(100_000), 20)), 400);
  assert.equal(pairs(clearKeys('x'.repeat(100), 0)), 60);
});

/** A line of the rules Claude Code draws above and below its input box. */
const RULE = '─'.repeat(40);

test('an attachment counts only inside Claude Code\'s input box, between the last two rules of the screen', () => {
  assert.equal(boxHoldsAttachment([RULE, '❯ antes [Pasted text #1 +30 lines] despues', RULE, '  🧠 Opus 5.5 | 12%'].join('\n')), true);
  assert.equal(boxHoldsAttachment(['● Revisado', RULE, '❯ uno', '  dos [Image #3]', RULE, ''].join('\n')), true);
  assert.equal(boxHoldsAttachment(['❯ mira esto [Image #1]', '● Ya lo veo', RULE, '❯ revisa los tests ', RULE].join('\n')), false);
  assert.equal(boxHoldsAttachment([RULE, '❯ revisa el PR #12 y el Issue #3 ', RULE].join('\n')), false);
});

test('without a box on the screen, an attachment anywhere on it counts', () => {
  assert.equal(boxHoldsAttachment('[Image #1] eh pues revisa los tests '), true);
  assert.equal(boxHoldsAttachment(['[Pasted text #2 +5 lines]', RULE, '❯ hola'].join('\n')), true);
  assert.equal(boxHoldsAttachment('eh pues revisa los tests '), false);
});
