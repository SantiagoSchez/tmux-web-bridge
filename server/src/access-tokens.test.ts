import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mock, test } from 'node:test';
import { AccessTokenStore } from './access-tokens.js';

const HOUR = 3_600_000;
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

function tempDir(): string {
  return realpathSync(mkdtempSync(join(tmpdir(), 'twb-access-')));
}

function withDir(fn: (dir: string) => void): void {
  const dir = tempDir();
  try {
    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const saved = (dir: string) => JSON.parse(readFileSync(join(dir, 'access-tokens.json'), 'utf8')) as {
  tokens: { id: string; name: string; access: string; hash: string; createdAt: number; lastUsedAt?: number }[];
};

test('make returns the token once with its entry, trimmed, and the list shows no hash', () => {
  withDir((dir) => {
    const store = new AccessTokenStore(dir, { now: () => 1_700_000_000_000 });
    assert.deepEqual(store.list(), []);

    const { token, entry } = store.make('  Widget de estado  ', 'read');
    assert.match(token, /^twbt_[A-Za-z0-9_-]{43}$/);
    assert.match(entry.id, /^[A-Za-z0-9_-]{8,}$/);
    assert.deepEqual({ name: entry.name, access: entry.access, createdAt: entry.createdAt }, {
      name: 'Widget de estado',
      access: 'read',
      createdAt: 1_700_000_000_000,
    });
    assert.equal(entry.lastUsedAt, undefined);

    const second = store.make('Cliente de correo', 'write');
    assert.notEqual(second.token, token);
    assert.notEqual(second.entry.id, entry.id);

    const list = store.list();
    assert.deepEqual(list.map((t) => [t.name, t.access]), [['Widget de estado', 'read'], ['Cliente de correo', 'write']]);
    for (const item of list) {
      assert.deepEqual(Object.keys(item).sort(), ['access', 'createdAt', 'id', 'name']);
    }
    assert.ok(!JSON.stringify(list).includes(token));
  });
});

test('make refuses an empty name, one over 60 characters, a repeated one and a 21st token, each in Spanish', () => {
  withDir((dir) => {
    const store = new AccessTokenStore(dir);
    assert.throws(() => store.make('   ', 'read'), /Falta el nombre/);
    assert.throws(() => store.make('x'.repeat(61), 'read'), /60 caracteres/);
    assert.equal(store.list().length, 0);

    store.make('x'.repeat(60), 'read');
    store.make('Widget', 'read');
    assert.throws(() => store.make('widget', 'write'), /Ya hay un token con ese nombre/);
    assert.throws(() => store.make(' WIDGET ', 'write'), /Ya hay un token con ese nombre/);
    assert.throws(() => store.make('Otro', 'admin' as never), /permiso/i);
    assert.equal(store.list().length, 2);

    for (let i = 2; i < 20; i++) store.make(`Token ${i}`, 'read');
    assert.equal(store.list().length, 20);
    assert.throws(() => store.make('Uno más', 'read'), /20 tokens/);
    assert.equal(store.list().length, 20);
    assert.equal(saved(dir).tokens.length, 20);
  });
});

test('check finds the token among all, refuses a revoked or unknown one, and revoke touches only its token', () => {
  withDir((dir) => {
    const store = new AccessTokenStore(dir);
    const a = store.make('Extensión', 'write');
    const b = store.make('Correo', 'read');

    const hit = store.check(`Bearer ${b.token}`);
    assert.equal(hit?.id, b.entry.id);
    assert.equal(hit?.access, 'read');
    assert.equal(hit && 'hash' in hit, false);
    assert.equal(store.check(`bearer ${a.token}`)?.name, 'Extensión');

    assert.equal(store.check(a.token), null);
    assert.equal(store.check(`Bearer ${a.token}x`), null);
    assert.equal(store.check('Bearer nada'), null);
    assert.equal(store.check(undefined), null);
    assert.equal(store.check(''), null);

    assert.equal(store.revoke(b.entry.id), true);
    assert.equal(store.revoke(b.entry.id), false);
    assert.equal(store.revoke('desconocido'), false);
    assert.equal(store.check(`Bearer ${b.token}`), null);
    assert.equal(store.check(`Bearer ${a.token}`)?.id, a.entry.id);
    assert.deepEqual(store.list().map((t) => t.name), ['Extensión']);
    assert.deepEqual(saved(dir).tokens.map((t) => t.name), ['Extensión']);
    assert.equal(new AccessTokenStore(dir).check(`Bearer ${b.token}`), null);
  });
});

test('a use is counted at once but written to the file at most once an hour per token', () => {
  withDir((dir) => {
    let now = Date.UTC(2026, 11, 21, 10, 0, 0);
    const store = new AccessTokenStore(dir, { now: () => now });
    const a = store.make('Widget', 'read');
    const b = store.make('Correo', 'read');
    assert.equal(saved(dir).tokens[0].lastUsedAt, undefined);

    const start = now;
    assert.equal(store.check(`Bearer ${a.token}`)?.lastUsedAt, start);
    assert.equal(saved(dir).tokens[0].lastUsedAt, start, 'the first use is written');

    for (let s = 1; s <= 30 * 60; s++) {
      now = start + s * 1000;
      store.check(`Bearer ${a.token}`);
    }
    assert.equal(store.list()[0].lastUsedAt, start + 30 * 60 * 1000, 'the list is current');
    assert.equal(saved(dir).tokens[0].lastUsedAt, start, 'the file is not written again');

    now = start + HOUR;
    store.check(`Bearer ${a.token}`);
    assert.equal(saved(dir).tokens[0].lastUsedAt, start, 'exactly an hour later is not more than an hour');

    now = start + HOUR + 1000;
    store.check(`Bearer ${a.token}`);
    assert.equal(saved(dir).tokens[0].lastUsedAt, start + HOUR + 1000);

    assert.equal(saved(dir).tokens[1].lastUsedAt, undefined, 'the other token is untouched');
    now = start + HOUR + 2000;
    store.check(`Bearer ${b.token}`);
    assert.equal(saved(dir).tokens[1].lastUsedAt, start + HOUR + 2000, 'each token has its own hour');
  });
});

test('another write of the file saves the uses it finds, and counts them as saved', () => {
  withDir((dir) => {
    let now = Date.UTC(2026, 11, 21, 10, 0, 0);
    const store = new AccessTokenStore(dir, { now: () => now });
    const a = store.make('Widget', 'read');
    store.check(`Bearer ${a.token}`);
    const first = now;

    now = first + 10 * 60 * 1000;
    store.check(`Bearer ${a.token}`);
    now = first + 20 * 60 * 1000;
    store.make('Correo', 'read');
    assert.equal(saved(dir).tokens[0].lastUsedAt, first + 10 * 60 * 1000);

    now = first + 69 * 60 * 1000;
    store.check(`Bearer ${a.token}`);
    assert.equal(saved(dir).tokens[0].lastUsedAt, first + 10 * 60 * 1000, 'less than an hour since the last write');
  });
});

test('the file holds only hashes, is private, leaves no temporary file and a new store reads it back', () => {
  withDir((dir) => {
    let now = 1_700_000_000_000;
    const store = new AccessTokenStore(dir, { now: () => now });
    const { token, entry } = store.make('Cliente de correo', 'write');
    now += 5000;
    store.check(`Bearer ${token}`);

    const file = join(dir, 'access-tokens.json');
    const text = readFileSync(file, 'utf8');
    assert.ok(!text.includes(token));
    assert.equal(statSync(file).mode & 0o777, 0o600);
    assert.deepEqual(readdirSync(dir), ['access-tokens.json']);
    assert.deepEqual(saved(dir), {
      tokens: [{ id: entry.id, name: 'Cliente de correo', access: 'write', hash: sha256(token), createdAt: 1_700_000_000_000, lastUsedAt: now }],
    });

    const again = new AccessTokenStore(dir);
    assert.deepEqual(again.list(), [{ id: entry.id, name: 'Cliente de correo', access: 'write', createdAt: 1_700_000_000_000, lastUsedAt: now }]);
    assert.equal(again.check(`Bearer ${token}`)?.access, 'write');
    assert.throws(() => again.make('cliente de correo', 'read'), /Ya hay/);
  });
});

test('an unreadable list is moved aside with a warning and the list starts empty, and a new token never overwrites it', () => {
  for (const content of ['{no es json', JSON.stringify({ tokens: 'no es una lista' })]) {
    withDir((dir) => {
      const file = join(dir, 'access-tokens.json');
      writeFileSync(file, content);
      const aside = `${file}.corrupt-1700000000000`;
      const warned = mock.method(console, 'warn', () => {});
      try {
        const store = new AccessTokenStore(dir, { now: () => 1_700_000_000_000 });
        assert.deepEqual(store.list(), []);
        assert.equal(warned.mock.callCount(), 1);
        const warning = String(warned.mock.calls[0].arguments[0]);
        assert.match(warning, /access-tokens\.json ilegible/);
        assert.ok(warning.includes(aside), warning);
        assert.equal(existsSync(file), false);
        assert.equal(readFileSync(aside, 'utf8'), content);

        const { entry } = store.make('Nuevo', 'write');
        assert.deepEqual(saved(dir).tokens.map((t) => t.id), [entry.id]);
        assert.equal(readFileSync(aside, 'utf8'), content);
        assert.deepEqual(readdirSync(dir).sort(), ['access-tokens.json', 'access-tokens.json.corrupt-1700000000000']);
      } finally {
        warned.mock.restore();
      }
    });
  }
});

test('entries that are not tokens are dropped from a list that reads', () => {
  withDir((dir) => {
    const good = { id: 'abc12345', name: 'Bueno', access: 'read', hash: sha256('twbt_x'), createdAt: 5 };
    writeFileSync(join(dir, 'access-tokens.json'), JSON.stringify({ tokens: [good, { ...good, id: 'x', hash: 'corto' }, { ...good, id: 'y', access: 'admin' }, { ...good, id: 'z', name: '' }] }));
    assert.deepEqual(new AccessTokenStore(dir).list().map((t) => t.name), ['Bueno']);
    assert.deepEqual(readdirSync(dir), ['access-tokens.json']);
  });
});

test('neither a token nor a hash reaches the logs', () => {
  withDir((dir) => {
    const spies = (['log', 'info', 'warn', 'error'] as const).map((m) => mock.method(console, m, () => {}));
    try {
      const store = new AccessTokenStore(dir);
      const { token, entry } = store.make('Widget', 'read');
      store.check(`Bearer ${token}`);
      store.check('Bearer otro');
      store.revoke(entry.id);
      for (const spy of spies) {
        const text = JSON.stringify(spy.mock.calls.map((c) => c.arguments));
        assert.ok(!text.includes(token) && !text.includes(sha256(token)));
      }
    } finally {
      for (const spy of spies) spy.mock.restore();
    }
  });
});

const EXT = 'twbx_extension-token';
const STATUS = 'twbs_status-token';
const oldFile = (dir: string, file: string, token: string, createdAt: number) =>
  writeFileSync(join(dir, file), JSON.stringify({ hash: sha256(token), createdAt }), { mode: 0o600 });

test('the single tokens of earlier releases move into the list with their hash and date, and their files go', () => {
  withDir((dir) => {
    oldFile(dir, 'ext-token.json', EXT, 1_600_000_000_000);
    oldFile(dir, 'status-token.json', STATUS, 1_650_000_000_000);

    const store = new AccessTokenStore(dir);
    assert.deepEqual(store.list().map((t) => [t.name, t.access, t.createdAt]), [
      ['Extensión de Chrome', 'write', 1_600_000_000_000],
      ['Ruta de estado', 'read', 1_650_000_000_000],
    ]);
    assert.equal(store.check(`Bearer ${EXT}`)?.name, 'Extensión de Chrome');
    assert.equal(store.check(`Bearer ${STATUS}`)?.access, 'read');
    assert.deepEqual(readdirSync(dir), ['access-tokens.json']);
    assert.equal(statSync(join(dir, 'access-tokens.json')).mode & 0o777, 0o600);
    assert.ok(!readFileSync(join(dir, 'access-tokens.json'), 'utf8').includes(EXT));

    const again = new AccessTokenStore(dir);
    assert.equal(again.list().length, 2, 'a second start adds nothing');
    assert.equal(again.check(`Bearer ${EXT}`)?.access, 'write');
  });
});

test('only the status token present moves only it, next to the tokens already in the list', () => {
  withDir((dir) => {
    oldFile(dir, 'status-token.json', STATUS, 1_650_000_000_000);
    assert.deepEqual(new AccessTokenStore(dir).list().map((t) => t.name), ['Ruta de estado']);

    oldFile(dir, 'ext-token.json', EXT, 1_600_000_000_000);
    const store = new AccessTokenStore(dir);
    assert.deepEqual(store.list().map((t) => t.name), ['Ruta de estado', 'Extensión de Chrome']);
  });
});

test('a crash between writing the list and removing the old files adds no duplicate', () => {
  withDir((dir) => {
    oldFile(dir, 'ext-token.json', EXT, 1_600_000_000_000);
    oldFile(dir, 'status-token.json', STATUS, 1_650_000_000_000);
    const first = new AccessTokenStore(dir);
    const ids = first.list().map((t) => t.id);

    oldFile(dir, 'ext-token.json', EXT, 1_600_000_000_000);
    oldFile(dir, 'status-token.json', STATUS, 1_650_000_000_000);
    const second = new AccessTokenStore(dir);
    assert.deepEqual(second.list().map((t) => t.id), ids);
    assert.deepEqual(saved(dir).tokens.length, 2);
    assert.equal(existsSync(join(dir, 'ext-token.json')), false);
    assert.equal(existsSync(join(dir, 'status-token.json')), false);
  });
});

test('an unreadable old file is skipped with a warning, and the other still moves', () => {
  withDir((dir) => {
    writeFileSync(join(dir, 'ext-token.json'), '{no es json');
    oldFile(dir, 'status-token.json', STATUS, 1_650_000_000_000);
    const warned = mock.method(console, 'warn', () => {});
    try {
      const store = new AccessTokenStore(dir);
      assert.deepEqual(store.list().map((t) => t.name), ['Ruta de estado']);
      assert.equal(warned.mock.callCount(), 1);
      assert.match(String(warned.mock.calls[0].arguments[0]), /ext-token\.json ilegible/);
    } finally {
      warned.mock.restore();
    }
    assert.equal(existsSync(join(dir, 'status-token.json')), false);
  });
});

// ---------------------------------------------------------------- the permit to dictate

test('a read and write token has a permit to dictate, the same once the list is read again from its file, and each token its own', () => {
  withDir((dir) => {
    const store = new AccessTokenStore(dir);
    const first = store.make('Extensión', 'write');
    const second = store.make('Cliente de correo', 'write');
    const permit = store.dictationPermit(first.entry.id)!;
    assert.match(permit, /^[A-Za-z0-9_-]{43}$/);
    assert.notEqual(store.dictationPermit(second.entry.id), permit);
    assert.ok(!permit.includes(first.token.slice(5)));
    assert.notEqual(Buffer.from(permit, 'base64url').toString('hex'), sha256(first.token), 'the permit is not the hash the hub keeps');

    const reloaded = new AccessTokenStore(dir);
    assert.equal(reloaded.dictationPermit(first.entry.id), permit);
    assert.equal(reloaded.checkDictationPermit(permit)?.id, first.entry.id);
    // Worked out, never stored.
    assert.ok(!readFileSync(join(dir, 'access-tokens.json'), 'utf8').includes(permit));
  });
});

test('a read-only token has no permit, and neither has an unknown one', () => {
  withDir((dir) => {
    const store = new AccessTokenStore(dir);
    const { entry } = store.make('Widget', 'read');
    assert.equal(store.dictationPermit(entry.id), null);
    assert.equal(store.dictationPermit('no-hay'), null);
  });
});

test('the permit of a token that is read-only by now is refused', () => {
  withDir((dir) => {
    const store = new AccessTokenStore(dir);
    const permit = store.dictationPermit(store.make('Extensión', 'write').entry.id)!;
    const file = join(dir, 'access-tokens.json');
    writeFileSync(file, readFileSync(file, 'utf8').replace('"write"', '"read"'));
    assert.equal(new AccessTokenStore(dir).checkDictationPermit(permit), null);
  });
});

test('a permit is accepted years later, and refused once its token is revoked, as an invented one is', () => {
  withDir((dir) => {
    let now = 1_700_000_000_000;
    const store = new AccessTokenStore(dir, { now: () => now });
    const first = store.make('Extensión', 'write');
    const second = store.make('Cliente de correo', 'write');
    const permit = store.dictationPermit(first.entry.id)!;
    const other = store.dictationPermit(second.entry.id)!;
    now += 5 * 365 * 24 * HOUR;
    assert.equal(store.checkDictationPermit(permit)?.name, 'Extensión');
    assert.equal(store.checkDictationPermit(`${permit}x`), null);
    assert.equal(store.checkDictationPermit(''), null);
    assert.equal(store.checkDictationPermit(first.token), null);

    store.revoke(first.entry.id);
    assert.equal(store.checkDictationPermit(permit), null);
    assert.equal(store.checkDictationPermit(other)?.id, second.entry.id);
    assert.equal(new AccessTokenStore(dir).checkDictationPermit(permit), null);
  });
});

test('revoking a token tells who still holds something opened with it, and nobody of another token', () => {
  withDir((dir) => {
    const store = new AccessTokenStore(dir);
    const first = store.make('Extensión', 'write').entry;
    const second = store.make('Cliente de correo', 'write').entry;
    const told: string[] = [];
    store.onRevoke(first.id, () => told.push('one socket'));
    store.onRevoke(first.id, () => told.push('another socket'));
    const closed = store.onRevoke(first.id, () => told.push('a socket closed since'));
    store.onRevoke(second.id, () => told.push('the other token'));
    closed();
    store.revoke(first.id);
    assert.deepEqual(told, ['one socket', 'another socket']);
  });
});
