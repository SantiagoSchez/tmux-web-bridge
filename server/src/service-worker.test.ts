import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createContext, runInContext } from 'node:vm';
import type { PushClose, PushGoneRequest, PushPayload } from '../../shared/types.js';

// The panel's service worker is plain JavaScript that no bundler touches: the real file runs here,
// with the browser's API (registration, clients, fetch) as the only boundary faked.

const SOURCE = readFileSync(new URL('../../web/public/sw.js', import.meta.url), 'utf8');
const ORIGIN = 'https://hub.example';
const ENDPOINT = 'https://push.example/device';

interface Shown {
  title: string;
  tag: string;
  data: { at?: number } & Record<string, unknown>;
  close(): void;
}

/** The answer the faked hub gives each request: its status, a network failure or nothing at all. */
type Answer = number | 'offline' | 'silent' | Promise<number>;

/** The browser asks for what is shown in a later task: work left out of `waitUntil` is not done when the event ends. */
const later = <T>(value: () => T) => new Promise<void>((resolve) => setImmediate(resolve)).then(value);

/** A page the browser holds. One that is not `controlled` is listed only to who asks for those too. */
interface Page {
  url: string;
  controlled?: boolean;
  postMessage(message: unknown): void;
}

function browser({ answer = () => 204, subscribed = true, windows = () => [] }: { answer?: (path: string) => Answer; subscribed?: boolean; windows?: () => Page[] } = {}) {
  const listeners = new Map<string, (event: unknown) => void>();
  /** The notifications on screen. */
  let shown: Shown[] = [];
  /** Every one ever shown, to tell a push that shows nothing. */
  let showCount = 0;
  const requests: { path: string; body: unknown }[] = [];
  const opened: string[] = [];

  const self = {
    addEventListener: (type: string, listener: (event: unknown) => void) => listeners.set(type, listener),
    skipWaiting: () => {},
    location: { origin: ORIGIN },
    clients: {
      claim: async () => {},
      matchAll: ({ type, includeUncontrolled = false }: { type?: string; includeUncontrolled?: boolean } = {}) =>
        later(() => (type === 'window' ? windows().filter((w) => includeUncontrolled || w.controlled !== false) : [])),
      openWindow: async (url: string) => void opened.push(url),
    },
    registration: {
      showNotification: (title: string, { tag, data }: { tag: string; data: Shown['data'] }) =>
        later(() => {
          const notification: Shown = { title, tag, data, close: () => (shown = shown.filter((n) => n !== notification)) };
          showCount++;
          shown = [...shown.filter((n) => n.tag !== tag), notification];
        }),
      getNotifications: ({ tag }: { tag?: string } = {}) => later(() => shown.filter((n) => !tag || n.tag === tag)),
      pushManager: { getSubscription: async () => (subscribed ? { endpoint: ENDPOINT } : null) },
    },
  };
  const fetch = async (path: string, init: { body: string }) => {
    requests.push({ path, body: JSON.parse(init.body) });
    const status = answer(path);
    if (status === 'offline') throw new TypeError('Failed to fetch');
    if (status === 'silent') return new Promise<never>(() => {});
    const code = await status;
    return { ok: code < 300, status: code };
  };
  runInContext(SOURCE, createContext({ self, fetch, URL }));

  /** Fires an event and returns when what the worker asked the browser to wait for has ended. */
  const dispatch = (type: string, props: object) => {
    const waiting: Promise<unknown>[] = [];
    listeners.get(type)?.({ ...props, waitUntil: (p: Promise<unknown>) => waiting.push(p) });
    return Promise.all(waiting);
  };

  return {
    requests,
    opened,
    shown: () => shown,
    showCount: () => showCount,
    reports: () => requests.filter((r) => r.path === '/api/push/gone').map((r) => r.body as PushGoneRequest),
    push: (payload: PushPayload | PushClose) => dispatch('push', { data: { json: () => structuredClone(payload) } }),
    /** A tap on the notification, or on one of its buttons. */
    click: (action = '') => dispatch('notificationclick', { action, notification: shown[0] }),
    /** The owner swipes it away: the browser takes it off the screen and then says so. */
    swipe: () => {
      const notification = shown[0]!;
      notification.close();
      return dispatch('notificationclose', { notification });
    },
  };
}

const notice = (extra: Partial<PushPayload> = {}): PushPayload => ({ title: '🙋 main', body: '¿Sigo?', tag: 'dev:@1', url: '/#/h/dev/w/1', at: 100, ...extra });
const message = () => notice({ tag: 'message:7', agentMessage: { id: 7 } });
const question = () => notice({ respond: { host: 'dev', pane: '%1', fingerprint: 'f' }, actions: [{ action: 'choice:1', title: 'Sí' }] });
const GONE: PushGoneRequest = { endpoint: ENDPOINT, tag: 'dev:@1', at: 100 };
const DECIDE = '/api/agent-messages/7/decide';
/** Past the tasks the browser takes to answer the worker. */
const settle = () => later(() => {}).then(() => later(() => {}));

test('a notification keeps the tag and the time of its notice', async () => {
  const b = browser();
  await b.push(notice());
  assert.deepEqual(b.shown().map((n) => [n.tag, n.data.at]), [['dev:@1', 100]]);
});

test('a closing push closes the notice it is about and an older one of its tag, and shows nothing', async () => {
  for (const at of [100, 90]) {
    const b = browser();
    await b.push(notice({ at }));
    await b.push({ close: 'dev:@1', at: 100 });
    assert.deepEqual(b.shown(), [], `the notice of ${at}`);
    assert.equal(b.showCount(), 1, 'only the notice itself was ever shown');
  }
});

test('a closing push leaves alone a newer notice, one of another tag and one without a time', async () => {
  const b = browser();
  await b.push(notice({ at: 101 }));
  await b.push(notice({ tag: 'dev:@2', at: 50 }));
  await b.push(notice({ tag: 'test', at: undefined }));
  await b.push({ close: 'dev:@1', at: 100 });
  await b.push({ close: 'test', at: 100 });
  assert.deepEqual(b.shown().map((n) => n.tag), ['dev:@1', 'dev:@2', 'test']);
  assert.equal(b.showCount(), 3);
});

test('a tap on a notification reports it gone and opens the panel on its window', async () => {
  const b = browser();
  await b.push(notice());
  await b.click();
  assert.deepEqual(b.reports(), [GONE]);
  assert.deepEqual(b.opened, [`${ORIGIN}/#/h/dev/w/1`]);
});

test('an answer button reports the notice gone and answers the question', async () => {
  const b = browser();
  await b.push(question());
  await b.click('choice:1');
  assert.deepEqual(b.reports(), [GONE]);
  assert.deepEqual(b.requests.find((r) => r.path === '/api/respond')?.body, { host: 'dev', pane: '%1', fingerprint: 'f', key: '1' });
  assert.deepEqual(b.opened, []);
});

test('an answer button the hub refuses, or that never reaches it, opens the panel on the pane', async () => {
  // 409 is what the hub says when the window takes no answer then: copy mode, something being typed or a note half written.
  for (const answered of [409, 'offline'] as const) {
    const b = browser({ answer: (path) => (path === '/api/respond' ? answered : 204) });
    await b.push(question());
    await b.click('choice:1');
    assert.deepEqual(b.opened, [`${ORIGIN}/#/h/dev/w/1`], `${answered}`);
  }
});

test('«Aceptar» and «Rechazar» report the notice gone and decide on the message', async () => {
  for (const [action, decision] of [['agent:accept', 'accept'], ['agent:reject', 'reject']] as const) {
    const b = browser();
    await b.push(message());
    await b.click(action);
    assert.deepEqual(b.reports(), [{ endpoint: ENDPOINT, tag: 'message:7', at: 100 }]);
    assert.deepEqual(b.requests.find((r) => r.path === DECIDE)?.body, { decision });
    assert.deepEqual(b.opened, []);
  }
});

test('swiping a notification away reports it gone, and the worker stays alive until the hub answers', async () => {
  let respond!: (status: number) => void;
  const answered = new Promise<number>((resolve) => (respond = resolve));
  const b = browser({ answer: () => answered });
  await b.push(notice());
  let ended = false;
  const done = b.swipe().then(() => (ended = true));
  await settle();
  assert.deepEqual(b.reports(), [GONE]);
  assert.equal(ended, false, 'the browser may stop a worker whose event has ended');
  respond(204);
  await done;
});

test('a notification without a time reports nothing', async () => {
  const b = browser();
  await b.push(notice({ at: undefined }));
  await b.swipe();
  await b.push(notice({ at: undefined }));
  await b.click();
  assert.deepEqual(b.requests, []);
  assert.equal(b.opened.length, 1);
});

test('a hub that never answers the report does not delay the button or its way to the panel', async () => {
  const b = browser({ answer: (path) => (path === '/api/push/gone' ? 'silent' : 409) });
  await b.push(message());
  void b.click('agent:accept');
  await settle();
  assert.equal(b.requests.filter((r) => r.path === DECIDE).length, 1);
  assert.equal(b.opened.length, 1, 'the decision was refused: the panel opens');
});

test('a report that fails, or has no subscription to name, does not stop the button', async () => {
  for (const b of [browser({ answer: (path) => (path === '/api/push/gone' ? 'offline' : 204) }), browser({ subscribed: false })]) {
    await b.push(message());
    await b.click('agent:accept');
    assert.equal(b.requests.filter((r) => r.path === DECIDE).length, 1);
    assert.deepEqual(b.opened, []);
  }
});

/** A page that keeps what it is told, with the times of the notices on screen at that moment. */
function page(url: string, on: () => Shown[], told: unknown[][], controlled = true): Page {
  return { url, controlled, postMessage: (message) => told.push([url, structuredClone(message), on().map((n) => n.data.at)]) };
}

test("once a notice with a time is up, the panel's windows are told", async () => {
  const told: unknown[][] = [];
  const b: ReturnType<typeof browser> = browser({
    windows: () => [page(`${ORIGIN}/#/`, b.shown, told), page(`${ORIGIN}/#/activity`, b.shown, told, false), page('https://other.example/', b.shown, told)],
  });

  await b.push(notice());

  assert.deepEqual(told, [
    [`${ORIGIN}/#/`, { type: 'noticeShown' }, [100]],
    [`${ORIGIN}/#/activity`, { type: 'noticeShown' }, [100]],
  ]);
});

test('a notice without a time, and a closing push, tell no window', async () => {
  const told: unknown[][] = [];
  const b: ReturnType<typeof browser> = browser({ windows: () => [page(`${ORIGIN}/#/`, b.shown, told)] });

  await b.push(notice({ at: undefined }));
  await b.push({ close: 'dev:@1', at: 100 });

  assert.deepEqual(told, []);
});

test('a window that cannot be told does not fail the push', async () => {
  const gone = () => {
    throw new Error('the window is gone');
  };
  for (const windows of [gone, () => [{ url: `${ORIGIN}/#/`, postMessage: gone }]]) {
    const b = browser({ windows });

    await b.push(notice());

    assert.equal(b.shown().length, 1);
  }
});
