import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newFileName, textForm, trashInfoPath, withForm } from '../../shared/files-edit.js';

test('a new file name is a path inside the folder: relative, with no .. part', () => {
  assert.deepEqual(newFileName('ideas.md'), { name: 'ideas.md' });
  assert.deepEqual(newFileName('docs/notes/ideas.md'), { name: 'docs/notes/ideas.md' });
  // ./ and repeated or trailing spaces around it are tidied, not refused.
  assert.deepEqual(newFileName('  ./a//b.md '), { name: 'a/b.md' });
  for (const bad of ['', '   ', '/etc/hosts', '~/x.md', '../secret.txt', 'docs/../../x', 'docs/', '.', 'a/./..']) {
    assert.ok('error' in newFileName(bad), `refused: ${JSON.stringify(bad)}`);
  }
});

test('the trash note writes the path percent-encoded, keeping its slashes', () => {
  assert.equal(trashInfoPath('/home/ana/notes.txt'), '/home/ana/notes.txt');
  assert.equal(trashInfoPath('/home/ana/mis notas/Año 1%.md'), '/home/ana/mis%20notas/A%C3%B1o%201%25.md');
});

test('a text tells its one line ending and its byte order mark, and gets them back', () => {
  const crlf = textForm('\uFEFFa\r\nb\r\n');
  assert.deepEqual(crlf, { eol: '\r\n', bom: true, body: 'a\r\nb\r\n' });
  assert.equal(withForm('a\r\nb\r\nc', { eol: '\r\n', bom: true }), '\uFEFFa\r\nb\r\nc');
  assert.deepEqual(textForm('a\nb\n'), { eol: '\n', bom: false, body: 'a\nb\n' });
  assert.deepEqual(textForm('a\rb\r'), { eol: '\r', bom: false, body: 'a\rb\r' });
  // A text with no line ending at all takes \n for the lines the owner adds.
  assert.deepEqual(textForm('one line'), { eol: '\n', bom: false, body: 'one line' });
  assert.deepEqual(textForm(''), { eol: '\n', bom: false, body: '' });
  assert.equal(withForm('x\ny', { eol: '\n', bom: false }), 'x\ny');
  // Lines pasted from elsewhere end like the file's own.
  assert.equal(withForm('a\nb\r\nc\rd\n', { eol: '\r\n', bom: false }), 'a\r\nb\r\nc\r\nd\r\n');
  assert.equal(withForm('a\r\nb\n', { eol: '\r', bom: false }), 'a\rb\r');
  // Lines that end in more than one way cannot keep their endings through an editor.
  for (const mixed of ['a\r\nb\n', 'a\nb\r', 'a\r\nb\rc', '\uFEFFa\nb\r\n']) assert.equal(textForm(mixed).eol, null, JSON.stringify(mixed));
});
