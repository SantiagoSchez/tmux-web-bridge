import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileTarget, findPaths, findPathsInRows, hyperlinkTarget } from '../../shared/paths.js';
import { execFile, execFileSync, spawn } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { GitChanges } from '../../shared/types.js';
import { FileError, findInReposScript, gitChanges, gitStat, listHostDir, listProjectFiles, parseRange, resolvePath, revealHostFile, statHostFile, streamHostFile } from './files.js';
import type { HostMonitor } from './host.js';

const paths = (line: string) => findPaths(line).map((h) => (h.line ? `${h.path}:${h.line}` : h.path));

test('paths Claude Code prints become links, with their line', () => {
  assert.deepEqual(paths('● Update(server/src/tasks.ts)'), ['server/src/tasks.ts']);
  assert.deepEqual(paths('  ⎿  Read web/src/components/Dialogs.tsx (612 lines)'), ['web/src/components/Dialogs.tsx']);
  assert.deepEqual(paths('Mira `server/src/index.ts:42` y README.md.'), ['server/src/index.ts:42', 'README.md']);
  assert.deepEqual(paths('Guardé /tmp/captura.png y ~/notas/plan.md'), ['/tmp/captura.png', '~/notas/plan.md']);
  assert.deepEqual(paths('en ./scripts/test-kit-update.sh:10:3'), ['./scripts/test-kit-update.sh:10']);
  assert.deepEqual(paths('el binario /usr/local/bin/claude'), ['/usr/local/bin/claude']);
  assert.deepEqual(paths('Grabado en docs/videos/demo.mp4 y voz.m4a'), ['docs/videos/demo.mp4', 'voz.m4a']);
});

test('URLs, versions, numbers and loose words are not paths', () => {
  assert.deepEqual(paths('https://github.com/x/y/blob/main/README.md'), []);
  assert.deepEqual(paths('Claude Code 2.1.322 y v1.17.1, el 12/11, y/o e.g.'), []);
  assert.deepEqual(paths('server/src y //comentario'), []);
});

const folders = (line: string) => findPaths(line).filter((h) => h.dir).map((h) => h.path);

test('a path that ends with a slash is a folder, before a colon or a stop too', () => {
  assert.deepEqual(folders('Están en ~/Downloads/tests/render-crf20/:'), ['~/Downloads/tests/render-crf20/']);
  assert.deepEqual(folders('- fotogramas/: las parejas de fotogramas.'), ['fotogramas/']);
  assert.deepEqual(folders('Mira docs/. y /var/log/, luego ./build/'), ['docs/', '/var/log/', './build/']);
  // Files are not folders.
  assert.deepEqual(findPaths('README.md y src/a.ts:3').map((h) => h.dir), [false, false]);
});

test('the root, the home folder alone, one letter and URLs are not folders', () => {
  assert.deepEqual(paths('cd / y cd ~/ y a/ y https://example.com/docs/ y y/o/'), []);
});

test('a hyperlink to a file of the machine gives its path; a web one gives nothing', () => {
  assert.equal(fileTarget('https://example.com/docs'), null);
  assert.equal(fileTarget('mailto:me@example.com'), null);
  assert.deepEqual(fileTarget('file:///home/me/a%20b.png'), { path: '/home/me/a b.png', dir: false });
  assert.deepEqual(fileTarget('file://box/x/y.md'), { path: '/x/y.md', dir: false });
  assert.deepEqual(fileTarget('/abs/f.md'), { path: '/abs/f.md', dir: false });
  assert.deepEqual(fileTarget('~/f.md'), { path: '~/f.md', dir: false });
  assert.deepEqual(fileTarget('docs/f.md'), { path: 'docs/f.md', dir: false });
  assert.deepEqual(fileTarget('src/x.ts:42'), { path: 'src/x.ts', line: 42, dir: false });
  assert.deepEqual(fileTarget('src/x.ts#L42'), { path: 'src/x.ts', line: 42, dir: false });
  assert.deepEqual(fileTarget('/home/me/frames/'), { path: '/home/me/frames/', dir: true });
  // Markdown writes spaces and accents percent-encoded; a stray % stays as it is.
  assert.deepEqual(fileTarget('/home/me/V%C3%ADdeos/a%20b.md'), { path: '/home/me/Vídeos/a b.md', dir: false });
  assert.deepEqual(fileTarget('/tmp/100%.txt'), { path: '/tmp/100%.txt', dir: false });
  // A name with a line is not a scheme.
  assert.deepEqual(fileTarget('notes.md:3'), { path: 'notes.md', line: 3, dir: false });
  assert.equal(fileTarget(''), null);
});

test('a hyperlink to a heading of a file, or with a query, gives the file', () => {
  assert.deepEqual(fileTarget('/abs/README.md#instalacion'), { path: '/abs/README.md', dir: false });
  assert.deepEqual(fileTarget('docs/plan.md#2-setup'), { path: 'docs/plan.md', dir: false });
  assert.deepEqual(fileTarget('file:///abs/a.md?x=1'), { path: '/abs/a.md', dir: false });
  // A # that is part of the name stays.
  assert.deepEqual(fileTarget('/abs/issue#12.md'), { path: '/abs/issue#12.md', dir: false });
});

test('a hyperlink opens a file, a folder or a web page, and nothing for any other scheme', () => {
  assert.deepEqual(hyperlinkTarget('https://example.com/docs'), { kind: 'web', url: 'https://example.com/docs' });
  assert.deepEqual(hyperlinkTarget('HTTP://example.com'), { kind: 'web', url: 'HTTP://example.com' });
  assert.deepEqual(hyperlinkTarget('/abs/f.md:7'), { kind: 'file', path: '/abs/f.md', line: 7 });
  assert.deepEqual(hyperlinkTarget('docs/f.md'), { kind: 'file', path: 'docs/f.md' });
  assert.deepEqual(hyperlinkTarget('file:///home/me/frames/'), { kind: 'dir', path: '/home/me/frames/' });
  for (const uri of ['javascript:alert(1)', ' JAVASCRIPT:x', 'data:text/html,<b>x</b>', 'vbscript:x', 'mailto:a@b', 'ssh://box', ''])
    assert.equal(hyperlinkTarget(uri), null, uri);
});

test('the start and end of a link are those of the path in the line', () => {
  const line = 'x (web/a.ts:7), y';
  const [hit] = findPaths(line);
  assert.equal(line.slice(hit.start, hit.end), 'web/a.ts:7');
});

test('relative paths go from the pane folder; absolute and ~/ ones stay', () => {
  assert.equal(resolvePath('src/a.ts:12', '/home/u/twb'), '/home/u/twb/src/a.ts');
  assert.equal(resolvePath('../b.md', '/home/u/twb'), '/home/u/b.md');
  assert.equal(resolvePath('/etc/hosts', '/x'), '/etc/hosts');
  assert.equal(resolvePath('~/n.md', '/x'), '~/n.md');
  assert.throws(() => resolvePath('a.ts', ''), /carpeta/);
});

test('a name the pane folders lack is found in their repo: the one changed last', async () => {
  if (process.platform !== 'linux') return;
  const dir = mkdtempSync(join(tmpdir(), 'twb-files-'));
  try {
    const git = (...args: string[]) => execFileSync('git', ['-C', dir, ...args], { stdio: 'ignore' });
    git('init', '-q');
    mkdirSync(join(dir, 'a', 'docs'), { recursive: true });
    mkdirSync(join(dir, 'b'), { recursive: true });
    mkdirSync(join(dir, 'node_modules', 'x'), { recursive: true });
    writeFileSync(join(dir, '.gitignore'), 'node_modules\n');
    writeFileSync(join(dir, 'a', 'docs', 'plan.md'), 'old');
    writeFileSync(join(dir, 'b', 'plan.md'), 'newer');
    writeFileSync(join(dir, 'node_modules', 'x', 'plan.md'), 'ignored, and newest');
    utimesSync(join(dir, 'a', 'docs', 'plan.md'), new Date(1e12), new Date(1e12));
    git('add', 'a');
    const host = {
      name: 'test',
      exec: {
        shell: (script: string) =>
          new Promise<string>((ok, ko) => execFile('/bin/sh', ['-c', script], { encoding: 'utf8' }, (e, out, err) => (e ? ko(new Error(err)) : ok(out)))),
      },
    } as unknown as HostMonitor;
    const stat = (raw: string, folder = join(dir, 'b')) => statHostFile(host, [resolvePath(raw, folder)], findInReposScript(raw, [folder]));

    // In the pane's folder: that one, without looking further.
    assert.deepEqual(await stat('plan.md', join(dir, 'a', 'docs')), { path: join(dir, 'a', 'docs', 'plan.md'), size: 3 });
    // Elsewhere in the repo: the one changed last (untracked too), never an ignored one.
    assert.deepEqual(await stat('plan.md', dir), { path: join(dir, 'b', 'plan.md'), size: 5 });
    assert.deepEqual(await stat('docs/plan.md:4', join(dir, 'b')), { path: join(dir, 'a', 'docs', 'plan.md'), size: 3 });
    await assert.rejects(stat('nada.md'), /No existe/);
    assert.equal(findInReposScript('../plan.md', [dir]), null);
    assert.equal(findInReposScript('/etc/hosts', [dir]), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a Range header asks for a piece of a file: from a byte, between two, or its last ones', () => {
  assert.deepEqual(parseRange('bytes=0-', 1000), { start: 0, length: 1000 });
  assert.deepEqual(parseRange('bytes=100-199', 1000), { start: 100, length: 100 });
  assert.deepEqual(parseRange('bytes=900-5000', 1000), { start: 900, length: 100 });
  assert.deepEqual(parseRange('bytes=-300', 1000), { start: 700, length: 300 });
  assert.deepEqual(parseRange('bytes=-5000', 1000), { start: 0, length: 1000 });
  // Past the end (or backwards): nothing to send.
  assert.equal(parseRange('bytes=1000-', 1000), 'unsatisfiable');
  assert.equal(parseRange('bytes=5-2', 1000), 'unsatisfiable');
  assert.equal(parseRange('bytes=-0', 1000), 'unsatisfiable');
  // None, several pieces or another unit: the whole file.
  assert.equal(parseRange(undefined, 1000), null);
  assert.equal(parseRange('bytes=0-1,5-9', 1000), null);
  assert.equal(parseRange('lines=0-1', 1000), null);
  assert.equal(parseRange('bytes=a-b', 1000), null);
});

test('a file is read whole, only its beginning, or only a piece of it', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'twb-files-'));
  try {
    const path = join(dir, "it's a clip.mp4");
    writeFileSync(path, '0123456789');
    const host = { exec: { spawnShell: (script: string) => spawn('/bin/sh', ['-c', script]) } } as unknown as HostMonitor;
    const read = async (piece?: Parameters<typeof streamHostFile>[2]) => {
      const chunks: Buffer[] = [];
      for await (const c of streamHostFile(host, path, piece).stdout!) chunks.push(c as Buffer);
      return Buffer.concat(chunks).toString();
    };
    assert.equal(await read(), '0123456789');
    assert.equal(await read({ start: 0, length: 4 }), '0123');
    assert.equal(await read({ start: 3, length: 4 }), '3456');
    assert.equal(await read({ start: 7, length: 3 }), '789');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------- a folder, for the explorer

/** A host whose scripts run here under /bin/sh, with `home` as $HOME and `path` first on PATH. */
function shHost(home: string, path = ''): HostMonitor {
  const env = { PATH: path ? `${path}:${process.env.PATH}` : process.env.PATH, HOME: home };
  return {
    name: 'Prueba',
    exec: {
      shell: (script: string) =>
        new Promise<string>((ok, ko) => execFile('/bin/sh', ['-c', script], { encoding: 'utf8', env }, (e, out, err) => (e ? ko(new Error(err)) : ok(out)))),
    },
  } as unknown as HostMonitor;
}

/** A temporary home with ~/videos: folders (a link to one, a hidden one) and files of known sizes. */
function videosHome(): string {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'twb-home-')));
  const v = join(home, 'videos');
  for (const d of ['frames', '.cache', 'Álbum']) mkdirSync(join(v, d), { recursive: true });
  writeFileSync(join(v, 'actual.mp4'), '0123456789');
  writeFileSync(join(v, 'INDICE.md'), 'abc');
  writeFileSync(join(v, '.env'), 'x');
  writeFileSync(join(v, 'con espacio.txt'), 'ab');
  symlinkSync(join(v, 'frames'), join(v, 'enlace'));
  symlinkSync(join(v, 'INDICE.md'), join(v, 'atajo.md'));
  return home;
}

const VIDEOS = {
  path: '~/videos',
  parent: '~',
  dirs: ['.cache', 'Álbum', 'enlace', 'frames'],
  files: [
    { name: '.env', size: 1 },
    { name: 'actual.mp4', size: 10 },
    { name: 'atajo.md', size: 3 },
    { name: 'con espacio.txt', size: 2 },
    { name: 'INDICE.md', size: 3 },
  ],
};

test('a folder lists its folders, then its files with their size, in name order', async () => {
  const home = videosHome();
  try {
    const host = shHost(home);
    assert.deepEqual(await listHostDir(host, ['~/videos/'], '~/videos/'), VIDEOS);
    const top = await listHostDir(host, ['~'], '~');
    assert.equal(top.path, '~');
    assert.equal(top.parent, home.replace(/\/[^/]*$/, '') || '/');
    assert.deepEqual(top.dirs, ['videos']);
    assert.equal((await listHostDir(host, ['/'], '/')).parent, null);
    await assert.rejects(listHostDir(host, ['~/no-existe'], '~/no-existe'), /No existe la carpeta ~\/no-existe en Prueba/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('of the folders a relative path may be in, the first that is a folder is listed', async () => {
  const home = videosHome();
  try {
    const host = shHost(home);
    const l = await listHostDir(host, [join(home, 'nada'), join(home, 'videos', 'INDICE.md'), join(home, 'videos', 'frames'), join(home, 'videos')], 'frames');
    assert.equal(l.path, '~/videos/frames');
    await assert.rejects(listHostDir(host, [join(home, 'nada')], 'nada/'), /No existe la carpeta nada\/ en Prueba/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('a folder of thousands of files is listed at once: the first 2000 by name, and how many are left out', async () => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'twb-home-')));
  const bin = mkdtempSync(join(tmpdir(), 'twb-bin-'));
  try {
    for (const [name, count] of [['small', 2000], ['frames', 20_000]] as const) {
      mkdirSync(join(home, name));
      for (let i = 1; i <= count; i++) writeFileSync(join(home, name, `f${String(i).padStart(5, '0')}.png`), 'x'.repeat(i % 7));
    }
    // The real stat, noting on one line per call how many file names it was given.
    const real = execFileSync('/bin/sh', ['-c', 'command -v stat'], { encoding: 'utf8' }).trim();
    const log = join(bin, 'calls');
    writeFileSync(
      join(bin, 'stat'),
      `#!/bin/sh\nn=0; for a; do case "$a" in *.png) n=$((n+1));; esac; done\necho "$n" >> "${log}"\nexec "${real}" "$@"\n`,
      { mode: 0o755 },
    );
    const host = shHost(home, bin);
    const timed = async (path: string) => {
      const started = process.hrtime.bigint();
      const l = await listHostDir(host, [path], path);
      return { l, took: Number(process.hrtime.bigint() - started) };
    };
    const small = await timed('~/small');
    writeFileSync(log, '');
    const { l, took } = await timed('~/frames');

    assert.equal(l.files.length, 2000);
    assert.deepEqual(l.files[0], { name: 'f00001.png', size: 1 });
    assert.deepEqual(l.files[1999], { name: 'f02000.png', size: 2000 % 7 });
    assert.equal(l.left, 18_000);
    // A few stat calls, naming only the files kept: never one per file, nor the 18 000 left out.
    const calls = readFileSync(log, 'utf8').trim().split('\n').map(Number);
    assert.ok(calls.length <= 5, `${calls.length} calls to stat`);
    assert.equal(calls.reduce((a, b) => a + b, 0), 2000);
    // Linear in the folder's size: ten times the files is far from a hundred times the cost.
    assert.ok(took < 40 * small.took, `20 000 files cost ${(took / small.took).toFixed(1)} times 2000`);
  } finally {
    rmSync(home, { recursive: true, force: true });
    rmSync(bin, { recursive: true, force: true });
  }
});

test('a folder with more than 2000 folders lists the first 2000 by name and counts the rest', async () => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'twb-home-')));
  try {
    for (let i = 1; i <= 2001; i++) mkdirSync(join(home, 'many', `d${String(i).padStart(4, '0')}`), { recursive: true });
    writeFileSync(join(home, 'many', 'notes.md'), 'ab');
    const l = await listHostDir(shHost(home), ['~/many'], '~/many');
    assert.equal(l.dirs.length, 2000);
    assert.equal(l.dirs[1999], 'd2000');
    assert.deepEqual(l.files, [{ name: 'notes.md', size: 2 }]);
    assert.equal(l.left, 1);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('on a machine with BSD stat (macOS) the sizes come from its own options', async () => {
  const home = videosHome();
  const bin = mkdtempSync(join(tmpdir(), 'twb-bin-'));
  try {
    // A stat that refuses GNU's -c and answers BSD's -f '%z %N' (through the real one), noting it was asked so.
    const real = execFileSync('/bin/sh', ['-c', 'command -v stat'], { encoding: 'utf8' }).trim();
    writeFileSync(
      join(bin, 'stat'),
      `#!/bin/sh\nfor a; do [ "$a" = -c ] && exit 1; done\n[ "$1" = -L ] && [ "$2" = -f ] && [ "$3" = '%z %N' ] || exit 2\nshift 3\n: > "${bin}/bsd"\nexec "${real}" -L -c '%s %n' "$@"\n`,
      { mode: 0o755 },
    );
    assert.deepEqual(await listHostDir(shHost(home, bin), ['~/videos'], '~/videos'), VIDEOS);
    assert.ok(existsSync(join(bin, 'bsd')), 'the BSD form was used');
  } finally {
    rmSync(home, { recursive: true, force: true });
    rmSync(bin, { recursive: true, force: true });
  }
});

/**
 * A temporary home with ~/shop, a git repository whose .gitignore ignores `node_modules/`
 * (folders only), `dist` and `*.log`, and ~/notes, a folder outside any repository. git runs
 * with the test host's environment, `{ PATH, HOME }`, which drops every inherited GIT_* variable.
 */
function shopHome(): string {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'twb-home-')));
  const shop = join(home, 'shop');
  for (const d of ['node_modules/left-pad', 'dist', 'src', 'server']) mkdirSync(join(shop, d), { recursive: true });
  writeFileSync(join(shop, '.gitignore'), 'node_modules/\ndist\n*.log\n');
  writeFileSync(join(shop, '.env'), 'x');
  writeFileSync(join(shop, 'package.json'), '{}');
  writeFileSync(join(shop, 'server', 'server.ts'), '');
  writeFileSync(join(shop, 'server', 'debug.log'), '');
  // A link to a folder, which the listing gives as a folder: git must still answer for the rest.
  symlinkSync(join(shop, 'src'), join(shop, 'lib'));
  execFileSync('git', ['-C', shop, 'init', '-q'], { env: { PATH: process.env.PATH, HOME: home }, stdio: 'pipe' });
  mkdirSync(join(home, 'notes', 'drafts'), { recursive: true });
  writeFileSync(join(home, 'notes', 'todo.md'), '');
  return home;
}

test('a folder of a git repository says which of its entries git ignores', async () => {
  const home = shopHome();
  try {
    const host = shHost(home);
    const top = await listHostDir(host, ['~/shop'], '~/shop');
    assert.deepEqual(top.dirs, ['.git', 'dist', 'lib', 'node_modules', 'server', 'src']);
    assert.deepEqual(top.ignored, ['dist', 'node_modules']);
    assert.deepEqual((await listHostDir(host, ['~/shop/server'], '~/shop/server')).ignored, ['debug.log']);
    // Nothing ignored in a folder of the repository: an empty list, not a missing one.
    assert.deepEqual((await listHostDir(host, ['~/shop/src'], '~/shop/src')).ignored, []);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('a folder the machine\'s user cannot open is refused as such, not as missing', async () => {
  // root opens any folder: nothing to check.
  if (process.getuid?.() === 0) return;
  const home = shopHome();
  const locked = join(home, 'shop', 'private');
  mkdirSync(locked);
  chmodSync(locked, 0);
  try {
    const err = await listHostDir(shHost(home), ['~/shop/private'], '~/shop/private').then(
      () => null,
      (e: unknown) => e,
    );
    assert.ok(err instanceof FileError);
    assert.equal(err.status, 403);
    assert.match(err.message, /No tienes permiso para abrir la carpeta ~\/shop\/private en Prueba/);
  } finally {
    chmodSync(locked, 0o755);
    rmSync(home, { recursive: true, force: true });
  }
});

test('a folder outside any repository says nothing of ignored entries', async () => {
  const home = shopHome();
  try {
    const l = await listHostDir(shHost(home), ['~/notes'], '~/notes');
    assert.deepEqual(l.dirs, ['drafts']);
    assert.equal('ignored' in l, false);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('a machine without git lists a repository\'s folder as before, with no ignored entries', async () => {
  const home = shopHome();
  // Only the tools the listing needs, git left out.
  const bin = mkdtempSync(join(tmpdir(), 'twb-bin-'));
  try {
    for (const tool of ['find', 'grep', 'sort', 'head', 'wc', 'awk', 'stat', 'tr', 'xargs', 'cut']) {
      symlinkSync(execFileSync('/bin/sh', ['-c', `command -v ${tool}`], { encoding: 'utf8' }).trim(), join(bin, tool));
    }
    const host = {
      name: 'Prueba',
      exec: {
        shell: (script: string) =>
          new Promise<string>((ok, ko) => execFile('/bin/sh', ['-c', script], { encoding: 'utf8', env: { PATH: bin, HOME: home } }, (e, out, err) => (e ? ko(new Error(err)) : ok(out)))),
      },
    } as unknown as HostMonitor;
    const l = await listHostDir(host, ['~/shop'], '~/shop');
    assert.deepEqual(l.dirs, ['.git', 'dist', 'lib', 'node_modules', 'server', 'src']);
    assert.deepEqual(l.files, [
      { name: '.env', size: 1 },
      { name: '.gitignore', size: 25 },
      { name: 'package.json', size: 2 },
    ]);
    assert.equal('ignored' in l, false);
  } finally {
    rmSync(home, { recursive: true, force: true });
    rmSync(bin, { recursive: true, force: true });
  }
});

test('a folder asked for as a file is refused, saying where the folder is', async () => {
  const home = videosHome();
  try {
    const err = await statHostFile(shHost(home), [join(home, 'nada'), '~/videos']).then(
      () => assert.fail('a folder is not a file'),
      (e: unknown) => e,
    );
    assert.ok(err instanceof FileError);
    assert.equal(err.status, 409);
    assert.equal(err.dir, join(home, 'videos'));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------- «Abrir carpeta»

/**
 * A folder of fake tools for revealing a file: `uname` says `os`, and each of the others
 * named in `tools` writes its arguments (and, for xdg-open, the session it got) to
 * `<tool>.log` beside it. `env`: what `systemctl --user show-environment` prints.
 */
function revealTools(os: string, tools: string[], env = ''): string {
  const bin = mkdtempSync(join(tmpdir(), 'twb-reveal-'));
  writeFileSync(join(bin, 'uname'), `#!/bin/sh\necho ${os}\n`, { mode: 0o755 });
  // Written beside its place and moved there: the log exists only once it is whole.
  const log = (tool: string, what: string) => `#!/bin/sh\nprintf '%s\\n' ${what} > "${join(bin, `${tool}.tmp`)}"\n/bin/mv "${join(bin, `${tool}.tmp`)}" "${join(bin, `${tool}.log`)}"\n`;
  if (tools.includes('open')) writeFileSync(join(bin, 'open'), log('open', '"$*"'), { mode: 0o755 });
  if (tools.includes('xdg-open')) writeFileSync(join(bin, 'xdg-open'), log('xdg-open', '"$1 DISPLAY=$DISPLAY XAUTHORITY=$XAUTHORITY DESKTOP=$XDG_CURRENT_DESKTOP DBUS=$DBUS_SESSION_BUS_ADDRESS"'), { mode: 0o755 });
  if (tools.includes('systemctl')) {
    writeFileSync(join(bin, 'systemctl.env'), env);
    writeFileSync(join(bin, 'systemctl'), `#!/bin/sh\n[ "$*" = '--user show-environment' ] || exit 1\nwhile IFS= read -r l; do printf '%s\\n' "$l"; done < "${join(bin, 'systemctl.env')}"\n`, { mode: 0o755 });
  }
  return bin;
}

/** A host whose scripts run here with only `bin` on PATH: none of this machine's tools. */
function onlyHost(bin: string): HostMonitor {
  const env = { PATH: bin, HOME: '/nonexistent' };
  return {
    name: 'Prueba',
    exec: {
      shell: (script: string) =>
        new Promise<string>((ok, ko) => execFile('/bin/sh', ['-c', script], { encoding: 'utf8', env }, (e, out, err) => (e ? ko(new Error(err)) : ok(out)))),
    },
  } as unknown as HostMonitor;
}

/** What a fake tool of `bin` wrote, once it has (xdg-open runs detached), or "" after two seconds. */
async function toolLog(bin: string, tool: string): Promise<string> {
  const file = join(bin, `${tool}.log`);
  for (let i = 0; i < 40; i++) {
    if (existsSync(file)) return readFileSync(file, 'utf8').trim();
    await new Promise((r) => setTimeout(r, 50));
  }
  return '';
}

test('on macOS, «Abrir carpeta» shows the file in Finder: open -R with its path', async () => {
  const bin = revealTools('Darwin', ['open']);
  try {
    await revealHostFile(onlyHost(bin), '/Users/ana/src/app con espacio.ts');
    assert.equal(await toolLog(bin, 'open'), '-R /Users/ana/src/app con espacio.ts');
  } finally {
    rmSync(bin, { recursive: true, force: true });
  }
});

test('on Linux, «Abrir carpeta» opens the folder in the graphical session systemd knows', async () => {
  const bin = revealTools('Linux', ['xdg-open', 'systemctl'], 'HOME=/home/ana\nDISPLAY=:0\nXAUTHORITY=/run/user/1000/gdm/Xauthority\nXDG_CURRENT_DESKTOP=GNOME\nDBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/1000/bus\nXDG_RUNTIME_DIR=/run/user/1000\n');
  try {
    await revealHostFile(shHost('/nonexistent', bin), '/home/ana/notes/plan.md');
    assert.equal(await toolLog(bin, 'xdg-open'), '/home/ana/notes DISPLAY=:0 XAUTHORITY=/run/user/1000/gdm/Xauthority DESKTOP=GNOME DBUS=unix:path=/run/user/1000/bus');
  } finally {
    rmSync(bin, { recursive: true, force: true });
  }
});

/** A folder of its own holding `docs/`, `Shop.xcodeproj/`, `v1.2/` and `plan.md`: what an `open` is decided on. */
function revealPlace(): string {
  const place = realpathSync(mkdtempSync(join(tmpdir(), 'twb-place-')));
  for (const d of ['docs', 'Shop.xcodeproj', 'v1.2']) mkdirSync(join(place, d));
  writeFileSync(join(place, 'plan.md'), 'x');
  return place;
}

test('on macOS, a folder to open shows its own contents in Finder: open without -R', async () => {
  const bin = revealTools('Darwin', ['open']);
  const place = revealPlace();
  try {
    await revealHostFile(onlyHost(bin), `${place}/docs`, { open: true });
    assert.equal(await toolLog(bin, 'open'), `${place}/docs`);
  } finally {
    rmSync(bin, { recursive: true, force: true });
    rmSync(place, { recursive: true, force: true });
  }
});

test('on Linux, a folder to open is opened itself, not the one above, in the graphical session; a dot in its name changes nothing', async () => {
  const bin = revealTools('Linux', ['xdg-open', 'systemctl'], 'DISPLAY=:0\nXAUTHORITY=/run/user/1000/gdm/Xauthority\n');
  const place = revealPlace();
  try {
    await revealHostFile(onlyHost(bin), `${place}/docs`, { open: true });
    assert.equal(await toolLog(bin, 'xdg-open'), `${place}/docs DISPLAY=:0 XAUTHORITY=/run/user/1000/gdm/Xauthority DESKTOP= DBUS=`);
    rmSync(join(bin, 'xdg-open.log'));
    await revealHostFile(onlyHost(bin), `${place}/v1.2`, { open: true });
    assert.match(await toolLog(bin, 'xdg-open'), new RegExp(`^${place}/v1\\.2 `));
  } finally {
    rmSync(bin, { recursive: true, force: true });
    rmSync(place, { recursive: true, force: true });
  }
});

test('on macOS, a folder whose name has an extension (a package) is shown with -R, never opened: open would launch its application', async () => {
  const bin = revealTools('Darwin', ['open']);
  const place = revealPlace();
  try {
    await revealHostFile(onlyHost(bin), `${place}/Shop.xcodeproj`, { open: true });
    assert.equal(await toolLog(bin, 'open'), `-R ${place}/Shop.xcodeproj`);
  } finally {
    rmSync(bin, { recursive: true, force: true });
    rmSync(place, { recursive: true, force: true });
  }
});

test('a file asked to open is still shown in its folder: open never hands a file to its application', async () => {
  const mac = revealTools('Darwin', ['open']);
  const linux = revealTools('Linux', ['xdg-open', 'systemctl'], 'DISPLAY=:0\n');
  const place = revealPlace();
  try {
    await revealHostFile(onlyHost(mac), `${place}/plan.md`, { open: true });
    assert.equal(await toolLog(mac, 'open'), `-R ${place}/plan.md`);
    await revealHostFile(onlyHost(linux), `${place}/plan.md`, { open: true });
    assert.match(await toolLog(linux, 'xdg-open'), new RegExp(`^${place} DISPLAY=:0`));
  } finally {
    rmSync(mac, { recursive: true, force: true });
    rmSync(linux, { recursive: true, force: true });
    rmSync(place, { recursive: true, force: true });
  }
});

test('a folder revealed without opening it shows in the folder above, as a file does', async () => {
  const mac = revealTools('Darwin', ['open']);
  const linux = revealTools('Linux', ['xdg-open', 'systemctl'], 'DISPLAY=:0\n');
  const place = revealPlace();
  try {
    await revealHostFile(onlyHost(mac), `${place}/docs`);
    assert.equal(await toolLog(mac, 'open'), `-R ${place}/docs`);
    await revealHostFile(onlyHost(linux), `${place}/docs`);
    assert.match(await toolLog(linux, 'xdg-open'), new RegExp(`^${place} DISPLAY=:0`));
  } finally {
    rmSync(mac, { recursive: true, force: true });
    rmSync(linux, { recursive: true, force: true });
    rmSync(place, { recursive: true, force: true });
  }
});

test('on macOS, a hidden folder (.config) is no package: asked to open, it is opened itself', async () => {
  const bin = revealTools('Darwin', ['open']);
  const place = revealPlace();
  mkdirSync(join(place, '.config'));
  try {
    await revealHostFile(onlyHost(bin), `${place}/.config`, { open: true });
    assert.equal(await toolLog(bin, 'open'), `${place}/.config`);
  } finally {
    rmSync(bin, { recursive: true, force: true });
    rmSync(place, { recursive: true, force: true });
  }
});

test('a Linux machine with no graphical session says so, and opens nothing', async () => {
  const bin = revealTools('Linux', ['xdg-open', 'systemctl'], 'HOME=/home/ana\nLANG=es_ES.UTF-8\n');
  try {
    const err = await revealHostFile(onlyHost(bin), '/home/ana/notes/plan.md').then(
      () => assert.fail('there is no session to open it in'),
      (e: unknown) => e,
    );
    assert.ok(err instanceof FileError);
    assert.equal(err.status, 409);
    assert.equal(err.message, 'Prueba no tiene una sesión gráfica donde abrir la carpeta');
    assert.equal(existsSync(join(bin, 'xdg-open.log')), false);
  } finally {
    rmSync(bin, { recursive: true, force: true });
  }
});

test('a Linux machine without xdg-open says it is missing', async () => {
  const bin = revealTools('Linux', ['systemctl'], 'DISPLAY=:0\n');
  try {
    await assert.rejects(revealHostFile(onlyHost(bin), '/home/ana/notes/plan.md'), (e: unknown) => e instanceof FileError && e.status === 409 && e.message === 'Prueba no tiene xdg-open');
  } finally {
    rmSync(bin, { recursive: true, force: true });
  }
});

test('a path broken where its row ends is one link, on every row it takes', () => {
  const cols = 30;
  const rows = (...texts: string[]) => texts.map((text) => ({ text, full: text.trimEnd().length >= cols - 1 }));
  // Claude Code breaks it a column before the edge and indents the rest.
  const claude = rows('⏺ Lo dejé en web/src/componen', '  ts/TerminalView.tsx:42 ya.');
  for (const at of [0, 1]) {
    const [hit, ...more] = findPathsInRows(claude, at);
    assert.deepEqual(more, []);
    assert.equal(hit.path, 'web/src/components/TerminalView.tsx');
    assert.equal(hit.line, 42);
    assert.equal(hit.text, 'web/src/components/TerminalView.tsx:42');
    assert.deepEqual([hit.start, hit.last], [{ row: 0, i: 13 }, { row: 1, i: 23 }]);
  }
  // The terminal wraps an absolute one across three rows, with no indent.
  const shell = rows('cat /home/santiago/Dropbox/Doc', 'uments/Proyectos/tmux-web-brid', 'ge/README.md');
  assert.deepEqual(findPathsInRows(shell, 1).map((h) => h.path), ['/home/santiago/Dropbox/Documents/Proyectos/tmux-web-bridge/README.md']);
});

test('a path that ends at the edge, before an unrelated word, stays as it is', () => {
  const rows = [
    { text: 'Revisa también el README.md', full: true },
    { text: '  antes de seguir.', full: false },
  ];
  assert.deepEqual(findPathsInRows(rows, 0).map((h) => h.text), ['README.md']);
  assert.deepEqual(findPathsInRows(rows, 1), []);
  // A folder broken across rows is one folder link on every row, not its pieces that look like a path.
  const folder = [
    { text: '  /tmp/claude-1000/-home-me-Documents-Projects-my-a', full: true },
    { text: '  pp/9441b97c-6b99-48c6-90bf-5a9d99b2397d/scratchpad', full: true },
    { text: '  /migration/.', full: false },
  ];
  for (const at of [0, 1, 2]) {
    assert.deepEqual(
      findPathsInRows(folder, at).map((h) => [h.path, h.dir]),
      [['/tmp/claude-1000/-home-me-Documents-Projects-my-app/9441b97c-6b99-48c6-90bf-5a9d99b2397d/scratchpad/migration/', true]],
    );
  }
  // Broken where the row ends, before a colon.
  const render = [
    { text: 'Ya están en ~/Downloads/tests/videos/render', full: true },
    { text: '-crf20/:', full: false },
  ];
  for (const at of [0, 1]) assert.deepEqual(findPathsInRows(render, at).map((h) => [h.text, h.dir]), [['~/Downloads/tests/videos/render-crf20/', true]]);
  // A short row does not go on in the next one.
  assert.deepEqual(findPathsInRows([{ text: 'ver a.ts', full: false }, { text: 'b.md', full: false }], 1).map((h) => h.text), ['b.md']);
});

// ---------------------------------------------------------------- what a branch is compared with

/**
 * A clone of a repository with `master` and `develop` (one commit ahead), and a worktree per
 * way of creating a branch, each with one commit of its own (`<name>.txt`). The environment
 * drops every inherited GIT_* variable, and HOME holds the only git configuration.
 */
async function withBranches(run: (h: { repo: string; wt: (name: string) => string; git: (cwd: string, ...args: string[]) => string; host: HostMonitor }) => Promise<void>) {
  if (process.platform !== 'linux') return;
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'twb-base-')));
  const env = { PATH: process.env.PATH, HOME: home, GIT_CONFIG_NOSYSTEM: '1' };
  const git = (cwd: string, ...args: string[]) => execFileSync('git', ['-C', cwd, ...args], { env, stdio: 'pipe' }).toString().trim();
  const commit = (cwd: string, file: string) => {
    writeFileSync(join(cwd, file), `${file}\n`);
    git(cwd, 'add', file);
    git(cwd, 'commit', '-qm', file);
  };
  try {
    writeFileSync(join(home, '.gitconfig'), '[user]\n\tname = t\n\temail = t@example.org\n[init]\n\tdefaultBranch = master\n');
    const seed = join(home, 'seed');
    mkdirSync(seed);
    git(seed, 'init', '-q');
    commit(seed, 'one.txt');
    git(seed, 'checkout', '-qb', 'develop');
    commit(seed, 'dev.txt');
    // A branch of origin that the clone checks out as its own.
    git(seed, 'branch', 'own');
    // A branch with no commit in common with the others, as gh-pages.
    git(seed, 'checkout', '-q', '--orphan', 'pages');
    git(seed, 'rm', '-rqf', '.');
    commit(seed, 'page.txt');
    git(seed, 'checkout', '-q', 'master');
    const repo = join(home, 'repo');
    git(home, 'clone', '-q', seed, repo);
    const wt = (name: string) => join(home, 'wt', name);
    const host = {
      name: 'test',
      exec: {
        shell: (script: string) =>
          new Promise<string>((ok, ko) => execFile('/bin/sh', ['-c', script], { env, encoding: 'utf8' }, (e, out, err) => (e ? ko(new Error(err)) : ok(out)))),
        spawnShell: (script: string) => spawn('/bin/sh', ['-c', script], { env, stdio: ['ignore', 'pipe', 'pipe'] }),
      },
    } as unknown as HostMonitor;
    const made = (name: string, ...add: string[]) => {
      git(repo, 'worktree', 'add', '--quiet', ...add);
      commit(wt(name), `${name}.txt`);
    };
    // The hub's way, and a worktree added with -b from origin/develop (as git checkout -b).
    git(repo, 'branch', '--no-track', '--', 'hub', 'refs/remotes/origin/develop');
    made('hub', wt('hub'), 'hub');
    made('dashb', '--no-track', '-b', 'dashb', wt('dashb'), 'origin/develop');
    // A name that ends in F, as the line that closes the script's header.
    git(repo, 'branch', '--no-track', '--', 'tipF', 'refs/remotes/origin/develop');
    made('tipF', wt('tipF'), 'tipF');
    // From a local develop that origin has, and from a local prueba that origin lacks.
    git(repo, 'branch', 'develop', 'origin/develop');
    git(repo, 'branch', 'fromlocal', 'develop');
    made('fromlocal', wt('fromlocal'), 'fromlocal');
    git(repo, 'branch', 'prueba', 'origin/master');
    git(repo, 'branch', 'fromprueba', 'prueba');
    made('fromprueba', wt('fromprueba'), 'fromprueba');
    // No usable note: HEAD, a hash, a branch that is gone, a reflog removed.
    made('fromhead', '-b', 'fromhead', wt('fromhead'));
    git(repo, 'branch', 'fromhash', git(repo, 'rev-parse', 'origin/develop'));
    made('fromhash', wt('fromhash'), 'fromhash');
    git(repo, 'branch', 'tmp', 'origin/develop');
    git(repo, 'branch', 'fromgone', 'tmp');
    git(repo, 'branch', '-D', 'tmp');
    made('fromgone', wt('fromgone'), 'fromgone');
    git(repo, 'branch', 'nolog', 'origin/develop');
    rmSync(join(repo, '.git', 'logs', 'refs', 'heads', 'nolog'));
    made('nolog', wt('nolog'), 'nolog');
    // The branch's own copy on origin, as the hub does when the branch is already there.
    made('own', '--track', '-b', 'own', wt('own'), 'refs/remotes/origin/own');
    await run({ repo, wt, git, host });
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

const changed = (c: GitChanges) => c.files.map((f) => f.path);

test('the whole branch is compared with the branch it was created from', () =>
  withBranches(async ({ wt, host }) => {
    for (const [name, ref] of [
      ['hub', 'origin/develop'],
      ['dashb', 'origin/develop'],
      ['tipF', 'origin/develop'],
      ['fromlocal', 'origin/develop'],
      ['fromprueba', 'prueba'],
    ] as const) {
      const c = await gitChanges(host, wt(name), 'auto');
      assert.equal(c.mode, 'branch', name);
      assert.equal(c.base?.ref, ref, name);
      assert.equal(c.defaultBase, ref, name);
      assert.deepEqual(changed(c), [`${name}.txt`], name);
      const s = await gitStat(host, wt(name));
      assert.deepEqual(s, { mode: 'branch', base: ref, added: 1, removed: 0, files: 1 }, name);
    }
  }));

test('without a usable creation note, the whole branch is compared with the main branch', () =>
  withBranches(async ({ wt, host }) => {
    for (const [name, files] of [
      ['fromhead', ['fromhead.txt']],
      ['fromhash', ['dev.txt', 'fromhash.txt']],
      ['fromgone', ['dev.txt', 'fromgone.txt']],
      ['nolog', ['dev.txt', 'nolog.txt']],
      ['own', ['dev.txt', 'own.txt']],
    ] as const) {
      const c = await gitChanges(host, wt(name), 'auto');
      assert.equal(c.mode, 'branch', name);
      assert.equal(c.base?.ref, 'origin/master', name);
      assert.equal(c.defaultBase, 'origin/master', name);
      assert.deepEqual(changed(c), files, name);
      assert.equal((await gitStat(host, wt(name)))?.base, 'origin/master', name);
    }
  }));

test('on the main branch the changes open on what has no commit yet', () =>
  withBranches(async ({ repo, host }) => {
    writeFileSync(join(repo, 'one.txt'), 'changed\n');
    const c = await gitChanges(host, repo, 'auto');
    assert.equal(c.mode, 'head');
    assert.equal(c.defaultBase, 'origin/master');
    assert.deepEqual(changed(c), ['one.txt']);
    assert.equal((await gitStat(host, repo))?.mode, 'head');
  }));

test('the whole branch can be compared with another branch of origin', () =>
  withBranches(async ({ wt, host }) => {
    const c = await gitChanges(host, wt('hub'), 'branch', 'master');
    assert.equal(c.mode, 'branch');
    assert.equal(c.base?.ref, 'origin/master');
    assert.equal(c.defaultBase, 'origin/develop');
    assert.deepEqual(changed(c), ['dev.txt', 'hub.txt']);
    // origin's branches, without its HEAD.
    assert.deepEqual(c.branches, ['develop', 'master', 'own', 'pages']);
    assert.deepEqual((await gitChanges(host, wt('hub'), 'auto')).branches, ['develop', 'master', 'own', 'pages']);
    // A branch origin does not have, even when the machine has it locally.
    await assert.rejects(gitChanges(host, wt('hub'), 'branch', 'prueba'), (err: Error & { status?: number }) => {
      assert.match(err.message, /prueba ya no está en origin/);
      assert.equal(err.status, 404);
      return true;
    });
    // A branch origin has, but with no commit in common: not «gone».
    await assert.rejects(gitChanges(host, wt('hub'), 'branch', 'pages'), (err: Error & { status?: number }) => {
      assert.match(err.message, /pages no tiene historia en común con esta/);
      assert.equal(err.status, 409);
      return true;
    });
    // What has no commit yet does not depend on any branch.
    const head = await gitChanges(host, wt('hub'), 'head', 'master');
    assert.equal(head.mode, 'head');
    assert.equal(head.base?.ref, 'origin/develop');
    assert.deepEqual(changed(head), []);
  }));

test('a file name with a line of the script\'s labels in it is only a file', () =>
  withBranches(async ({ wt, host }) => {
    const name = 'a\nGONE\nNOBASE\nb.txt';
    writeFileSync(join(wt('hub'), name), 'x\n');
    assert.deepEqual(changed(await gitChanges(host, wt('hub'), 'branch')), [name, 'hub.txt']);
    assert.deepEqual(changed(await gitChanges(host, wt('hub'), 'head')), [name]);
  }));

// ---------------------------------------------------------------- every file of a folder, for the search

/** A host whose scripts run here under /bin/sh, in a throwaway home with no git configuration but its own. */
async function withProject(run: (h: { home: string; host: HostMonitor; git: (cwd: string, ...args: string[]) => string; write: (...files: string[]) => void }) => Promise<void>) {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'twb-list-')));
  const env = { PATH: process.env.PATH, HOME: home, GIT_CONFIG_NOSYSTEM: '1' };
  const git = (cwd: string, ...args: string[]) => execFileSync('git', ['-C', cwd, ...args], { env, stdio: 'pipe' }).toString().trim();
  const write = (...files: string[]) => {
    for (const f of files) {
      mkdirSync(join(home, f, '..'), { recursive: true });
      writeFileSync(join(home, f), `${f}\n`);
    }
  };
  const host = { name: 'Prueba', exec: { spawnShell: (script: string) => spawn('/bin/sh', ['-c', script], { env, stdio: ['pipe', 'pipe', 'pipe'] }) } } as unknown as HostMonitor;
  try {
    writeFileSync(join(home, '.gitconfig'), '[user]\n\tname = t\n\temail = t@example.org\n[init]\n\tdefaultBranch = master\n');
    await run({ home, host, git, write });
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

const sorted = (files: string[]) => [...files].sort();

test('a repository lists, from a subfolder, its tracked and new files with their path from its top, without the ignored ones', () =>
  withProject(async ({ home, host, git, write }) => {
    const repo = join(home, 'repo');
    write('repo/web/src/Palette.tsx', 'repo/README.md', 'repo/dist/index.js');
    writeFileSync(join(repo, '.gitignore'), 'dist/\n');
    git(repo, 'init', '-q');
    git(repo, 'add', '.');
    git(repo, 'commit', '-qm', 'one');
    write('repo/notas.md', 'repo/web/nuevo.ts');

    const list = await listProjectFiles(host, join(repo, 'web', 'src'));
    assert.equal(list.root, repo);
    assert.deepEqual(sorted(list.files), ['.gitignore', 'README.md', 'notas.md', 'web/nuevo.ts', 'web/src/Palette.tsx']);
    assert.equal(list.truncated, false);
  }));

test('outside a repository it lists the files of the folder, without hidden entries nor node_modules', () =>
  withProject(async ({ home, host, write }) => {
    write('suelta/informe.txt', 'suelta/a/b/hondo.md', 'suelta/.oculto', 'suelta/.cache/x', 'suelta/node_modules/x/index.js', 'suelta/a/node_modules/y.js');

    const list = await listProjectFiles(host, join(home, 'suelta'));
    assert.equal(list.root, join(home, 'suelta'));
    assert.deepEqual(sorted(list.files), ['a/b/hondo.md', 'informe.txt']);
  }));

test('past the limit the listing is cut and says so', () =>
  withProject(async ({ home, host, write }) => {
    write('muchos/a', 'muchos/b', 'muchos/c');
    const dir = join(home, 'muchos');

    const cut = await listProjectFiles(host, dir, { files: 2 });
    assert.equal(cut.files.length, 2);
    assert.equal(cut.truncated, true);
    assert.equal(cut.root, dir);

    const whole = await listProjectFiles(host, dir, { files: 3 });
    assert.deepEqual(sorted(whole.files), ['a', 'b', 'c']);
    assert.equal(whole.truncated, false);
  }));

test('names with spaces, accents and a line break come back whole', () =>
  withProject(async ({ home, host, git, write }) => {
    const names = ['docs/Guía de uso.md', 'dos\nlíneas.txt', ' con hueco al principio'];
    write(...names.map((n) => `repo/${n}`), ...names.map((n) => `suelta/${n}`));
    git(join(home, 'repo'), 'init', '-q');

    assert.deepEqual(sorted((await listProjectFiles(host, join(home, 'repo'))).files), sorted(names));
    assert.deepEqual(sorted((await listProjectFiles(host, join(home, 'suelta'))).files), sorted(names));
  }));

test('a file in conflict is listed once', () =>
  withProject(async ({ home, host, git, write }) => {
    const repo = join(home, 'repo');
    write('repo/a.txt');
    git(repo, 'init', '-q');
    git(repo, 'add', '.');
    git(repo, 'commit', '-qm', 'one');
    git(repo, 'checkout', '-qb', 'other');
    writeFileSync(join(repo, 'a.txt'), 'theirs\n');
    git(repo, 'commit', '-qam', 'theirs');
    git(repo, 'checkout', '-q', 'master');
    writeFileSync(join(repo, 'a.txt'), 'ours\n');
    git(repo, 'commit', '-qam', 'ours');
    assert.throws(() => git(repo, 'merge', 'other'));

    assert.deepEqual((await listProjectFiles(host, repo)).files, ['a.txt']);
  }));

test('a tracked file deleted or renamed without git is not listed, whatever its name', () =>
  withProject(async ({ home, host, git, write }) => {
    const repo = join(home, 'repo');
    const gone = ['viejo.md', 'docs/Guía de uso.md', 'dos\nlíneas.txt', ' con hueco', `con "comillas" y 'simples'.md`, 'barra\\n.md', 'antes.md'];
    // What the two halves of the name with a line break are called, which stay.
    const kept = ['dos', 'líneas.txt', 'queda.md'];
    write(...[...gone, ...kept].map((n) => `repo/${n}`));
    git(repo, 'init', '-q');
    git(repo, 'add', '.');
    git(repo, 'commit', '-qm', 'one');
    renameSync(join(repo, 'antes.md'), join(repo, 'despues.md'));
    for (const name of gone.slice(0, -1)) rmSync(join(repo, name));

    assert.deepEqual(sorted((await listProjectFiles(host, repo)).files), sorted([...kept, 'despues.md']));
  }));

test('the deleted files use none of the limit, nor say the listing was cut', () =>
  withProject(async ({ home, host, git, write }) => {
    const repo = join(home, 'repo');
    const gone = ['a1', 'a2', 'a3', 'a4', 'a5'];
    write(...[...gone, 'b', 'c'].map((n) => `repo/${n}`));
    git(repo, 'init', '-q');
    git(repo, 'add', '.');
    git(repo, 'commit', '-qm', 'one');
    for (const name of gone) rmSync(join(repo, name));

    const list = await listProjectFiles(host, repo, { files: 2 });
    assert.deepEqual(sorted(list.files), ['b', 'c']);
    assert.equal(list.truncated, false);
  }));

test('a file in conflict that is no longer on disk is not listed', () =>
  withProject(async ({ home, host, git, write }) => {
    const repo = join(home, 'repo');
    write('repo/a.txt', 'repo/b.txt');
    git(repo, 'init', '-q');
    git(repo, 'add', '.');
    git(repo, 'commit', '-qm', 'one');
    git(repo, 'checkout', '-qb', 'other');
    writeFileSync(join(repo, 'a.txt'), 'theirs\n');
    git(repo, 'commit', '-qam', 'theirs');
    git(repo, 'checkout', '-q', 'master');
    writeFileSync(join(repo, 'a.txt'), 'ours\n');
    git(repo, 'commit', '-qam', 'ours');
    assert.throws(() => git(repo, 'merge', 'other'));
    rmSync(join(repo, 'a.txt'));

    assert.deepEqual((await listProjectFiles(host, repo)).files, ['b.txt']);
  }));

for (const option of ['--cached', '--deleted']) {
  test(`when only the git command with ${option} fails, the listing is refused with what git said`, () =>
    withProject(async ({ home, git, write }) => {
      const repo = join(home, 'repo');
      write('repo/a.txt');
      git(repo, 'init', '-q');
      // A git that refuses that one command and is the machine's for every other.
      const real = execFileSync('/bin/sh', ['-c', 'command -v git']).toString().trim();
      mkdirSync(join(home, 'bin'));
      writeFileSync(join(home, 'bin/git'), `#!/bin/sh\ncase " $* " in *" ${option} "*) echo "fatal: sin ${option}" >&2; exit 128 ;; esac\nexec ${real} "$@"\n`, { mode: 0o755 });
      const env = { PATH: `${join(home, 'bin')}:${process.env.PATH}`, HOME: home, GIT_CONFIG_NOSYSTEM: '1' };
      const host = { name: 'Prueba', exec: { spawnShell: (script: string) => spawn('/bin/sh', ['-c', script], { env, stdio: ['pipe', 'pipe', 'pipe'] }) } } as unknown as HostMonitor;

      await assert.rejects(listProjectFiles(host, repo), (e: FileError) => e.status === 502 && e.message.startsWith('No se pudieron listar los ficheros en Prueba: ') && e.message.includes(`fatal: sin ${option}`));
    }));
}

test('a folder that is gone, or that its user cannot open, is refused as the explorer refuses it', () =>
  withProject(async ({ home, host }) => {
    const gone = join(home, 'ya-no-esta');
    await assert.rejects(listProjectFiles(host, gone), (e: FileError) => e.status === 404 && e.message === `No existe la carpeta ${gone} en Prueba`);
    // Root opens everything: there is no denied folder to try.
    if (process.getuid?.() === 0) return;
    const closed = join(home, 'cerrada');
    mkdirSync(closed, { mode: 0o000 });
    try {
      await assert.rejects(listProjectFiles(host, closed), (e: FileError) => e.status === 403 && e.message === `No tienes permiso para abrir la carpeta ${closed} en Prueba`);
    } finally {
      chmodSync(closed, 0o700);
    }
  }));

test('a repository git cannot list says why, instead of listing nothing', () =>
  withProject(async ({ home, host, git, write }) => {
    write('repo/a.txt');
    git(join(home, 'repo'), 'init', '-q');
    writeFileSync(join(home, 'repo/.git/index'), 'not an index\n'.repeat(10));

    await assert.rejects(listProjectFiles(host, join(home, 'repo')), (e: FileError) => e.status === 502 && /No se pudieron listar los ficheros en Prueba: .*index/.test(e.message));
  }));

test('a listing cut by its size drops the last, partial name and says so', () =>
  withProject(async ({ home, host, write }) => {
    // A little past the limit, and so far past it that the script is stopped halfway.
    for (const [folder, count] of [['pocos', 10], ['muchos', 400]] as const) {
      const names = Array.from({ length: count }, (_, i) => `${'n'.repeat(200)}-${String(i).padStart(3, '0')}`);
      write(...names.map((n) => `${folder}/${n}`));

      const list = await listProjectFiles(host, join(home, folder), { bytes: 700 });
      assert.equal(list.truncated, true, folder);
      assert.ok(list.files.length > 0 && list.files.length < 4, `${list.files.length} files`);
      for (const f of list.files) assert.ok(names.includes(f), `a whole name, not «${f}»`);
    }
  }));

test('a machine that does not answer in time, or a connection that fails, says why', async () => {
  const answering = (command: string, args: string[]) => ({ name: 'Prueba', exec: { spawnShell: () => spawn(command, args) } }) as unknown as HostMonitor;
  const slow = answering('sleep', ['5']);
  await assert.rejects(listProjectFiles(slow, '/x', { ms: 100 }), (e: FileError) => e.status === 502 && e.message === 'No se pudieron listar los ficheros en Prueba: la máquina no ha contestado a tiempo');
  const refused = answering('/bin/sh', ['-c', 'echo "ssh: connect to host box port 22: Connection refused" >&2; exit 255']);
  await assert.rejects(listProjectFiles(refused, '/x'), (e: FileError) => e.status === 502 && /No se pudieron listar los ficheros en Prueba: ssh: connect .* refused/.test(e.message));
  // Cut off halfway through: what came is not the whole list.
  const dropped = answering('/bin/sh', ['-c', 'printf "OK\\n/x\\nuno\\n"; echo "Connection closed" >&2; exit 255']);
  await assert.rejects(listProjectFiles(dropped, '/x'), /No se pudieron listar los ficheros en Prueba: Connection closed/);
});

test('a repository inside the repository, as a worktree of its own, is not listed as a file', () =>
  withProject(async ({ home, host, git, write }) => {
    const repo = join(home, 'repo');
    write('repo/a.txt', 'repo/.claude/worktrees/w/b.txt');
    git(repo, 'init', '-q');
    git(join(repo, '.claude/worktrees/w'), 'init', '-q');

    assert.deepEqual((await listProjectFiles(host, repo)).files, ['a.txt']);
  }));
