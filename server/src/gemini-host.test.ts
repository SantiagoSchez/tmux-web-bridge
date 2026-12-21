import assert from 'node:assert/strict';
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fakeExec, fakeMac, markerFile, putLogin, stub, tokenDoc, tokenFile } from './fixtures/gemini-machine.js';
import { inspectGeminiHost, parseGeminiSnapshot, stopAgyServer, writeGeminiLogin } from './gemini-host.js';

// The machine script runs for real with /bin/sh in a made-up HOME (see fixtures/gemini-machine.ts).
// None of these tests touches the login of the machine they run on.

function withDir(fn: (dir: string) => void | Promise<void>): () => Promise<void> {
  return async () => {
    const dir = mkdtempSync(join(tmpdir(), 'twb-gemini-host-'));
    try {
      await fn(dir);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
}

const mode = (path: string) => statSync(path).mode & 0o777;
const b64 = (s: string) => Buffer.from(s).toString('base64');
/** What agy's Keychain library stores: the document in base64 behind a prefix. */
const keyring = (doc: string) => `go-keyring-base64:${b64(doc)}`;
/** What is left in the script's temporary folders (TMPDIR of the fake machine). */
const leftovers = (home: string) => readdirSync(join(home, 'tmp'));

// ---------------------------------------------------------------- Linux

test('inspect reads the email and the login document, as agy wrote it, of a Linux machine', withDir(async (dir) => {
  const doc = tokenDoc('ana@example.com');
  putLogin(dir, doc);
  const snap = await inspectGeminiHost(fakeExec(dir));
  assert.equal(snap.os, 'Linux');
  assert.equal(snap.store, 'file');
  assert.deepEqual(snap.login, { email: 'ana@example.com', document: doc });
  assert.equal(snap.unreadable, undefined);
}));

test('inspect of a machine that never signed in gives no login, without failing', withDir(async (dir) => {
  const snap = await inspectGeminiHost(fakeExec(dir));
  assert.equal(snap.login, null);
  assert.equal(snap.unreadable, undefined);
  assert.equal(snap.agy, null);
}));

test('inspect of a login file agy would not read gives no login and says why, never what the file holds', withDir(async (dir) => {
  mkdirSync(join(dir, '.gemini', 'antigravity-cli'), { recursive: true });
  writeFileSync(tokenFile(dir), '{"token": {"refresh_token": "1//secret-never-shown"}, "id_token_email": ""}');
  const snap = await inspectGeminiHost(fakeExec(dir));
  assert.equal(snap.login, null);
  assert.match(snap.unreadable ?? '', /agy/);
  assert.doesNotMatch(snap.unreadable ?? '', /secret-never-shown/);
}));

test('inspect says where agy is: on the PATH, or in ~/.local/bin, where its installer puts it', withDir(async (dir) => {
  assert.equal((await inspectGeminiHost(fakeExec(dir))).agy, null);
  stub(join(dir, 'bin'), 'agy', 'exit 0');
  assert.equal((await inspectGeminiHost(fakeExec(dir, join(dir, 'bin')))).agy, join(dir, 'bin', 'agy'));
  rmSync(join(dir, 'bin'), { recursive: true });
  stub(join(dir, '.local', 'bin'), 'agy', 'exit 0');
  assert.equal((await inspectGeminiHost(fakeExec(dir))).agy, join(dir, '.local', 'bin', 'agy'));
}));

test('a write puts the login and the marker where agy reads them, both readable only by the owner', withDir(async (dir) => {
  const doc = tokenDoc('ana@example.com');
  const out = await writeGeminiLogin(fakeExec(dir), doc);
  assert.deepEqual(out, { store: 'file', via: null });
  assert.equal(readFileSync(tokenFile(dir), 'utf8'), doc);
  assert.equal(readFileSync(markerFile(dir), 'utf8'), '');
  assert.equal(mode(tokenFile(dir)), 0o600);
  assert.equal(mode(markerFile(dir)), 0o600);
  assert.deepEqual(readdirSync(join(dir, '.gemini', 'antigravity-cli')), ['antigravity-oauth-token-unified']);
  assert.deepEqual(leftovers(dir), []);
  // What was written is what inspect reads back.
  assert.deepEqual((await inspectGeminiHost(fakeExec(dir))).login, { email: 'ana@example.com', document: doc });
}));

test('a write replaces the file through a temporary one (a new file, never a half-written login) and tightens its mode', withDir(async (dir) => {
  putLogin(dir, tokenDoc('old@example.com'));
  chmodSync(tokenFile(dir), 0o644);
  const before = statSync(tokenFile(dir)).ino;
  await writeGeminiLogin(fakeExec(dir), tokenDoc('new@example.com'));
  assert.notEqual(statSync(tokenFile(dir)).ino, before);
  assert.equal(mode(tokenFile(dir)), 0o600);
  assert.equal(JSON.parse(readFileSync(tokenFile(dir), 'utf8')).id_token_email, 'new@example.com');
}));

test('a write through a symbolic link (dotfiles) writes its target and keeps the link', withDir(async (dir) => {
  putLogin(dir, tokenDoc('old@example.com'));
  const target = join(dir, 'dotfiles-token');
  writeFileSync(target, 'x');
  rmSync(tokenFile(dir));
  symlinkSync(target, tokenFile(dir));
  await writeGeminiLogin(fakeExec(dir), tokenDoc('new@example.com'));
  assert.equal(lstatSync(tokenFile(dir)).isSymbolicLink(), true);
  assert.equal(JSON.parse(readFileSync(target, 'utf8')).id_token_email, 'new@example.com');
}));

test('a write leaves an existing marker as it is', withDir(async (dir) => {
  putLogin(dir, tokenDoc('old@example.com'));
  writeFileSync(markerFile(dir), 'kept');
  await writeGeminiLogin(fakeExec(dir), tokenDoc('new@example.com'));
  assert.equal(readFileSync(markerFile(dir), 'utf8'), 'kept');
}));

test('a document that is not agy login is never sent to the machine', withDir(async (dir) => {
  await assert.rejects(writeGeminiLogin(fakeExec(dir), '{"token": {}}'), /login de agy/);
  assert.equal(existsSync(join(dir, '.gemini')), false);
}));

test('the script handles a document with quotes, dollars and backticks as plain text', withDir(async (dir) => {
  const doc = tokenDoc('ana@example.com').replace('"unified": true', '"unified": true, "note": "$HOME `id` \'q\' \\"d\\" #{x}"');
  await writeGeminiLogin(fakeExec(dir), doc);
  assert.equal(readFileSync(tokenFile(dir), 'utf8'), doc);
}));

// ---------------------------------------------------------------- the output

test('the snapshot of a script answer is read line by line, and a script error becomes a message', () => {
  const doc = tokenDoc('ana@example.com');
  assert.deepEqual(parseGeminiSnapshot(`OS Linux\nAGY /usr/bin/agy\nSTORE file\nTOKEN ${b64(doc)}\n`), {
    os: 'Linux',
    agy: '/usr/bin/agy',
    store: 'file',
    via: null,
    login: { email: 'ana@example.com', document: doc },
  });
  assert.equal(parseGeminiSnapshot('OS Darwin\nAGY \nSTORE keychain tmux\nTOKEN \n').via, 'tmux');
  assert.throws(() => parseGeminiSnapshot('OS Linux\nERR keychain\n'), /Llavero/);
  assert.throws(() => parseGeminiSnapshot('nothing useful'), /no ha contestado/);
});

// ---------------------------------------------------------------- a Mac

test('a Mac whose Keychain answers is read from the Keychain item agy uses, decoding what its library wrote', withDir(async (dir) => {
  const doc = tokenDoc('mac@example.com');
  const { home, exec } = fakeMac(dir, 'ssh', { keychainValue: keyring(doc) });
  putLogin(home, tokenDoc('file@example.com'));
  const snap = await inspectGeminiHost(exec);
  assert.equal(snap.os, 'Darwin');
  assert.equal(snap.store, 'keychain');
  assert.equal(snap.via, 'ssh');
  // The Keychain's login, not the file's.
  assert.deepEqual(snap.login, { email: 'mac@example.com', document: doc });
}));

test('a Keychain value that is the document itself is read as it is', withDir(async (dir) => {
  const doc = tokenDoc('mac@example.com');
  const { exec } = fakeMac(dir, 'ssh', { keychainValue: doc });
  const login = (await inspectGeminiHost(exec)).login;
  assert.equal(login?.email, 'mac@example.com');
  assert.deepEqual(JSON.parse(login!.document), JSON.parse(doc));
}));

test('a write on a Mac whose Keychain answers goes to the Keychain only, in the format agy reads, with the marker beside it', withDir(async (dir) => {
  const { home, exec } = fakeMac(dir, 'ssh', { keychainValue: keyring(tokenDoc('old@example.com')) });
  const doc = tokenDoc('new@example.com');
  assert.deepEqual(await writeGeminiLogin(exec, doc), { store: 'keychain', via: 'ssh' });
  assert.equal(readFileSync(join(home, 'kc'), 'utf8'), keyring(doc));
  assert.equal(readFileSync(join(home, 'kc.how'), 'utf8').trim(), 'i');
  assert.equal(existsSync(tokenFile(home)), false);
  assert.equal(mode(markerFile(home)), 0o600);
  assert.deepEqual((await inspectGeminiHost(exec)).login, { email: 'new@example.com', document: doc });
}));

test('a login too long for `security -i` is written as an argument of `security`', withDir(async (dir) => {
  const { home, exec } = fakeMac(dir, 'ssh', { keychainValue: keyring(tokenDoc('old@example.com')) });
  const doc = tokenDoc('new@example.com').replace('"unified": true', `"unified": true, "pad": "${'x'.repeat(4000)}"`);
  await writeGeminiLogin(exec, doc);
  assert.equal(readFileSync(join(home, 'kc.how'), 'utf8').trim(), 'args');
  assert.equal(readFileSync(join(home, 'kc'), 'utf8'), keyring(doc));
}));

test('a Mac whose Keychain answers only through its tmux server is read and written through it, with no secret on a command line', withDir(async (dir) => {
  const old = tokenDoc('old@example.com');
  const { home, exec } = fakeMac(dir, 'tmux', { keychainValue: keyring(old) });
  const snap = await inspectGeminiHost(exec);
  assert.equal(snap.store, 'keychain');
  assert.equal(snap.via, 'tmux');
  assert.deepEqual(snap.login, { email: 'old@example.com', document: old });
  const doc = tokenDoc('new@example.com');
  assert.deepEqual(await writeGeminiLogin(exec, doc), { store: 'keychain', via: 'tmux' });
  assert.equal(readFileSync(join(home, 'kc'), 'utf8'), keyring(doc));
  const log = readFileSync(join(home, 'tmux.log'), 'utf8');
  assert.match(log, /^run-shell /m);
  assert.doesNotMatch(log, /fake-refresh|fake-access|ya29|[A-Za-z0-9+/]{80}/);
  assert.deepEqual(leftovers(home), []);
}));

test('a Mac whose Keychain answers no one is read and written through the file', withDir(async (dir) => {
  const { home, exec } = fakeMac(dir, 'none', { keychainValue: keyring(tokenDoc('kc@example.com')) });
  const doc = tokenDoc('file@example.com');
  putLogin(home, doc);
  const snap = await inspectGeminiHost(exec);
  assert.equal(snap.store, 'file');
  assert.deepEqual(snap.login, { email: 'file@example.com', document: doc });
  const next = tokenDoc('next@example.com');
  assert.deepEqual(await writeGeminiLogin(exec, next), { store: 'file', via: null });
  assert.equal(readFileSync(tokenFile(home), 'utf8'), next);
  assert.equal(readFileSync(join(home, 'kc'), 'utf8'), keyring(tokenDoc('kc@example.com')));
}));

test('a Mac with no item in the Keychain (agy never signed in there) falls back to the file', withDir(async (dir) => {
  const { home, exec } = fakeMac(dir, 'ssh');
  const doc = tokenDoc('file@example.com');
  putLogin(home, doc);
  const snap = await inspectGeminiHost(exec);
  assert.equal(snap.store, 'file');
  assert.deepEqual(snap.login, { email: 'file@example.com', document: doc });
}));

test('a write the Keychain refuses fails and changes nothing, not even the file', withDir(async (dir) => {
  const old = keyring(tokenDoc('old@example.com'));
  const { home, exec } = fakeMac(dir, 'ssh', { keychainValue: old, refuseWrite: true });
  await assert.rejects(writeGeminiLogin(exec, tokenDoc('new@example.com')), /Llavero/);
  assert.equal(readFileSync(join(home, 'kc'), 'utf8'), old);
  assert.equal(existsSync(tokenFile(home)), false);
}));

// ---------------------------------------------------------------- the agy server

test('stopping the agy server runs `agy server stop` from where agy installs itself, and succeeds whatever agy says', withDir(async (dir) => {
  stub(join(dir, '.local', 'bin'), 'agy', 'echo "$*" >> "$HOME/agy.log"; exit 1');
  await stopAgyServer(fakeExec(dir));
  assert.equal(readFileSync(join(dir, 'agy.log'), 'utf8'), 'server stop\n');
}));

test('stopping the agy server of a machine with no agy succeeds', withDir(async (dir) => {
  await stopAgyServer(fakeExec(dir));
  assert.equal(existsSync(join(dir, 'agy.log')), false);
}));

test('stopping the agy server on a machine with no timeout command still runs agy', withDir(async (dir) => {
  stub(join(dir, '.local', 'bin'), 'agy', 'echo "$*" >> "$HOME/agy.log"');
  const exec = fakeExec(dir);
  const shell = exec.shell.bind(exec);
  // This machine has a timeout: the script is told to look for another command, as a Mac without coreutils would find none.
  exec.shell = (script, t, input) => shell(script.replace('command -v timeout', 'command -v no-such-command'), t, input);
  await stopAgyServer(exec);
  assert.equal(readFileSync(join(dir, 'agy.log'), 'utf8'), 'server stop\n');
}));
