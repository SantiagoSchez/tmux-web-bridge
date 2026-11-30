import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dictationKeyStep, dictationSubmits } from '../../shared/dictation.js';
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
