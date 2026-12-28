import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answeredInWindow, firstPage, keepSentPages, missingPages, nextMissingPage, pageAnswer, pageDraft, requestAnswers, type PageDraft, type PagesDraft } from '../../shared/page-answers.js';
import type { TaskQuestion, TaskQuestionPage, TaskQuestionPages } from '../../shared/types.js';

const options = (...labels: string[]) => labels.map((label, i) => ({ key: String(i + 1), label }));
const page = (part: Partial<TaskQuestionPage>): TaskQuestionPage => ({ text: '¿?', options: options('PostgreSQL', 'SQLite'), multiple: false, freeText: true, ...part });
const BASE = page({ header: 'Base' });
const EXTRAS = page({ header: 'Extras', options: options('Correo', 'Exportar'), multiple: true });
const NAME = page({ header: 'Nombre', options: [] });
/** Three pages, the window on the page `at`. */
const asked = (at: number, pages: TaskQuestionPage[] = [BASE, EXTRAS, NAME]): TaskQuestionPages => ({ fingerprint: 'f', at, pages });
const held = (part: Partial<PageDraft>): PageDraft => ({ options: [], text: '', writing: false, ...part });
const draft = (answers: PagesDraft['answers']): PagesDraft => ({ answers });

test('a page with no answer on the board counts as answered in the window only before the page the window shows', () => {
  const pages = asked(1);
  assert.deepEqual([0, 1, 2].map((i) => answeredInWindow(pages, undefined, i)), [true, false, false]);
  assert.deepEqual(missingPages(pages, undefined), [1, 2]);
  assert.deepEqual(missingPages(asked(3), undefined), []);
  assert.deepEqual(requestAnswers(asked(3), undefined), [null, null, null]);
});

test("the owner's answer wins over the window's, and the request says null for the pages answered in the window", () => {
  const given = draft({ 1: held({ options: ['2'] }), 2: held({ text: 'ventas' }) });
  assert.equal(answeredInWindow(asked(2), given, 1), false);
  assert.deepEqual(requestAnswers(asked(2), given), [null, { options: ['2'] }, { text: 'ventas' }]);
});

test('a page the owner unticked whole is answered in the window again when the window is past it, and has no answer otherwise', () => {
  const cleared = draft({ 1: held({}) });
  assert.equal(answeredInWindow(asked(2), cleared, 1), true);
  assert.deepEqual(missingPages(asked(0), cleared), [0, 1, 2]);
});

test('a page starts with what the agent proposes, unless the window went past it', () => {
  const proposing = [page({ initial: { options: ['2'] } }), page({ options: [], initial: { text: '2' } })];
  assert.deepEqual(requestAnswers(asked(0, proposing), undefined), [{ options: ['2'] }, { text: '2' }]);
  assert.deepEqual(missingPages(asked(0, proposing), undefined), []);
  assert.deepEqual(requestAnswers(asked(1, proposing), undefined), [null, { text: '2' }]);
  assert.equal(answeredInWindow(asked(2, proposing), undefined, 1), true);
  // What the owner leaves there is the page's answer, the proposal gone.
  assert.equal(pageAnswer(asked(0, proposing), draft({ 1: held({}) }), 1), null);
  assert.deepEqual(pageDraft(asked(0, proposing), undefined, 0), held({ options: ['2'] }));
});

test('with one answer a written text replaces the option while its box is open', () => {
  const pages = asked(0);
  const writing = draft({ 0: held({ options: ['1'], text: 'MariaDB', writing: true }) });
  assert.deepEqual(pageAnswer(pages, writing, 0), { text: 'MariaDB' });
  // With the box open and nothing in it, the option stays.
  assert.deepEqual(pageAnswer(pages, draft({ 0: held({ options: ['1'], text: '  ', writing: true }) }), 0), { options: ['1'] });
  // Closed, its text is kept and not given.
  assert.deepEqual(pageAnswer(pages, draft({ 0: held({ options: ['1'], text: 'MariaDB' }) }), 0), { options: ['1'] });
  assert.equal(pageAnswer(pages, draft({ 0: held({ text: 'MariaDB' }) }), 0), null);
});

test('with several answers the ticks and the text go together', () => {
  const both = draft({ 1: held({ options: ['1', '2'], text: 'y también en PDF', writing: true }) });
  assert.deepEqual(pageAnswer(asked(0), both, 1), { options: ['1', '2'], text: 'y también en PDF' });
});

test('a page with no options is answered by its text, with no box to open', () => {
  assert.deepEqual(pageAnswer(asked(0), draft({ 2: held({ text: 'ventas' }) }), 2), { text: 'ventas' });
  assert.equal(pageAnswer(asked(0), draft({ 2: held({ text: ' \n' }) }), 2), null);
});

test('the page in sight at first is the first with no answer, or the first when all have one', () => {
  assert.equal(firstPage(asked(1), undefined), 1);
  assert.equal(firstPage(asked(0), draft({ 0: held({ options: ['1'] }) })), 1);
  assert.equal(firstPage(asked(3), undefined), 0);
});

test('after marking a page the next one with no answer follows, round to the earlier ones, or it stays', () => {
  const second = draft({ 1: held({ options: ['1'] }) });
  assert.equal(nextMissingPage(asked(0), second, 1), 2);
  assert.equal(nextMissingPage(asked(0), draft({ 2: held({ text: 'ventas' }) }), 2), 0);
  assert.equal(nextMissingPage(asked(3), second, 1), 1);
  // The page itself does not count, answered or not.
  assert.equal(nextMissingPage(asked(2), undefined, 2), 2);
});

test('while its pages are typed a pane keeps them as they were sent, also when the hub leaves its question out', () => {
  const question = (pane: string, pages?: TaskQuestionPages): TaskQuestion => ({ pane, fingerprint: 'f', kind: 'question', text: '¿?', options: [], multiple: false, freeText: true, ...(pages ? { pages } : {}) });
  const shown = { 't %1': question('%1', asked(0)), 't %2': question('%2', asked(1)), 't %3': question('%3'), 't %4': question('%4', asked(0)) };
  // %1 is not read yet, %2 shows its pages half typed, %3 has no pages on its way and %4 sends nothing.
  const read = { 't %2': question('%2', asked(2)), 't %3': null };
  const sending = new Map([['t %1', 'f'], ['t %2', 'f'], ['t %3', undefined], ['t %5', 'f']]);
  assert.deepEqual(keepSentPages(read, shown, sending), { 't %1': shown['t %1'], 't %2': shown['t %2'], 't %3': null });
  // Once nothing is on its way, what the hub says is what there is: a pane that asks no more has no question.
  assert.deepEqual(keepSentPages(read, shown, new Map()), read);
});
