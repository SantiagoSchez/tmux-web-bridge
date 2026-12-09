import assert from 'node:assert/strict';
import { test } from 'node:test';
import { afterMarker, cededKeys, cedeKey, composerHides, composerKey, composerRecheckMs, composerShows, composerSubmits, composerYields, ctrlSeq, endsPrefixHold, ERASE_WAIT_MS, eraseKeys, findInputBox, lineBreakAction, lineBreakMark, markerSpans, markerView, menuCede, REMOVAL_MS, removalStep, SEEK_QUIET_MS, seekKeys, startRemoval, tappableMenu, UPLOAD_DIR, uploadedName, uploadName } from '../../shared/composer.js';
import { keySeq } from '../../shared/keybar.js';
import type { PaneState } from '../../shared/types.js';
import { plainScreen, screen } from './fixtures/screen.js';

test('an empty box: the text area after ❯, nothing in it, the placeholder ignored', () => {
  const rows = screen('2.1.337-empty');
  const box = findInputBox(rows);
  assert.ok(box);
  assert.equal(rows[box.top - 1].trim()[0], '─');
  assert.match(rows[box.top], /^❯/);
  assert.deepEqual({ height: box.height, left: box.left, right: box.right, markers: box.markers, text: box.text }, { height: 1, left: 2, right: 0, markers: [], text: '' });
});

test('an empty box after a turn, under a past prompt that starts with ❯ too', () => {
  const rows = screen('2.1.337-after-turn');
  const box = findInputBox(rows);
  assert.ok(box);
  assert.equal(box.text, '');
  // The lowest ❯ of the screen: the past prompt above has no rules around it.
  assert.equal(rows.slice(box.top + 1).some((r) => r.startsWith('❯')), false);
});

test('a typed prompt is the text of the box', () => {
  const box = findInputBox(screen('2.1.337-typed'));
  assert.equal(box?.text, 'revisa el login');
  assert.equal(box?.height, 1);
});

test('three lines make a box three rows high, each line its own', () => {
  const box = findInputBox(screen('2.1.337-three-lines'));
  assert.equal(box?.height, 3);
  assert.equal(box?.text, 'primera línea\nsegunda línea\ntercera línea');
});

test('a long line soft-wrapped by Claude Code is two rows of the box', () => {
  const box = findInputBox(screen('2.1.337-wrapped'));
  assert.equal(box?.height, 2);
  assert.match(box?.text ?? '', /^quiero que revises.*contraseñas largas$/s);
});

test('an image placeholder is a marker, and what follows it is the text', () => {
  const box = findInputBox(screen('2.1.337-image-text'));
  assert.deepEqual([box?.markers, box?.text], [['[Image #1]'], 'mira esto']);
});

test('a box holding only an image placeholder has no text', () => {
  const box = findInputBox(screen('2.1.337-image-only'));
  assert.deepEqual([box?.markers, box?.text], [['[Image #1]'], '']);
});

test('a path the panel uploaded is a marker', () => {
  const box = findInputBox(screen('2.1.337-upload-path'));
  assert.deepEqual([box?.markers, box?.text], [['/tmp/twb-uploads/20261206-120000-cd34-informe.pdf'], 'resume el informe']);
});

test('an uploaded path that Claude Code wraps over two rows of a narrow box is still one marker', () => {
  const box = findInputBox(screen('2.1.337-narrow-upload'));
  assert.deepEqual([box?.height, box?.markers, box?.text], [2, ['/tmp/twb-uploads/20261206-120000-cd34-informe.pdf'], '']);
});

test('a row shorter than the wrap width ends its line, so text after a short path is text', () => {
  const rule = '─'.repeat(48);
  const rows = [rule, '❯ /tmp/twb-uploads/a.pdf', '  resume', rule];
  assert.deepEqual([findInputBox(rows)?.markers, findInputBox(rows)?.text], [['/tmp/twb-uploads/a.pdf'], 'resume']);
});

const uploadedAt = new Date('2026-10-17T19:05:12.345Z');

test('an uploaded file is named by the time, a tag and its own name, made safe for a shell and a prompt', () => {
  assert.equal(uploadName('captura.png', uploadedAt, '3fa2'), '20261017-190512-3fa2-captura.png');
  assert.equal(uploadName('C:\\Users\\me\\Informe final (v2).pdf', uploadedAt, '3fa2'), '20261017-190512-3fa2-Informe_final_v2_.pdf');
  assert.equal(uploadName('../../canción.mp3', uploadedAt, '3fa2'), '20261017-190512-3fa2-cancion.mp3');
  assert.equal(uploadName('.env', uploadedAt, '3fa2'), '20261017-190512-3fa2-env');
  assert.equal(uploadName(undefined, uploadedAt, '3fa2'), '20261017-190512-3fa2-fichero');
  assert.equal(uploadName(`${'a'.repeat(100)}.txt`, uploadedAt, '3fa2'), `20261017-190512-3fa2-${'a'.repeat(76)}.txt`);
});

test("an uploaded path gives back its file's name, without the folder and the prefix of its upload", () => {
  for (const raw of ['captura.png', 'informe.pdf', 'Informe final (v2).pdf', '.env', 'nombre-con-guiones-20261017-190512-abcd-x.md']) {
    const name = uploadName(raw, uploadedAt, '3fa2');
    assert.equal(uploadedName(`${UPLOAD_DIR}/${name}`), name.slice('20261017-190512-3fa2-'.length), raw);
  }
});

test('an uploaded path partly deleted by Claude Code gives the part left, never an empty name', () => {
  assert.equal(uploadedName(`${UPLOAD_DIR}/20261017-190512-3fa2-captura.p`), 'captura.p');
  assert.equal(uploadedName(`${UPLOAD_DIR}/20261017-190512-3fa2-`), '20261017-190512-3fa2-');
  assert.equal(uploadedName(`${UPLOAD_DIR}/2026101`), '2026101');
});

test('only a path under the upload folder has an uploaded name', () => {
  assert.equal(uploadedName('/tmp/otra/20261017-190512-3fa2-captura.png'), null);
  assert.equal(uploadedName('[Image #1]'), null);
  assert.equal(uploadedName(`${UPLOAD_DIR}/`), null);
});

/**
 * The fixtures of the attachments, with Claude Code's cursor where tmux showed it (column, row of the pane):
 * three: `[Image #1]`, a pasted notas.txt path and its space, and `[Image #2]`, at 100 columns;
 * moved: the same, the cursor moved left into the path; narrow: the path alone over two rows at 48 columns;
 * pushed: the three at 34 columns, `[Image #2]` moved whole to a row of its own; split: `[Image #6]`, `[Image #7]`
 * glued to an uploaded informe.txt path, and `[Image #8]`, at 34 columns, the cursor at the end; split-end: the
 * same once the path went, `[Image #8]` broken at the end of a full row.
 */
const NOTAS = `${UPLOAD_DIR}/20261206-210001-cd34-notas.txt`;
const at = (col: number, row: number) => ({ row, col });
function attachments(name: string) {
  const rows = screen(`2.1.337-attachments-${name}`);
  const box = findInputBox(rows)!;
  return markerSpans(box, rows)!;
}
const left = (n: number) => keySeq('left').repeat(n);
const right = (n: number) => keySeq('right').repeat(n);

test('each attachment of the box has the cells of its first and last character', () => {
  assert.deepEqual(
    attachments('three').spans.map((s) => [s.marker, s.first, s.last]),
    [
      ['[Image #1]', at(2, 26), at(11, 26)],
      [NOTAS, at(12, 26), at(58, 26)],
      ['[Image #2]', at(60, 26), at(69, 26)],
    ],
  );
  assert.deepEqual(
    attachments('pushed').spans.map((s) => [s.marker, s.first, s.last]),
    [
      ['[Image #1]', at(2, 24), at(11, 24)],
      [NOTAS, at(12, 24), at(28, 25)],
      ['[Image #2]', at(2, 26), at(11, 26)],
    ],
  );
  assert.deepEqual(attachments('narrow').spans.map((s) => [s.marker, s.first, s.last]), [[NOTAS, at(2, 25), at(4, 26)]]);
});

test("the keys that take Claude Code's cursor right after an attachment: ← from after it, → from before it", () => {
  const three = attachments('three');
  // From the end: over [Image #2], one step, and the space after the path.
  assert.equal(seekKeys(three, at(70, 26), 1), left(2));
  // And over each character of the path.
  assert.equal(seekKeys(three, at(70, 26), 0), left(2 + NOTAS.length));
  assert.equal(seekKeys(three, at(70, 26), 2), '');
  // From the path's last character: over it, the space and [Image #2].
  const moved = attachments('moved');
  assert.equal(seekKeys(moved, at(58, 26), 2), right(3));
  assert.equal(seekKeys(moved, at(58, 26), 1), right(1));
});

test('a placeholder moved to the next row leaves blank cells that count as the space a path keeps after it', () => {
  // Checked on Claude Code 2.1.337: from the end, ← lands on [Image #2], the next one right after the path.
  const pushed = attachments('pushed');
  assert.equal(seekKeys(pushed, at(12, 26), 1), left(2));
  // A space Claude Code keeps before its cursor, not drawn, is a step too.
  const narrow = attachments('narrow');
  assert.equal(seekKeys(narrow, at(6, 26), 0), left(1));
});

test('a placeholder glued to a path wraps at its own space and is still one attachment', () => {
  // Checked on Claude Code 2.1.337: the path has no space to wrap at, so the row breaks inside [Image #7], and inside [Image #8].
  const INFORME = `${UPLOAD_DIR}/20261206-215604-533f-informe.txt`;
  const split = attachments('split');
  assert.deepEqual(split.box.markers, ['[Image #6]', '[Image #7]', INFORME, '[Image #8]']);
  assert.equal(split.box.text, '');
  assert.deepEqual(
    split.spans.map((s) => [s.marker, s.first, s.last]),
    [
      ['[Image #6]', at(4, 23), at(13, 23)],
      ['[Image #7]', at(15, 23), at(4, 24)],
      [INFORME, at(5, 24), at(23, 25)],
      ['[Image #8]', at(25, 25), at(4, 26)],
    ],
  );
  assert.equal(afterMarker(split, 1, at(5, 24)), true);
  assert.equal(afterMarker(split, 3, at(5, 26)), true);
});

test('a placeholder broken at the end of a full row, its space dropped, is still one attachment', () => {
  // Checked on Claude Code 2.1.337: the row ends exactly at the wrap width, so no space shows between `[Image` and `#8]`.
  const end = attachments('split-end');
  assert.deepEqual(end.box.markers, ['[Image #6]', '[Image #7]', '[Image #8]']);
  assert.equal(end.box.text, '');
  assert.deepEqual(end.spans.at(-1), { marker: '[Image #8]', start: 24, end: 33, first: at(26, 25), last: at(4, 26) });
  assert.equal(afterMarker(end, 2, at(5, 26)), true);
  // From the end, ← over [Image #8] and the space before it.
  assert.equal(seekKeys(end, at(5, 26), 1), left(2));
});

test('a collapsed paste wrapped at one of its spaces keeps its text', () => {
  const rule = '─'.repeat(34);
  const rows = [rule, '❯ [Image #1] [Pasted text #1 +50', '  lines]', rule];
  assert.deepEqual(findInputBox(rows)?.markers, ['[Image #1]', '[Pasted text #1 +50 lines]']);
});

test('no keys for a cursor outside the box', () => {
  const three = attachments('three');
  assert.equal(seekKeys(three, at(5, 3), 1), null);
  assert.equal(seekKeys(three, at(70, 27), 1), null);
});

test("Claude Code's cursor is right after an attachment only on the cell that follows its last character", () => {
  const three = attachments('three');
  assert.equal(afterMarker(three, 1, at(59, 26)), true);
  assert.equal(afterMarker(three, 1, at(60, 26)), false);
  assert.equal(afterMarker(three, 1, at(58, 26)), false);
  assert.equal(afterMarker(three, 2, at(70, 26)), true);
  const pushed = attachments('pushed');
  assert.equal(afterMarker(pushed, 1, at(29, 25)), true);
  assert.equal(afterMarker(pushed, 1, at(2, 26)), false);
  const narrow = attachments('narrow');
  assert.equal(afterMarker(narrow, 0, at(5, 26)), true);
});

test('an attachment that ends its row is followed by the first text cell of the next row', () => {
  const rule = '─'.repeat(48);
  // 44 columns of text (the rule less four): a path of exactly 44 characters fills the row.
  const path = `${UPLOAD_DIR}/20261206-210001-cd34-not.md`;
  assert.equal(path.length, 44);
  const rows = [rule, `❯ ${path}`, '  [Image #1]', rule];
  const box = findInputBox(rows)!;
  const found = markerSpans(box, rows)!;
  assert.deepEqual(
    found.spans.map((s) => s.marker),
    [path, '[Image #1]'],
  );
  assert.equal(afterMarker(found, 0, at(2, 2)), true);
  assert.equal(afterMarker(found, 0, at(46, 1)), false);
});

/** The `three` fixture as a removal sees it, in pane %1, with Claude Code's cursor where `cursor` says. */
function threeScreen(cursor: { row: number; col: number } | null, pane = '%1', markers?: string[]) {
  const spans = attachments('three');
  return { pane, markers: markers ?? spans.box.markers, spans, cursor };
}
const END = at(70, 26);
/** Right after the path, where the seek of `notas.txt` should leave the cursor. */
const AFTER_NOTAS = at(59, 26);

test('a removal starts only for the marker the composer showed at that place', () => {
  assert.notEqual(startRemoval(threeScreen(END), 1, NOTAS, 0), null);
  assert.equal(startRemoval(threeScreen(END), 1, '[Image #2]', 0), null);
  assert.equal(startRemoval(null, 1, NOTAS, 0), null);
});

test('a seek goes once and nothing more is sent until the cursor moves, however slow the connection', () => {
  const first = removalStep(startRemoval(threeScreen(END), 1, NOTAS, 0)!, threeScreen(END), 0);
  assert.equal(first.send, left(2));
  // A round trip of a second: the screen still shows the cursor where it was, and no key goes again.
  const waiting = removalStep(first.removal!, threeScreen(END), 400);
  assert.equal(waiting.send, '');
  assert.notEqual(waiting.removal, null);
  assert.equal(removalStep(waiting.removal!, threeScreen(END), 1000).send, '');
});

test('once the cursor has moved and stayed right after the marker, the removal deletes it', () => {
  const first = removalStep(startRemoval(threeScreen(END), 1, NOTAS, 0)!, threeScreen(END), 0);
  const moved = removalStep(first.removal!, threeScreen(AFTER_NOTAS), 700);
  assert.equal(moved.send, '');
  assert.equal(moved.wait, SEEK_QUIET_MS);
  assert.equal(removalStep(moved.removal!, threeScreen(AFTER_NOTAS), 700 + SEEK_QUIET_MS).send, eraseKeys(NOTAS));
});

test('a cursor that settled elsewhere gets a correction from where it is', () => {
  const first = removalStep(startRemoval(threeScreen(END), 1, NOTAS, 0)!, threeScreen(END), 0);
  const short = at(60, 26);
  const seen = removalStep(first.removal!, threeScreen(short), 200);
  const corrected = removalStep(seen.removal!, threeScreen(short), 200 + SEEK_QUIET_MS);
  assert.equal(corrected.send, left(1));
});

test('right after the marker already, the removal deletes it at once', () => {
  const r = startRemoval(threeScreen(END), 2, '[Image #2]', 0)!;
  assert.equal(removalStep(r, threeScreen(END), 0).send, eraseKeys('[Image #2]'));
});

test('a cursor that never moves within the limit: End, nothing deleted, and no other removal for a while', () => {
  const first = removalStep(startRemoval(threeScreen(END), 1, NOTAS, 0)!, threeScreen(END), 0);
  const late = removalStep(first.removal!, threeScreen(END), REMOVAL_MS);
  assert.equal(late.send, keySeq('end'));
  // End may still be on its way: the removal keeps the place of any other until the limit passes again.
  assert.notEqual(late.removal, null);
  assert.equal(removalStep(late.removal!, threeScreen(END), REMOVAL_MS + 100).send, '');
  const over = removalStep(late.removal!, threeScreen(END), 2 * REMOVAL_MS);
  assert.equal(over.removal, null);
  // Nothing was deleted: what waits for the removal must not go.
  assert.equal(over.gone, false);
});

test('a marker no longer at its place: End, nothing deleted', () => {
  const r = startRemoval(threeScreen(END), 1, NOTAS, 0)!;
  // The box now holds the path alone, at the place of [Image #1].
  const other = attachments('narrow');
  const step = removalStep(r, { pane: '%1', markers: other.box.markers, spans: other, cursor: at(6, 26) }, 0);
  assert.equal(step.send, keySeq('end'));
});

test('an erase ends only once the box shows its markers less that one, not with a path half deleted', () => {
  const r = startRemoval(threeScreen(AFTER_NOTAS), 1, NOTAS, 0)!;
  const erased = removalStep(r, threeScreen(AFTER_NOTAS), 0);
  assert.equal(erased.send, eraseKeys(NOTAS));
  const half = removalStep(erased.removal!, threeScreen(at(40, 26), '%1', ['[Image #1]', NOTAS.slice(0, -10), '[Image #2]']), 100);
  assert.notEqual(half.removal, null);
  assert.equal(half.send, '');
  const done = removalStep(erased.removal!, threeScreen(at(23, 26), '%1', ['[Image #1]', '[Image #2]']), 150);
  assert.equal(done.removal, null);
  assert.equal(done.gone, true);
});

test('an erase holds while the screen still shows the markers from before its Backspaces, up to the longer wait', () => {
  const r = startRemoval(threeScreen(END), 2, '[Image #2]', 0)!;
  const erased = removalStep(r, threeScreen(END), 0);
  assert.equal(erased.send, eraseKeys('[Image #2]'));
  // A round trip over two seconds: the screen has not caught up, and a second press must not erase [Image #1] too.
  const stale = removalStep(erased.removal!, threeScreen(END), REMOVAL_MS + 30);
  assert.notEqual(stale.removal, null);
  assert.equal(stale.send, '');
  assert.equal(stale.wait, ERASE_WAIT_MS - REMOVAL_MS - 30);
  const over = removalStep(stale.removal!, threeScreen(END), ERASE_WAIT_MS);
  assert.equal(over.removal, null);
  assert.equal(over.gone, false);
});

test('past the limit, an erase whose box shows anything else ends', () => {
  const r = startRemoval(threeScreen(AFTER_NOTAS), 1, NOTAS, 0)!;
  const erased = removalStep(r, threeScreen(AFTER_NOTAS), 0);
  const half = threeScreen(at(40, 26), '%1', ['[Image #1]', NOTAS.slice(0, -10), '[Image #2]']);
  const over = removalStep(erased.removal!, half, REMOVAL_MS);
  assert.equal(over.removal, null);
  assert.equal(over.gone, false);
});

test('a redraw whose box cannot be read does not show the only attachment gone', () => {
  const only = { pane: '%1', markers: ['[Image #2]'], spans: null, cursor: END };
  const erased = { ...startRemoval(only, 0, '[Image #2]', 0)!, erasedAt: 0 };
  // A frame without Claude Code's box: no markers, and no box to have read them in.
  const unread = removalStep(erased, { pane: '%1', markers: [], spans: null, cursor: null }, 100);
  assert.notEqual(unread.removal, null);
  assert.equal(unread.gone, false);
  const rows = screen('2.1.337-empty');
  const empty = { pane: '%1', markers: [], spans: markerSpans(findInputBox(rows)!, rows), cursor: null };
  const shown = removalStep(unread.removal!, empty, 200);
  assert.equal(shown.removal, null);
  assert.equal(shown.gone, true);
});

test('another pane on screen ends the removal with nothing sent', () => {
  const first = removalStep(startRemoval(threeScreen(END), 0, '[Image #1]', 0)!, threeScreen(END), 0);
  const step = removalStep(first.removal!, threeScreen(END, '%7'), 300);
  assert.equal(step.removal, null);
  assert.equal(step.gone, false);
  assert.equal(step.send, '');
});

test('the keys that delete an attachment once the cursor is right after it: a Backspace for a placeholder, one per character of a path, then End', () => {
  assert.equal(eraseKeys('[Image #1]'), keySeq('backspace') + keySeq('end'));
  assert.equal(eraseKeys('[Pasted text #1 +50 lines]'), keySeq('backspace') + keySeq('end'));
  assert.equal(eraseKeys(NOTAS), keySeq('backspace').repeat(NOTAS.length) + keySeq('end'));
});

test("each marker is drawn with its file type's icon: an image, a pasted text as a file, an upload by its name", () => {
  assert.deepEqual(markerView('[Image #1]'), { type: 'image', label: '[Image #1]', image: 1 });
  assert.deepEqual(markerView('[Image #12]'), { type: 'image', label: '[Image #12]', image: 12 });
  assert.deepEqual(markerView('[Pasted text #1 +50 lines]'), { type: 'file', label: '[Pasted text #1 +50 lines]' });
  const shot = `${UPLOAD_DIR}/20261017-190512-3fa2-captura.png`;
  assert.deepEqual(markerView(shot), { type: 'image', label: 'captura.png', path: shot });
  const pdf = `${UPLOAD_DIR}/20261206-120000-cd34-informe.pdf`;
  assert.deepEqual(markerView(pdf), { type: 'pdf', label: 'informe.pdf', path: pdf });
});

test('a collapsed paste is a marker, even with the text written right after it', () => {
  const box = findInputBox(screen('2.1.337-pasted-text'));
  assert.deepEqual([box?.markers, box?.text], [['[Pasted text #2 +40 lines]'], 'qué falla aquí']);
});

test('a marker after typed text is part of the text, not a marker', () => {
  const rows = ['─'.repeat(40), '❯ mira [Image #1]', '─'.repeat(40)];
  assert.deepEqual([findInputBox(rows)?.markers, findInputBox(rows)?.text], [[], 'mira [Image #1]']);
});

test('the older box form: the text after │ >, with the right border kept', () => {
  const rows = screen('old-box-typed');
  const box = findInputBox(rows);
  assert.ok(box);
  assert.match(rows[box.top], /^│ > revisa/);
  assert.deepEqual({ height: box.height, left: box.left, right: box.right, text: box.text }, { height: 2, left: 4, right: 2, text: 'revisa el login\ny luego los tests' });
});

test('the older box form, empty', () => {
  assert.equal(findInputBox(screen('old-box-empty'))?.text, '');
});

test('a permission is not a box: its rule is followed by no ❯ row', () => {
  assert.equal(findInputBox(screen('2.1.337-permission')), null);
});

test('no box: a shell, a box without its closing rule, a ❯ row without rules', () => {
  assert.equal(findInputBox(['$ ls', 'a  b  c', '$ ']), null);
  assert.equal(findInputBox(['─'.repeat(40), '❯ hola', '  ? for shortcuts']), null);
  assert.equal(findInputBox(['❯ hola', '']), null);
});

/** Claude Code at its live end in a window that fits, with the composer turned on and nothing being sent. */
const claude = { enabled: true, pane: { command: 'claude', inMode: false }, scrolledBack: false, fits: true, sending: false, ceding: false };

test('the composer covers an empty box of Claude Code', () => {
  assert.equal(composerShows({ ...claude, rows: screen('2.1.337-empty') })?.text, '');
});

test('the composer covers a box that holds only attachment markers, which it shows fixed', () => {
  assert.deepEqual(composerShows({ ...claude, rows: screen('2.1.337-image-only') })?.markers, ['[Image #1]']);
  assert.deepEqual(composerShows({ ...claude, rows: screen('2.1.337-narrow-upload') })?.markers, ['/tmp/twb-uploads/20261206-120000-cd34-informe.pdf']);
});

test('the composer steps aside while the box holds text: it never takes it', () => {
  for (const name of ['2.1.337-typed', '2.1.337-three-lines', '2.1.337-image-text', '2.1.337-upload-path']) {
    assert.equal(composerShows({ ...claude, rows: screen(name) }), null, name);
  }
});

test("while its send is on its way, the composer covers the box that holds the sent text", () => {
  const typed = composerShows({ ...claude, sending: true, rows: screen('2.1.337-typed') });
  assert.equal(typed?.text, 'revisa el login');
  assert.equal(composerShows({ ...claude, sending: true, rows: screen('2.1.337-three-lines') })?.height, 3);
  assert.deepEqual(composerShows({ ...claude, sending: true, rows: screen('2.1.337-image-text') })?.markers, ['[Image #1]']);
});

test('after ceding the box to a menu, the composer does not cover it while it still reads empty, until Claude Code draws the key', () => {
  assert.equal(composerShows({ ...claude, ceding: true, rows: screen('2.1.337-empty') }), null);
  assert.equal(composerShows({ ...claude, ceding: true, rows: screen('2.1.337-image-only') }), null);
  assert.equal(composerShows({ ...claude, ceding: true, sending: true, rows: screen('2.1.337-typed') }), null);
  assert.equal(composerShows({ ...claude, rows: screen('2.1.337-empty') })?.text, '');
});

test('ceding the box leaves a question\'s free-text option to the composer: it was not ceded', () => {
  assert.equal(composerShows({ ...claude, ceding: true, rows: screen('2.1.337-question-single-free-empty') })?.answer?.multi, false);
});

test('while its send is on its way, the composer still steps aside for a choice menu, copy mode, a scroll back, another program or a window that does not fit', () => {
  const sending = { ...claude, sending: true };
  assert.equal(composerShows({ ...sending, rows: screen('2.1.337-permission') }), null);
  const rows = screen('2.1.337-typed');
  assert.equal(composerShows({ ...sending, rows, pane: { command: 'claude', inMode: true } }), null);
  assert.equal(composerShows({ ...sending, rows, scrolledBack: true }), null);
  assert.equal(composerShows({ ...sending, rows, pane: { command: 'zsh', inMode: false } }), null);
  assert.equal(composerShows({ ...sending, rows, fits: false }), null);
  assert.equal(composerShows({ ...sending, rows, enabled: false }), null);
});

test('no composer with the preference off, a pane without Claude Code, copy mode, scrolled back, or a window that does not fit', () => {
  const rows = screen('2.1.337-empty');
  assert.ok(composerShows({ ...claude, rows }));
  assert.equal(composerShows({ ...claude, rows, enabled: false }), null);
  assert.equal(composerShows({ ...claude, rows, pane: { command: 'zsh', inMode: false } }), null);
  assert.equal(composerShows({ ...claude, rows, pane: { command: 'claude', inMode: true } }), null);
  assert.equal(composerShows({ ...claude, rows, scrolledBack: true }), null);
  assert.equal(composerShows({ ...claude, rows, fits: false }), null);
});

test('no composer while a choice menu is on screen, even with a box drawn under it', () => {
  assert.equal(composerShows({ ...claude, rows: screen('2.1.337-permission') }), null);
  const menuOverBox = ['Do you want to proceed?', '❯ 1. Yes', '  2. No', '─'.repeat(40), '❯ ', '─'.repeat(40)];
  assert.ok(findInputBox(menuOverBox));
  assert.equal(composerShows({ ...claude, rows: menuOverBox }), null);
});

test('the composer covers a question\'s empty free-text option under the cursor, from its label on', () => {
  assert.deepEqual(composerShows({ ...claude, rows: screen('2.1.337-question-single-free-empty') }), {
    top: 24,
    height: 1,
    left: 5,
    right: 0,
    wrap: Infinity,
    markers: [],
    text: '',
    answer: { multi: false, question: '¿Cuál es tu color favorito?' },
  });
  assert.deepEqual(composerShows({ ...claude, rows: screen('2.1.337-question-multi-free-empty') }), {
    top: 23,
    height: 1,
    left: 9,
    right: 0,
    wrap: Infinity,
    markers: [],
    text: '',
    answer: { multi: true, question: '¿Qué frutas te gustan?' },
  });
});

test('Claude Code 2.1.340: the composer covers a free-text option last in the menu, holding its text', () => {
  const box = composerShows({ ...claude, rows: screen('2.1.340-question-free-last-typed') });
  assert.deepEqual(box && { top: box.top, text: box.text, multi: box.answer?.multi }, { top: 16, text: '333', multi: false });
  // With the cursor on an ordinary option, it does not show.
  assert.equal(composerShows({ ...claude, rows: screen('2.1.340-question-free-last') }), null);
});

test('Claude Code 2.1.340: the composer covers a multiple-choice question\'s free-text option drawn last, over «Submit»', () => {
  const box = composerShows({ ...claude, rows: screen('2.1.340-question-multi-free-last-typed') });
  assert.deepEqual(box && { top: box.top, text: box.text, multi: box.answer?.multi }, { top: 11, text: '44', multi: true });
});

test('a numbered message above an input box of three lines is no question: the composer never covers it', () => {
  const rule = '─'.repeat(40);
  const rows = ['❯ 1. Revisa el login', '  2. Añade tests', '', '● Hecho.', '', '                              ctrl+g to edit in Vim', rule, '❯ primera línea', '  segunda línea', '  tercera línea', rule];
  assert.equal(composerShows({ ...claude, rows }), null);
});

test('over a free-text option holding an answer, the composer takes its text', () => {
  const text = (name: string) => {
    const box = composerShows({ ...claude, rows: screen(name) });
    return box && { text: box.text, height: box.height, answer: box.answer };
  };
  assert.deepEqual(text('2.1.337-question-single-free-typed'), { text: 'morado', height: 1, answer: { multi: false, question: '¿Cuál es tu color favorito?' } });
  assert.deepEqual(text('2.1.337-question-multi-free-typed'), { text: 'kiwi', height: 1, answer: { multi: true, question: '¿Qué frutas te gustan?' } });
  // The mark of a chosen answer is not part of it.
  assert.deepEqual(text('2.1.337-question-single-chosen-free'), { text: 'morado', height: 1, answer: { multi: false, question: '¿Cuál es tu color favorito?' } });
  assert.deepEqual(text('2.1.337-question-single-free-wrapped'), {
    text: 'morado oscuro, casi negro, con reflejos azules cuando le da la luz de la tarde en verano',
    height: 2,
    answer: { multi: false, question: '¿Cuál es tu color favorito?' },
  });
});

test('a menu takes taps only with no input box under it: a numbered message sent, above the empty box, is no menu', () => {
  assert.deepEqual(tappableMenu(screen('2.1.337-question-single'))?.options.map((o) => o.key), ['1', '2', '3', '4', '5']);
  assert.deepEqual(tappableMenu(screen('2.1.337-permission'))?.options.map((o) => o.key), ['1', '2', '3', '4']);
  const sent = ['❯ 1. Revisa el login', '  2. Añade tests', '', '● Hecho.', '', '─'.repeat(40), '❯ ', '─'.repeat(40)];
  assert.equal(tappableMenu(sent), null);
  // It still reads as a menu, so the composer steps aside, as it did before the menu took taps.
  assert.equal(composerShows({ ...claude, rows: sent }), null);
});

test('no composer over a question whose cursor is on another option', () => {
  assert.equal(composerShows({ ...claude, rows: screen('2.1.337-question-single') }), null);
  assert.equal(composerShows({ ...claude, rows: screen('2.1.337-question-multi-checked') }), null);
});

test('a box missing for less than 100 ms never hides the composer', () => {
  assert.equal(composerHides({ missingMs: 99, resizedMs: Infinity, boxText: false }), false);
  assert.equal(composerHides({ missingMs: 0, resizedMs: 50, boxText: false }), false);
});

test('a box missing for 100 ms hides the composer when the terminal has not changed size for 3 s', () => {
  assert.equal(composerHides({ missingMs: 100, resizedMs: Infinity, boxText: false }), true);
  assert.equal(composerHides({ missingMs: 100, resizedMs: 3000, boxText: false }), true);
});

test('for 3 s after a resize the composer holds: tmux takes the new size, then Claude Code redraws', () => {
  assert.equal(composerHides({ missingMs: 100, resizedMs: 40, boxText: false }), false);
  assert.equal(composerHides({ missingMs: 500, resizedMs: 1000, boxText: false }), false);
  assert.equal(composerHides({ missingMs: 2900, resizedMs: 2999, boxText: false }), false);
});

test('the hold ends 3 s after the resize, even if the box never shows again', () => {
  assert.equal(composerHides({ missingMs: 3000, resizedMs: 3000, boxText: false }), true);
});

test('a box read holding text hides the composer at once, also within the 3 s after a resize: pasted without Enter, typed elsewhere', () => {
  assert.equal(composerHides({ missingMs: 100, resizedMs: 40, boxText: true }), true);
  assert.equal(composerHides({ missingMs: 100, resizedMs: Infinity, boxText: true }), true);
  // A redraw in two parts still gets its 100 ms.
  assert.equal(composerHides({ missingMs: 99, resizedMs: 40, boxText: true }), false);
});

test('the composer yields to Claude Code\'s box holding text, read at the terminal\'s size', () => {
  assert.equal(composerYields({ ...claude, rows: screen('2.1.337-typed') }), true);
  assert.equal(composerYields({ ...claude, rows: screen('old-box-typed') }), true);
});

test('with one of Claude Code\'s menus open above it, the box holding / or @ is still found, and the composer yields to it', () => {
  const commands = screen('2.1.337-menu-commands');
  assert.equal(findInputBox(commands)?.text, '/');
  assert.equal(findInputBox(commands)?.height, 1);
  assert.equal(composerYields({ ...claude, rows: commands }), true);
  const files = screen('2.1.337-menu-files');
  assert.equal(findInputBox(files)?.text, 'revisa @');
  assert.equal(composerYields({ ...claude, rows: files }), true);
});

test('Claude Code\'s menus of commands and files are no choice menu: no tap areas over them, which would type digits', () => {
  assert.equal(tappableMenu(screen('2.1.337-menu-commands')), null);
  assert.equal(tappableMenu(screen('2.1.337-menu-files')), null);
  assert.equal(composerShows({ ...claude, rows: screen('2.1.337-menu-commands') }), null);
});

test('the composer does not yield to an empty box, a free-text answer, no box, or a screen it cannot read', () => {
  assert.equal(composerYields({ ...claude, rows: screen('2.1.337-empty') }), false);
  assert.equal(composerYields({ ...claude, rows: screen('2.1.337-question-single-free-typed') }), false);
  assert.equal(composerYields({ ...claude, rows: ['⏺ Leyendo 3 ficheros…', '', '  esc to interrupt'] }), false);
  assert.equal(composerYields({ ...claude, fits: false, rows: screen('2.1.337-typed') }), false);
  assert.equal(composerYields({ ...claude, scrolledBack: true, rows: screen('2.1.337-typed') }), false);
  assert.equal(composerYields({ ...claude, pane: { command: 'claude', inMode: true }, rows: screen('2.1.337-typed') }), false);
  // Its own send on its way: the box holds the text being sent.
  assert.equal(composerYields({ ...claude, sending: true, rows: screen('2.1.337-typed') }), false);
});

test('within the hold after a resize, the composer looks again at the hold\'s end while the box holds nothing it can read', () => {
  assert.equal(composerRecheckMs({ missingMs: 0, resizedMs: 400, boxText: false }), 2600);
  assert.equal(composerRecheckMs({ missingMs: 500, resizedMs: 2900, boxText: false }), 100);
});

test('a box holding text is read again 100 ms after it went missing, also within the hold: no redraw may come to call it', () => {
  assert.equal(composerRecheckMs({ missingMs: 0, resizedMs: 400, boxText: true }), 100);
  assert.equal(composerRecheckMs({ missingMs: 60, resizedMs: 400, boxText: true }), 40);
  assert.equal(composerRecheckMs({ missingMs: 150, resizedMs: 400, boxText: true }), 0);
});

test('out of the hold, the composer looks again once the box has been missing for 100 ms', () => {
  assert.equal(composerRecheckMs({ missingMs: 0, resizedMs: Infinity, boxText: false }), 100);
  assert.equal(composerRecheckMs({ missingMs: 30, resizedMs: 5000, boxText: false }), 70);
});

/** A key pressed in the composer: plain unless the test says otherwise; code from the letter, as a Latin layout gives it. */
function key(k: string, mods: { ctrl?: boolean; alt?: boolean; shift?: boolean; meta?: boolean; composing?: boolean; repeat?: boolean; code?: string } = {}) {
  const code = mods.code ?? (/^[a-z]$/i.test(k) ? `Key${k.toUpperCase()}` : k === ' ' ? 'Space' : k);
  return { key: k, code, ctrlKey: !!mods.ctrl, altKey: !!mods.alt, shiftKey: !!mods.shift, metaKey: !!mods.meta, isComposing: !!mods.composing, repeat: !!mods.repeat };
}
/** A composer on a Linux computer holding text, nothing selected, on a machine with tmux's default prefix (Ctrl+B). */
const linux = { empty: false, selection: false, mac: false, prefix: '\x02', attachments: false, answer: false, firstLine: true, lastLine: true };
const toTerminal = (seq: string) => ({ kind: 'terminal', seq });
const keep = { kind: 'keep' };

test('Enter sends on every device, Alt+Enter pastes without Enter, Shift+Enter is a new line of the composer', () => {
  assert.deepEqual(composerKey(key('Enter'), linux), { kind: 'send' });
  assert.deepEqual(composerKey(key('Enter', { alt: true }), linux), { kind: 'paste' });
  assert.deepEqual(composerKey(key('Enter', { shift: true }), linux), keep);
});

test('Enter with the composer empty presses Enter in the terminal, so the attachments in the box go alone', () => {
  assert.deepEqual(composerKey(key('Enter'), { ...linux, empty: true }), toTerminal('\r'));
  assert.deepEqual(composerKey(key('Enter', { shift: true }), { ...linux, empty: true }), keep);
});

test('an Enter that ends a composition of the keyboard sends nothing', () => {
  assert.deepEqual(composerKey(key('Enter', { composing: true }), linux), keep);
});

test('Ctrl+Enter stays in the composer, with text or empty: it neither sends nor reaches the terminal', () => {
  assert.deepEqual(composerKey(key('Enter', { ctrl: true }), linux), keep);
  assert.deepEqual(composerKey(key('Enter', { ctrl: true }), { ...linux, empty: true }), keep);
});

test('a kept Enter with Shift or Ctrl asks for its line break, also while the keyboard composes', () => {
  assert.equal(lineBreakMark(key('Enter', { shift: true }), true), 'asked');
  assert.equal(lineBreakMark(key('Enter', { ctrl: true }), true), 'asked');
  assert.equal(lineBreakMark(key('Enter', { shift: true, composing: true }), true), 'asked');
});

test('another Enter the rules keep drops its line break: a held Enter does not fill an empty composer with lines', () => {
  assert.equal(lineBreakMark(key('Enter', { repeat: true }), true), 'dropped');
  assert.equal(lineBreakMark(key('Enter', { meta: true }), true), 'dropped');
});

test('a key the composer handled, a plain Enter while composing and any other key leave no mark', () => {
  assert.equal(lineBreakMark(key('Enter'), false), null);
  assert.equal(lineBreakMark(key('Enter', { shift: true }), false), null);
  assert.equal(lineBreakMark(key('Enter', { composing: true }), true), null);
  assert.equal(lineBreakMark(key('a'), true), null);
});

test('a line break asked for is inserted, a dropped one cancelled, one no key accounted for runs Enter', () => {
  for (const kind of ['insertLineBreak', 'insertParagraph']) {
    assert.equal(lineBreakAction('asked', kind), 'insert', kind);
    assert.equal(lineBreakAction('dropped', kind), 'cancel', kind);
    assert.equal(lineBreakAction(null, kind), 'enter', kind);
  }
});

test('a paste or a letter is no line break: it is inserted whatever the mark, so pasted text keeps its lines', () => {
  for (const mark of ['asked', 'dropped', null] as const) {
    assert.equal(lineBreakAction(mark, 'insertFromPaste'), 'insert');
    assert.equal(lineBreakAction(mark, 'insertText'), 'insert');
  }
});

test('Esc, Tab and Shift+Tab go to the terminal, whatever the composer holds', () => {
  assert.deepEqual(composerKey(key('Escape'), linux), toTerminal(keySeq('esc')));
  assert.deepEqual(composerKey(key('Tab'), linux), toTerminal(keySeq('tab')));
  assert.deepEqual(composerKey(key('Tab', { shift: true }), linux), toTerminal(keySeq('shiftTab')));
});

test('over a free-text option, ↑ on the first line and ↓ on the last go to the terminal with text', () => {
  const answer = { ...linux, answer: true };
  assert.deepEqual(composerKey(key('ArrowUp'), answer), toTerminal(keySeq('up')));
  assert.deepEqual(composerKey(key('ArrowDown'), answer), toTerminal(keySeq('down')));
  // Off its line, they move the caret in the text.
  assert.deepEqual(composerKey(key('ArrowUp'), { ...answer, firstLine: false }), keep);
  assert.deepEqual(composerKey(key('ArrowDown'), { ...answer, lastLine: false }), keep);
  // On the other line they still go: ↓ on the first line of one line is on the last too.
  assert.deepEqual(composerKey(key('ArrowUp'), { ...answer, lastLine: false }), toTerminal(keySeq('up')));
  assert.deepEqual(composerKey(key('ArrowDown'), { ...answer, firstLine: false }), toTerminal(keySeq('down')));
  // A selection, Shift (which selects) or a held arrow stay in the composer.
  assert.deepEqual(composerKey(key('ArrowUp'), { ...answer, selection: true }), keep);
  assert.deepEqual(composerKey(key('ArrowDown', { shift: true }), answer), keep);
  assert.deepEqual(composerKey(key('ArrowUp', { repeat: true }), answer), keep);
  // With Ctrl or Alt, an arrow does over the option what it does over the box.
  for (const mods of [{ ctrl: true }, { alt: true }]) {
    assert.deepEqual(composerKey(key('ArrowUp', mods), answer), composerKey(key('ArrowUp', mods), linux));
  }
  // Over the box, ↑ and ↓ with text stay in the composer.
  assert.deepEqual(composerKey(key('ArrowUp'), linux), keep);
  assert.deepEqual(composerKey(key('ArrowDown'), linux), keep);
});

test('over a free-text option, Tab and Shift+Tab leave it with ↑ first: on an option holding text Claude Code\'s Tab does nothing', () => {
  for (const empty of [false, true]) {
    const answer = { ...linux, answer: true, empty };
    assert.deepEqual(composerKey(key('Tab'), answer), toTerminal(keySeq('up') + keySeq('tab')));
    assert.deepEqual(composerKey(key('Tab', { shift: true }), answer), toTerminal(keySeq('up') + keySeq('shiftTab')));
  }
  assert.deepEqual(composerKey(key('Tab'), linux), toTerminal(keySeq('tab')));
});

test('a held ↑, ↓ or Enter does not repeat into the terminal from an empty composer', () => {
  const empty = { ...linux, empty: true };
  for (const k of ['ArrowUp', 'ArrowDown', 'Enter']) {
    assert.deepEqual(composerKey(key(k, { repeat: true }), empty), keep, k);
  }
  assert.deepEqual(composerKey(key('Escape', { repeat: true }), empty), toTerminal(keySeq('esc')));
});

test('a held Backspace deletes the text in the composer, then goes on removing the attachments one by one', () => {
  assert.deepEqual(composerKey(key('Backspace', { repeat: true }), { ...linux, attachments: true }), keep);
  assert.deepEqual(composerKey(key('Backspace', { repeat: true }), { ...linux, empty: true, attachments: true }), { kind: 'remove' });
  assert.deepEqual(composerKey(key('Backspace', { repeat: true }), { ...linux, empty: true }), toTerminal(keySeq('backspace')));
});

test('Backspace from an empty composer removes the last attachment whole, and is a Backspace for the terminal without one', () => {
  assert.deepEqual(composerKey(key('Backspace'), { ...linux, empty: true, attachments: true }), { kind: 'remove' });
  assert.deepEqual(composerKey(key('Backspace'), { ...linux, empty: true }), toTerminal(keySeq('backspace')));
});

test("the machine's tmux prefix reaches the terminal, even when it is a key the composer keeps", () => {
  assert.deepEqual(composerKey(key('a', { ctrl: true }), { ...linux, prefix: '\x01' }), toTerminal('\x01'));
  assert.deepEqual(composerKey(key('a', { ctrl: true }), linux), keep);
  assert.deepEqual(composerKey(key(' ', { ctrl: true }), { ...linux, prefix: '\x00' }), toTerminal('\x00'));
  assert.deepEqual(composerKey(key(' ', { ctrl: true }), linux), keep);
});

test('ctrlSeq reads a Ctrl combination by its key position, as composerKey does', () => {
  assert.equal(ctrlSeq(key('b', { ctrl: true })), '\x02');
  assert.equal(ctrlSeq(key('и', { ctrl: true, code: 'KeyB' })), '\x02');
  assert.equal(ctrlSeq(key(' ', { ctrl: true })), '\x00');
  assert.equal(ctrlSeq(key('b')), null);
  assert.equal(ctrlSeq(key('b', { ctrl: true, alt: true })), null);
});

test('only Enter and Esc on their own end the hold after the tmux prefix', () => {
  assert.equal(endsPrefixHold('\r'), true);
  assert.equal(endsPrefixHold('\x1b'), true);
  // An arrow and an Alt+letter start with Esc too, and a letter goes into tmux's prompt.
  for (const d of ['\x1b[A', '\x1bb', 'a', 'trabajo', '\x7f']) assert.equal(endsPrefixHold(d), false, JSON.stringify(d));
});

test('↑, ↓ and Backspace go to the terminal only with the composer empty', () => {
  const empty = { ...linux, empty: true };
  assert.deepEqual(composerKey(key('ArrowUp'), empty), toTerminal(keySeq('up')));
  assert.deepEqual(composerKey(key('ArrowDown'), empty), toTerminal(keySeq('down')));
  assert.deepEqual(composerKey(key('Backspace'), empty), toTerminal(keySeq('backspace')));
  assert.deepEqual(composerKey(key('ArrowUp'), linux), keep);
  assert.deepEqual(composerKey(key('Backspace'), linux), keep);
  // Shift+↑ selects in the composer.
  assert.deepEqual(composerKey(key('ArrowUp', { shift: true }), empty), keep);
});

test('off a Mac, Ctrl+C and Ctrl+X copy and cut a selection, and reach the terminal without one', () => {
  assert.deepEqual(composerKey(key('c', { ctrl: true }), linux), toTerminal('\x03'));
  assert.deepEqual(composerKey(key('c', { ctrl: true }), { ...linux, selection: true }), keep);
  assert.deepEqual(composerKey(key('x', { ctrl: true }), linux), toTerminal('\x18'));
  assert.deepEqual(composerKey(key('x', { ctrl: true }), { ...linux, selection: true }), keep);
});

test('off a Mac, select all, paste, undo and redo stay in the composer; any other Ctrl+letter goes to the terminal', () => {
  for (const k of [key('a', { ctrl: true }), key('v', { ctrl: true }), key('v', { ctrl: true, shift: true }), key('z', { ctrl: true }), key('z', { ctrl: true, shift: true }), key('y', { ctrl: true })]) {
    assert.deepEqual(composerKey(k, linux), keep, k.key);
  }
  assert.deepEqual(composerKey(key('e', { ctrl: true }), linux), toTerminal('\x05'));
  assert.deepEqual(composerKey(key('o', { ctrl: true }), linux), toTerminal('\x0f'));
});

test('a Ctrl+letter is read by its key position, so a Cyrillic layout pastes with Ctrl+V too', () => {
  assert.deepEqual(composerKey(key('м', { ctrl: true, code: 'KeyV' }), linux), keep);
  assert.deepEqual(composerKey(key('с', { ctrl: true, code: 'KeyC' }), linux), toTerminal('\x03'));
});

test('on a Mac every Ctrl+letter goes to the terminal, Ctrl+V included, and Cmd shortcuts stay in the composer', () => {
  const mac = { ...linux, mac: true, selection: true };
  assert.deepEqual(composerKey(key('v', { ctrl: true }), mac), toTerminal('\x16'));
  assert.deepEqual(composerKey(key('c', { ctrl: true }), mac), toTerminal('\x03'));
  assert.deepEqual(composerKey(key('z', { ctrl: true }), mac), toTerminal('\x1a'));
  assert.deepEqual(composerKey(key('a', { ctrl: true }), mac), toTerminal('\x01'));
  assert.deepEqual(composerKey(key('c', { meta: true }), mac), keep);
  assert.deepEqual(composerKey(key('v', { meta: true }), mac), keep);
});

test('letters, digits and Alt combinations are written in the composer', () => {
  assert.deepEqual(composerKey(key('h'), linux), keep);
  assert.deepEqual(composerKey(key('7'), { ...linux, empty: true }), keep);
  assert.deepEqual(composerKey(key('n', { alt: true }), linux), keep);
});

test('no composer over a box drawn in a form the panel does not know', () => {
  assert.equal(composerShows({ ...claude, rows: ['┌────────────┐', '│ » hola     │', '└────────────┘'] }), null);
});

/** A pane the hub polled: Claude Code in `state`, out of copy mode unless the test says otherwise. */
const polled = (state: PaneState | null, command = 'claude', inMode = false) => ({ state, command, inMode });

test('a composer text to Claude Code working is sent with Enter when its empty box is on screen', () => {
  assert.equal(composerSubmits(true, polled('busy'), 'y añade un test', plainScreen('2.1.337-empty')), true);
  assert.equal(composerSubmits(true, polled('busy'), 'y añade un test', plainScreen('2.1.337-after-turn')), true);
});

test('Claude Code working with a menu on screen gets no Enter: a permission the kit has not marked yet takes the box\'s place', () => {
  assert.equal(composerSubmits(true, polled('busy'), 'y añade un test', plainScreen('2.1.337-permission')), false);
  assert.equal(composerSubmits(true, polled('busy'), 'y añade un test', plainScreen('2.1.337-question-single')), false);
});

test('Claude Code working under the owner\'s numbered message gets Enter: the message is no menu, the empty box is under it', () => {
  const sent = ['❯ 1. Revisa el login', '  2. Añade tests', '', '● Hecho.', '', '─'.repeat(40), '❯ ', '─'.repeat(40)];
  assert.equal(composerSubmits(true, polled('busy'), 'y el 3 también', sent), true);
});

test('Claude Code working without its box on screen gets no Enter', () => {
  assert.equal(composerSubmits(true, polled('busy'), 'y añade un test', ['⏺ Leyendo 3 ficheros…', '', '  esc to interrupt']), false);
  assert.equal(composerSubmits(true, polled('busy'), 'y añade un test', []), false);
});

test('Claude Code working gets no Enter in copy mode, for an empty text or a paste asked without Enter', () => {
  const box = plainScreen('2.1.337-empty');
  assert.equal(composerSubmits(true, polled('busy', 'claude', true), 'y añade un test', box), false);
  assert.equal(composerSubmits(true, polled('busy'), '   ', box), false);
  assert.equal(composerSubmits(false, polled('busy'), 'y añade un test', box), false);
});

test('a shell the kit marks as working gets no Enter, even with a box drawn on screen', () => {
  assert.equal(composerSubmits(true, polled('busy', 'zsh'), 'borra la carpeta build', plainScreen('2.1.337-empty')), false);
});

test('Claude Code waiting or finished gets Enter whatever the screen read, and a pane the hub does not know gets none', () => {
  for (const state of ['claude', 'done'] as const) assert.equal(composerSubmits(true, polled(state), 'revisa los tests', []), true, state);
  for (const state of ['question', 'attention', 'ssh', null] as const) assert.equal(composerSubmits(true, polled(state), 'revisa los tests', plainScreen('2.1.337-empty')), false, String(state));
  assert.equal(composerSubmits(true, null, 'revisa los tests', plainScreen('2.1.337-empty')), false);
});

test('a / typed into the empty composer cedes the box, with nothing to paste', () => {
  assert.deepEqual(menuCede('', '/', 1, false), { key: '/', text: '' });
});

test('an @ typed at the end of the composer, empty or after a space or a line break, cedes the box with the text before it', () => {
  assert.deepEqual(menuCede('', '@', 1, false), { key: '@', text: '' });
  assert.deepEqual(menuCede('revisa ', 'revisa @', 8, false), { key: '@', text: 'revisa ' });
  assert.deepEqual(menuCede('mira esto\n', 'mira esto\n@', 11, false), { key: '@', text: 'mira esto\n' });
});

test('with an attachment in the box a / does not cede, since Claude Code opens commands only at the start of its input, and an @ still does', () => {
  assert.equal(menuCede('', '/', 1, true), null);
  assert.deepEqual(menuCede('', '@', 1, true), { key: '@', text: '' });
  assert.deepEqual(menuCede('mira ', 'mira @', 6, true), { key: '@', text: 'mira ' });
});

test('a / after text is a path and an @ glued to a word is an address: neither cedes', () => {
  assert.equal(menuCede('mira ', 'mira /', 6, false), null);
  assert.equal(menuCede('mira src', 'mira src/', 9, false), null);
  assert.equal(menuCede('escribe a ana', 'escribe a ana@', 14, false), null);
});

test('an @ with text after the caret does not cede: Claude Code would get the rest after the menu', () => {
  assert.equal(menuCede('revisa y dime', 'revisa @y dime', 8, false), null);
  assert.equal(menuCede('', '@x', 1, false), null);
});

test('only one / or @ typed at the end cedes: a selection replaced by it, a paste, a deletion or another character do not', () => {
  assert.equal(menuCede('revisa todo\n', 'revisa @', 8, false), null, 'a selection replaced');
  assert.equal(menuCede('mira ', 'mira x @', 8, false), null, 'two characters at once');
  assert.equal(menuCede('revisa @ ', 'revisa @', 8, false), null, 'a deletion');
  assert.equal(menuCede('revisa ', 'revisa #', 8, false), null);
  assert.equal(menuCede('', '!', 1, false), null);
});

/** A composer ceding on a Linux computer, its textarea empty, on a machine with tmux's default prefix (Ctrl+B). */
const ceding = { empty: true, selection: false, mac: false, prefix: '\x02' };
const hold = (seq: string) => ({ kind: 'hold', seq });

test('while ceding, the keys the composer sends to Claude Code are held for after the key: Esc, Tab, Shift+Tab and a Ctrl+letter', () => {
  assert.deepEqual(cedeKey(key('Escape'), ceding), hold(keySeq('esc')));
  assert.deepEqual(cedeKey(key('Tab'), ceding), hold(keySeq('tab')));
  assert.deepEqual(cedeKey(key('Tab', { shift: true }), ceding), hold(keySeq('shiftTab')));
  assert.deepEqual(cedeKey(key('r', { ctrl: true }), { ...ceding, empty: false }), hold('\x12'));
});

test('while ceding, Enter is held as a return on a computer and a phone alike, and Shift+Enter is a new line of the letters', () => {
  assert.deepEqual(cedeKey(key('Enter'), ceding), hold('\r'));
  assert.deepEqual(cedeKey(key('Enter'), { ...ceding, empty: false }), hold('\r'));
  assert.deepEqual(cedeKey(key('Enter', { shift: true }), { ...ceding, empty: false }), keep);
});

test('while ceding, Backspace and the arrows are held with no letter typed, and edit the letters once there are some', () => {
  assert.deepEqual(cedeKey(key('Backspace'), ceding), hold(keySeq('backspace')));
  assert.deepEqual(cedeKey(key('ArrowDown'), ceding), hold(keySeq('down')));
  assert.deepEqual(cedeKey(key('Backspace'), { ...ceding, empty: false }), keep);
  assert.deepEqual(cedeKey(key('ArrowUp'), { ...ceding, empty: false }), keep);
});

test("while ceding, the tmux prefix still goes to the terminal at once, and letters and the editing Ctrl keys stay the textarea's", () => {
  assert.deepEqual(cedeKey(key('b', { ctrl: true }), ceding), toTerminal('\x02'));
  assert.deepEqual(cedeKey(key('s'), ceding), keep);
  assert.deepEqual(cedeKey(key('a', { ctrl: true }), { ...ceding, empty: false }), keep);
});

test('the keys held while ceding go between the letters at the lengths they were pressed at, in order', () => {
  assert.equal(cededKeys('src', [{ at: 3, seq: '\t' }]), 'src\t');
  assert.equal(cededKeys('srcx', [{ at: 0, seq: '\x1b' }, { at: 3, seq: '\t' }]), '\x1bsrc\tx');
  assert.equal(cededKeys('', [{ at: 0, seq: '\x7f' }, { at: 0, seq: '\r' }]), '\x7f\r');
});

test('a key held at a length the letters no longer reach goes at their end, never before an earlier key', () => {
  assert.equal(cededKeys('ab', [{ at: 5, seq: '\t' }]), 'ab\t');
  assert.equal(cededKeys('abc', [{ at: 2, seq: '\t' }, { at: 1, seq: '\r' }]), 'ab\t\rc');
});
