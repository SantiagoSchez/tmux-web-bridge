import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir, userInfo } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import type { ImageQuery } from '../../shared/agents.js';
import { agyImages, imageLookup, parseImageQuery } from './agent-images.js';

// Claude Code's finder, as the hub runs it, and Antigravity's.

// Random ids: the script also looks in the real /tmp, where this machine's own sessions are.
const SESSION = randomUUID();
const OTHER = randomUUID();

/** Runs a lookup the way the hub does on a machine whose home and temporary folder are `tmp`: the paths it answers. */
const run = (tmp: string, agent: 'claude' | 'agy', session: string, query: ImageQuery) =>
  new Promise<string[]>((resolve, reject) => {
    const found = imageLookup(agent, session, query);
    if (!found) return reject(new Error('refused'));
    execFile('/bin/sh', ['-c', found.script], { env: { PATH: process.env.PATH, HOME: tmp, TMPDIR: tmp } }, (err, out) => (err ? reject(err) : resolve(found.parse(out))));
  });

const lookup = (tmp: string, session: string, n: number) => run(tmp, 'claude', session, { n });

/** An image as Claude Code saves it: <tmp>/claude-<uid>/<cwd>/<session>/images/<name>, modified `ago` seconds back. */
function image(tmp: string, cwd: string, session: string, name: string, ago: number): string {
  const dir = join(tmp, `claude-${userInfo().uid}`, cwd, session, 'images');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, name);
  writeFileSync(file, name);
  const t = Date.now() / 1000 - ago;
  utimesSync(file, t, t);
  return file;
}

async function withTmp(fn: (tmp: string) => Promise<void>): Promise<void> {
  const tmp = realpathSync(mkdtempSync(join(tmpdir(), 'twb-img-')));
  try {
    await fn(tmp);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

test('finds the image Claude Code saved for a number, whatever its extension', () =>
  withTmp(async (tmp) => {
    const png = image(tmp, '-home-u-proyecto', SESSION, '1.png', 60);
    const jpg = image(tmp, '-home-u-proyecto', SESSION, '2.jpg', 30);
    assert.deepEqual(await lookup(tmp, SESSION, 1), [png]);
    assert.deepEqual(await lookup(tmp, SESSION, 2), [jpg]);
  }));

test('a session with folders under two working directories gives the newest file', () =>
  withTmp(async (tmp) => {
    image(tmp, '-home-u-proyecto', SESSION, '3.png', 600);
    const newer = image(tmp, "-home-u-worktrees-con 'comilla", SESSION, '3.png', 5);
    assert.deepEqual(await lookup(tmp, SESSION, 3), [newer]);
  }));

test('another session, another number or nothing saved give no image', () =>
  withTmp(async (tmp) => {
    image(tmp, '-home-u-proyecto', OTHER, '1.png', 10);
    image(tmp, '-home-u-proyecto', SESSION, '12.png', 10);
    assert.deepEqual(await lookup(tmp, SESSION, 1), []);
    assert.deepEqual(await lookup(tmp, SESSION, 4), []);
    rmSync(join(tmp, `claude-${userInfo().uid}`), { recursive: true });
    assert.deepEqual(await lookup(tmp, SESSION, 12), []);
  }));

test("only a session id and a small number go into Claude Code's script", () => {
  for (const n of [1, 9999]) assert.ok(imageLookup('claude', SESSION, { n }), `${n}`);
  for (const [session, n] of [['../../etc', 1], ['*', 1], [`${SESSION}/..`, 1], ['', 1], [SESSION, 0], [SESSION, 10000], [SESSION, 1.5], [SESSION, Number.NaN]] as const)
    assert.equal(imageLookup('claude', session, { n }), null, `${session} ${n}`);
});

// Antigravity: the conversation's transcript, whose user messages list the files they uploaded.

const CONVERSATION = '6f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e5f';
const FIXTURE = join(import.meta.dirname, 'fixtures', 'agy', 'transcript_full.jsonl');
const UPLOADED = (home: string) => join(home, '.gemini', 'antigravity-cli', 'brain', CONVERSATION, '.user_uploaded');

/** What the script prints for the fixture's transcript, with these files (name: bytes) in the conversation's upload folder of `home`. */
function printed(home: string, sizes: Record<string, number>, transcript = readFileSync(FIXTURE, 'utf8')): string {
  const files = Object.entries(sizes).map(([name, bytes]) => `S\t${bytes}\t${UPLOADED(home)}/${name}`);
  return [...transcript.split('\n').filter((l) => l.includes('"media":[')), ...files].join('\n') + '\n';
}

const HOME = '/home/dev';
const SIZES = {
  'uploaded_media_0_1000.png': 600_000,
  'uploaded_media_1_1000.png': 660_000,
  'uploaded_media_2000.png': 75,
  'uploaded_media_3000.png': 75,
  'uploaded_media_4000.jpg': 600,
};
const up = (name: string) => `${UPLOADED(HOME)}/${name}`;

test('Antigravity: the one image of a message is the file its line stands for', () => {
  assert.deepEqual(agyImages(printed(HOME, SIZES), CONVERSATION, 1, '600 B'), [up('uploaded_media_4000.jpg')]);
});

test('Antigravity: a message with two images answers both, their total as agy writes it', () => {
  assert.deepEqual(agyImages(printed(HOME, SIZES), CONVERSATION, 2, '1.2 MB'), [up('uploaded_media_0_1000.png'), up('uploaded_media_1_1000.png')]);
});

test('Antigravity: two messages with the same count and size answer the later one', () => {
  assert.deepEqual(agyImages(printed(HOME, SIZES), CONVERSATION, 1, '75 B'), [up('uploaded_media_3000.png')]);
});

test('Antigravity: sizes are written as agy writes them, the whole KB or the MB with a decimal', () => {
  const ask = (bytes: number[], count: number, size: string) => {
    const names = Object.keys(SIZES).slice(0, bytes.length);
    return agyImages(printed(HOME, Object.fromEntries(names.map((n, i) => [n, bytes[i]]))), CONVERSATION, count, size).length;
  };
  // 4908 + 69 bytes is 4 KB, not 5 KB; 1600 bytes is 1 KB.
  assert.equal(ask([4908, 69], 2, '4 KB'), 2);
  assert.equal(ask([4908, 69], 2, '5 KB'), 0);
  assert.equal(ask([1600, 600], 2, '2 KB'), 2);
  // 1.3 MB written truncated or rounded: 1_363_148 bytes is 1.2999 MiB.
  assert.equal(ask([700_000, 663_148], 2, '1.3 MB'), 2);
  assert.equal(ask([700_000, 663_148], 2, '1.2 MB'), 2);
  assert.equal(ask([700_000, 663_148], 2, '1.4 MB'), 0);
});

test('Antigravity: nothing matches a count or a size no message has', () => {
  for (const [count, size] of [[3, '2 MB'], [1, '76 B'], [2, '75 B'], [1, '1.2 MB']] as const) assert.deepEqual(agyImages(printed(HOME, SIZES), CONVERSATION, count, size), [], `${count} ${size}`);
});

test('Antigravity: a message whose file is gone cannot add up, and the other conversations\' files are not its own', () => {
  const { 'uploaded_media_2000.png': _gone, ...rest } = SIZES;
  assert.deepEqual(agyImages(printed(HOME, rest), CONVERSATION, 1, '75 B'), [up('uploaded_media_3000.png')]);
  assert.deepEqual(agyImages(printed(HOME, SIZES), randomUUID(), 1, '75 B'), []);
});

test('Antigravity: never a path outside the conversation\'s .user_uploaded folder', () => {
  const line = (uris: string[]) => JSON.stringify({ type: 'USER_INPUT', media: uris.map((uri) => ({ mime_type: 'image/png', uri })) });
  const brain = `${HOME}/.gemini/antigravity-cli/brain`;
  const hostile = [
    `${brain}/${CONVERSATION}/.user_uploaded/../../../../.ssh/id_ed25519`,
    `${brain}/${CONVERSATION}/.user_uploaded/..`,
    `/etc/passwd`,
    `${brain}/${randomUUID()}/.user_uploaded/uploaded_media_2000.png`,
    `${brain}/${CONVERSATION}/.system_generated/logs/transcript_full.jsonl`,
  ];
  // Even when the folder's listing holds a file of that name (the script lists only the conversation's own folder).
  const out = [...hostile.map((uri) => line([uri])), `S\t75\t/etc/passwd`, `S\t75\t${brain}/${CONVERSATION}/.user_uploaded/..`, `S\t75\t${up('uploaded_media_2000.png')}`].join('\n');
  assert.deepEqual(agyImages(out, CONVERSATION, 1, '75 B'), []);
});

test('Antigravity: only a user message has uploads, and a line that is not JSON is skipped', () => {
  const uris = [up('uploaded_media_2000.png')].map((uri) => ({ uri }));
  const out = [JSON.stringify({ type: 'PLANNER_RESPONSE', media: uris }), 'not json {', `S\t75\t${up('uploaded_media_2000.png')}`].join('\n');
  assert.deepEqual(agyImages(out, CONVERSATION, 1, '75 B'), []);
});

test('Antigravity: the script reads the conversation\'s transcript and upload folder on the machine, and answers its own paths', () =>
  withTmp(async (tmp) => {
    const brain = join(tmp, '.gemini', 'antigravity-cli', 'brain', CONVERSATION);
    mkdirSync(join(brain, '.system_generated', 'logs'), { recursive: true });
    mkdirSync(UPLOADED(tmp), { recursive: true });
    copyFileSync(FIXTURE, join(brain, '.system_generated', 'logs', 'transcript_full.jsonl'));
    for (const [name, bytes] of Object.entries(SIZES)) writeFileSync(join(UPLOADED(tmp), name), Buffer.alloc(bytes, 1));
    assert.deepEqual(await run(tmp, 'agy', CONVERSATION, { count: 1, size: '75 B' }), [join(UPLOADED(tmp), 'uploaded_media_3000.png')]);
    assert.deepEqual(await run(tmp, 'agy', CONVERSATION, { count: 2, size: '1.2 MB' }), [join(UPLOADED(tmp), 'uploaded_media_0_1000.png'), join(UPLOADED(tmp), 'uploaded_media_1_1000.png')]);
    assert.deepEqual(await run(tmp, 'agy', CONVERSATION, { count: 3, size: '2 MB' }), []);
    // A conversation with no transcript on the machine has no images.
    assert.deepEqual(await run(tmp, 'agy', randomUUID(), { count: 1, size: '75 B' }), []);
  }));

test('Antigravity: only a UUID conversation and a count and size agy could write go into a lookup', () => {
  assert.ok(imageLookup('agy', CONVERSATION, { count: 1, size: '75 B' }));
  for (const conversation of ['../../etc', '*', `${CONVERSATION}/..`, `${CONVERSATION}'; rm -rf ~; '`, '', 'f22e01a2-453e-4e3a-b1db-c161a7f4173', SESSION.toUpperCase().replace(/-/g, '')])
    assert.equal(imageLookup('agy', conversation, { count: 1, size: '75 B' }), null, conversation);
  for (const query of [{ count: 0, size: '75 B' }, { count: 10000, size: '75 B' }, { count: 1.5, size: '75 B' }, { count: 1, size: '75; rm' }, { count: 1, size: '' }, { count: 1, size: '$(id) B' }])
    assert.equal(imageLookup('agy', CONVERSATION, query), null, JSON.stringify(query));
});

test("an agent's finder answers only its own kind of reference", () => {
  assert.equal(imageLookup('claude', SESSION, { count: 1, size: '75 B' }), null);
  assert.equal(imageLookup('agy', CONVERSATION, { n: 1 }), null);
});

test('the route reads the reference from the query string, one form or the other', () => {
  assert.deepEqual(parseImageQuery({ n: '3' }), { n: 3 });
  assert.deepEqual(parseImageQuery({ count: '2', size: '1.2 MB' }), { count: 2, size: '1.2 MB' });
  for (const q of [{}, { n: '0' }, { n: 'x' }, { n: '12345' }, { count: '2' }, { size: '4 KB' }, { count: '2', size: 'lots' }, { count: 'x', size: '4 KB' }]) assert.equal(parseImageQuery(q), null, JSON.stringify(q));
});
