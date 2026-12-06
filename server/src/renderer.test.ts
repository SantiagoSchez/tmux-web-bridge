import assert from 'node:assert/strict';
import { test } from 'node:test';
import { INITIAL_RENDERER, nextRenderer, type RendererEvent, type RendererState } from '../../shared/renderer.js';

/** The state after a run of events from the start. */
const after = (...events: RendererEvent[]): RendererState => events.reduce(nextRenderer, INITIAL_RENDERER);

test('a first load that works paints with WebGL', () => {
  assert.equal(after('loaded').mode, 'webgl');
});

test('a first load that fails stays on the DOM for good, even when the page comes to the front', () => {
  assert.equal(after('failed').mode, 'dom');
  assert.equal(after('failed', 'front').mode, 'dom');
  assert.equal(after('failed', 'front', 'front').mode, 'dom');
});

test('a lost context waits on the DOM, and tries WebGL again when the page is in front', () => {
  assert.equal(after('loaded', 'lost').mode, 'lost');
  assert.equal(after('loaded', 'lost', 'front').mode, 'try');
  assert.equal(after('loaded', 'lost', 'front', 'loaded').mode, 'webgl');
});

test('coming to the front on WebGL, or before any loss, tries nothing', () => {
  assert.deepEqual(after('loaded', 'front'), after('loaded'));
  assert.equal(after('front').mode, 'try');
});

test('a retry that fails stays on the DOM, and tries nothing more', () => {
  assert.equal(after('loaded', 'lost', 'front', 'failed').mode, 'dom');
  assert.equal(after('loaded', 'lost', 'front', 'failed', 'front').mode, 'dom');
});

test('a loss reported twice counts once', () => {
  assert.deepEqual(after('loaded', 'lost', 'lost'), after('loaded', 'lost'));
});

test('the third loss leaves the terminal on the DOM whatever comes after', () => {
  const twoLosses: RendererEvent[] = ['loaded', 'lost', 'front', 'loaded', 'lost', 'front', 'loaded'];
  assert.equal(after(...twoLosses).mode, 'webgl');
  assert.equal(after(...twoLosses, 'lost').mode, 'dom');
  assert.equal(after(...twoLosses, 'lost', 'front').mode, 'dom');
});
