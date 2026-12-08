import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFile, execFileSync } from 'node:child_process';
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createHostFile, FileError, hashHostFile, saveHostFile, trashHostFile } from './files.js';
import type { HostMonitor } from './host.js';

/**
 * A host whose scripts run here under /bin/sh, with `home` as $HOME and stdin given to the
 * script. `bin`: the only folder on PATH (a machine without some tool); else this one's PATH.
 */
function ioHost(home: string, bin?: string): HostMonitor {
  const env = { PATH: bin ?? process.env.PATH, HOME: home };
  return {
    name: 'Prueba',
    exec: {
      shell: (script: string, _timeout?: number, stdin?: string | Buffer) =>
        new Promise<string>((ok, ko) => {
          const child = execFile('/bin/sh', ['-c', script], { encoding: 'utf8', env }, (e, out, err) => (e ? ko(new Error(err)) : ok(out)));
          child.stdin?.on('error', () => {});
          child.stdin?.end(stdin ?? '');
        }),
    },
  } as unknown as HostMonitor;
}

/** A temporary home with ~/shop holding a script, a README and a link to the README. */
function shopHome(): string {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'twb-write-')));
  mkdirSync(join(home, 'shop', 'scripts'), { recursive: true });
  writeFileSync(join(home, 'shop', 'scripts', 'deploy.sh'), '#!/bin/sh\necho hi\n');
  chmodSync(join(home, 'shop', 'scripts', 'deploy.sh'), 0o755);
  writeFileSync(join(home, 'shop', 'README.md'), '# Shop\n');
  symlinkSync(join(home, 'shop', 'README.md'), join(home, 'shop', 'LEEME.md'));
  return home;
}

const sha = (text: string) => createHash('sha256').update(text).digest('hex');

/** Only the tools the trash needs, `gio` left out: a Linux machine with no desktop. */
function binWithout(): string {
  const bin = mkdtempSync(join(tmpdir(), 'twb-bin-'));
  for (const tool of ['uname', 'mkdir', 'mv', 'date', 'rm', 'printf']) {
    const at = execFileSync('/bin/sh', ['-c', `command -v ${tool} || true`], { encoding: 'utf8' }).trim();
    if (at.startsWith('/')) symlinkSync(at, join(bin, tool));
  }
  return bin;
}

const status = (want: number) => (err: unknown) => err instanceof FileError && err.status === want;

test('a file read is known by the SHA-256 of its bytes', async () => {
  const home = shopHome();
  try {
    assert.equal(await hashHostFile(ioHost(home), join(home, 'shop', 'README.md')), sha('# Shop\n'));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('saving writes the text in place: the mode stays, and through a link the file it points to', async () => {
  const home = shopHome();
  try {
    const host = ioHost(home);
    const script = join(home, 'shop', 'scripts', 'deploy.sh');
    const version = await saveHostFile(host, script, '#!/bin/sh\necho bye\n', sha('#!/bin/sh\necho hi\n'));
    assert.equal(readFileSync(script, 'utf8'), '#!/bin/sh\necho bye\n');
    assert.equal(statSync(script).mode & 0o777, 0o755);
    assert.equal(version, sha('#!/bin/sh\necho bye\n'));
    await saveHostFile(host, join(home, 'shop', 'LEEME.md'), '# Tienda\n', sha('# Shop\n'));
    assert.ok(lstatSync(join(home, 'shop', 'LEEME.md')).isSymbolicLink());
    assert.equal(readFileSync(join(home, 'shop', 'README.md'), 'utf8'), '# Tienda\n');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('saving refuses a file changed since it was read, unless forced', async () => {
  const home = shopHome();
  try {
    const host = ioHost(home);
    const readme = join(home, 'shop', 'README.md');
    // Claude wrote it after the tab read «# Shop».
    writeFileSync(readme, '# Shop de Claude\n');
    await assert.rejects(saveHostFile(host, readme, '# Mío\n', sha('# Shop\n')), status(409));
    assert.equal(readFileSync(readme, 'utf8'), '# Shop de Claude\n');
    await saveHostFile(host, readme, '# Mío\n', null);
    assert.equal(readFileSync(readme, 'utf8'), '# Mío\n');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('saving a file without permission to write it says so and writes nothing', async (t) => {
  if (process.getuid?.() === 0) return t.skip('root writes any file');
  const home = shopHome();
  const readme = join(home, 'shop', 'README.md');
  chmodSync(readme, 0o444);
  try {
    await assert.rejects(saveHostFile(ioHost(home), readme, '# Mío\n', sha('# Shop\n')), status(403));
    assert.equal(readFileSync(readme, 'utf8'), '# Shop\n');
    await assert.rejects(saveHostFile(ioHost(home), join(home, 'shop', 'missing.md'), 'x', null), status(404));
  } finally {
    chmodSync(readme, 0o644);
    rmSync(home, { recursive: true, force: true });
  }
});

test('a new file is created empty, with the folders its name gives', async () => {
  const home = shopHome();
  try {
    const path = await createHostFile(ioHost(home), '~/shop', 'docs/notes/ideas.md');
    assert.equal(path, join(home, 'shop', 'docs', 'notes', 'ideas.md'));
    assert.equal(readFileSync(path, 'utf8'), '');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('a new file whose name exists is refused, and the file keeps its content', async () => {
  const home = shopHome();
  try {
    await assert.rejects(createHostFile(ioHost(home), '~/shop', 'README.md'), status(409));
    assert.equal(readFileSync(join(home, 'shop', 'README.md'), 'utf8'), '# Shop\n');
    await assert.rejects(createHostFile(ioHost(home), '~/shop/missing', 'a.md'), status(404));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('on Linux without gio, a file goes to the desktop trash by hand, with its note', async () => {
  const home = shopHome();
  const bin = binWithout();
  try {
    const host = ioHost(home, bin);
    const notes = join(home, 'shop', 'notas del día.txt');
    writeFileSync(notes, 'uno');
    await trashHostFile(host, notes);
    const trash = join(home, '.local', 'share', 'Trash');
    assert.equal(existsSync(notes), false);
    assert.equal(readFileSync(join(trash, 'files', 'notas del día.txt'), 'utf8'), 'uno');
    const info = readFileSync(join(trash, 'info', 'notas del día.txt.trashinfo'), 'utf8');
    assert.match(info, /^\[Trash Info\]\nPath=.*\/shop\/notas%20del%20d%C3%ADa\.txt\nDeletionDate=\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\n$/);
    // A second file of the same name does not overwrite the first.
    writeFileSync(notes, 'dos');
    await trashHostFile(host, notes);
    const kept = readdirSync(join(trash, 'files')).sort();
    assert.equal(kept.length, 2);
    assert.deepEqual(kept.map((n) => readFileSync(join(trash, 'files', n), 'utf8')).sort(), ['dos', 'uno']);
    assert.deepEqual(readdirSync(join(trash, 'info')).sort(), kept.map((n) => `${n}.trashinfo`).sort());
  } finally {
    rmSync(home, { recursive: true, force: true });
    rmSync(bin, { recursive: true, force: true });
  }
});

test('a folder never goes to the trash', async () => {
  const home = shopHome();
  try {
    await assert.rejects(trashHostFile(ioHost(home, binWithout()), join(home, 'shop', 'scripts')), status(400));
    assert.ok(existsSync(join(home, 'shop', 'scripts', 'deploy.sh')));
    await assert.rejects(trashHostFile(ioHost(home), join(home, 'shop', 'missing.txt')), status(404));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
