import assert from 'node:assert/strict';
import { test } from 'node:test';
import { composerHides, composerKey, composerRecheckMs, composerShows, composerSubmits, composerYields, tappableMenu, ctrlSeq, endsPrefixHold, findInputBox, markerLayout, markerView, UPLOAD_DIR, uploadedName, uploadName } from '../../shared/composer.js';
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

test("each marker is drawn with its file type's icon: an image, a pasted text as a file, an upload by its name", () => {
  assert.deepEqual(markerView('[Image #1]'), { type: 'image', label: '[Image #1]' });
  assert.deepEqual(markerView('[Pasted text #1 +50 lines]'), { type: 'file', label: '[Pasted text #1 +50 lines]' });
  const shot = `${UPLOAD_DIR}/20261017-190512-3fa2-captura.png`;
  assert.deepEqual(markerView(shot), { type: 'image', label: 'captura.png', path: shot });
  const pdf = `${UPLOAD_DIR}/20261206-120000-cd34-informe.pdf`;
  assert.deepEqual(markerView(pdf), { type: 'pdf', label: 'informe.pdf', path: pdf });
});

test("the markers take their icon's two columns, their label and a space each, on the text's row while they leave room", () => {
  const shot = `${UPLOAD_DIR}/20261017-190512-3fa2-captura.png`;
  // [Image #1] is 10 columns and captura.png 11: (2 + 10 + 1) + (2 + 11 + 1).
  assert.deepEqual(markerLayout(['[Image #1]', shot], 45), { cols: 27, ownRow: false });
  assert.deepEqual(markerLayout([], 45), { cols: 0, ownRow: false });
});

test('markers that take the whole row of the text area or more get a row of their own', () => {
  const four = ['[Image #1]', '[Image #2]', '[Image #3]', '[Image #4]'];
  assert.deepEqual(markerLayout(four, 45), { cols: 52, ownRow: true });
  assert.deepEqual(markerLayout(four, 52), { cols: 52, ownRow: true });
  assert.deepEqual(markerLayout(four, 53), { cols: 52, ownRow: false });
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
const claude = { enabled: true, pane: { command: 'claude', inMode: false }, scrolledBack: false, fits: true, sending: false };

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
    markers: [],
    text: '',
    answer: { multi: false, question: '¿Cuál es tu color favorito?' },
  });
  assert.deepEqual(composerShows({ ...claude, rows: screen('2.1.337-question-multi-free-empty') }), {
    top: 23,
    height: 1,
    left: 9,
    right: 0,
    markers: [],
    text: '',
    answer: { multi: true, question: '¿Qué frutas te gustan?' },
  });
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
const linux = { empty: false, selection: false, mac: false, touch: false, prefix: '\x02' };
const toTerminal = (seq: string) => ({ kind: 'terminal', seq });
const keep = { kind: 'keep' };

test('Enter sends, Alt+Enter pastes without Enter, Shift+Enter is a new line of the composer', () => {
  assert.deepEqual(composerKey(key('Enter'), linux), { kind: 'send' });
  assert.deepEqual(composerKey(key('Enter', { alt: true }), linux), { kind: 'paste' });
  assert.deepEqual(composerKey(key('Enter', { shift: true }), linux), keep);
});

test('Enter with the composer empty presses Enter in the terminal, so the attachments in the box go alone', () => {
  assert.deepEqual(composerKey(key('Enter'), { ...linux, empty: true }), toTerminal('\r'));
  assert.deepEqual(composerKey(key('Enter', { shift: true }), { ...linux, empty: true }), keep);
  assert.deepEqual(composerKey(key('Enter'), { ...linux, empty: true, touch: true }), keep);
});

test('an Enter that ends a composition of the keyboard sends nothing', () => {
  assert.deepEqual(composerKey(key('Enter', { composing: true }), linux), keep);
});

test('on a touch device Enter is a new line: the send button inside the composer sends', () => {
  assert.deepEqual(composerKey(key('Enter'), { ...linux, touch: true }), keep);
});

test('Esc, Tab and Shift+Tab go to the terminal, whatever the composer holds', () => {
  assert.deepEqual(composerKey(key('Escape'), linux), toTerminal(keySeq('esc')));
  assert.deepEqual(composerKey(key('Tab'), linux), toTerminal(keySeq('tab')));
  assert.deepEqual(composerKey(key('Tab', { shift: true }), linux), toTerminal(keySeq('shiftTab')));
});

test('a held ↑, ↓ or Enter does not repeat into the terminal from an empty composer', () => {
  const empty = { ...linux, empty: true };
  for (const k of ['ArrowUp', 'ArrowDown', 'Enter']) {
    assert.deepEqual(composerKey(key(k, { repeat: true }), empty), keep, k);
  }
  assert.deepEqual(composerKey(key('Escape', { repeat: true }), empty), toTerminal(keySeq('esc')));
});

test('a held Backspace deletes the text in the composer, then repeats into the terminal to delete the attachments', () => {
  assert.deepEqual(composerKey(key('Backspace', { repeat: true }), linux), keep);
  assert.deepEqual(composerKey(key('Backspace', { repeat: true }), { ...linux, empty: true }), toTerminal(keySeq('backspace')));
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
