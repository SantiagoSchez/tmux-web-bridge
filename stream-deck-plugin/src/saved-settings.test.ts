import assert from 'node:assert/strict';
import { chmodSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { keepSaved, readSaved, settingsFile, startSettings } from './saved-settings.js';

const dir = mkdtempSync(join(tmpdir(), 'twb-saved-'));
after(() => rmSync(dir, { recursive: true, force: true }));
let n = 0;
const fresh = () => join(dir, `case-${++n}`, 'twb', 'stream-deck.json');

test("the file lives in the platform's per-user application data folder", () => {
  assert.equal(settingsFile('darwin', {}, '/Users/ana'), '/Users/ana/Library/Application Support/twb/stream-deck.json');
  assert.equal(settingsFile('win32', { APPDATA: 'C:\\Users\\ana\\AppData\\Roaming' }, 'C:\\Users\\ana'), 'C:\\Users\\ana\\AppData\\Roaming\\twb\\stream-deck.json');
  assert.equal(settingsFile('linux', { XDG_CONFIG_HOME: '/home/ana/.cfg' }, '/home/ana'), '/home/ana/.cfg/twb/stream-deck.json');
  assert.equal(settingsFile('linux', {}, '/home/ana'), '/home/ana/.config/twb/stream-deck.json');
});

test('the settings are kept and read back, only the hub, the token and «Abrir en»', () => {
  const file = fresh();
  const withOther = { hubUrl: 'https://twb.example', token: 'tok', openIn: 'app', other: 'x' };
  assert.equal(keepSaved(file, withOther), true);
  assert.deepEqual(readSaved(file), { hubUrl: 'https://twb.example', token: 'tok', openIn: 'app' });
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), { hubUrl: 'https://twb.example', token: 'tok', openIn: 'app' });
});

test('only the owner can read the file and its folder', () => {
  const file = fresh();
  keepSaved(file, { hubUrl: 'https://twb.example', token: 'tok' });
  assert.equal(statSync(file).mode & 0o777, 0o600);
  assert.equal(statSync(join(file, '..')).mode & 0o777, 0o700);
});

test('the same settings are not written again, and a change is', () => {
  const file = fresh();
  keepSaved(file, { hubUrl: 'https://twb.example', token: 'tok' });
  assert.equal(keepSaved(file, { hubUrl: 'https://twb.example', token: 'tok' }), false);
  assert.equal(keepSaved(file, { hubUrl: 'https://other.example', token: 'tok' }), true);
  assert.equal(readSaved(file)?.hubUrl, 'https://other.example');
});

test('a missing, broken or unreadable file is none', () => {
  assert.equal(readSaved(fresh()), null);
  const broken = join(dir, 'broken.json');
  writeFileSync(broken, '{ not json');
  assert.equal(readSaved(broken), null);
  writeFileSync(broken, '[1, 2]');
  assert.equal(readSaved(broken), null);
  if (process.getuid?.() !== 0) {
    const locked = join(dir, 'locked.json');
    writeFileSync(locked, '{"hubUrl":"https://twb.example"}');
    chmodSync(locked, 0o000);
    assert.equal(readSaved(locked), null);
  }
});

test('a start with no hub nor token takes the file and restores it into the global settings', () => {
  const saved = { hubUrl: 'https://twb.example', token: 'tok', openIn: 'app' };
  assert.deepEqual(startSettings({}, saved), { settings: saved, restore: true });
  assert.deepEqual(startSettings({ hubUrl: '', token: '', openIn: 'browser' }, saved), { settings: saved, restore: true });
});

test('global settings with a hub or a token win over the file, and with no file they stay', () => {
  const saved = { hubUrl: 'https://old.example', token: 'old' };
  assert.deepEqual(startSettings({ hubUrl: 'https://new.example' }, saved), { settings: { hubUrl: 'https://new.example' }, restore: false });
  assert.deepEqual(startSettings({ token: 'new' }, saved), { settings: { token: 'new' }, restore: false });
  assert.deepEqual(startSettings({}, null), { settings: {}, restore: false });
});

test('a hub forgotten on purpose stays forgotten', () => {
  const file = fresh();
  keepSaved(file, { hubUrl: 'https://twb.example', token: 'tok' });
  keepSaved(file, { hubUrl: '', token: '' });
  assert.deepEqual(startSettings({}, readSaved(file)), { settings: {}, restore: false });
});
