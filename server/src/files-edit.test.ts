import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newFileName, trashInfoPath } from '../../shared/files-edit.js';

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
