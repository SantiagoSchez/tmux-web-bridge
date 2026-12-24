// Service worker: shows Web Push notifications, answers Claude's menus and decides on the
// agents' messages from their buttons, and opens the app on the pane. No offline cache: the
// app is useless without the hub anyway.
//
// The hub closes a notice once what it is about no longer waits: a notification keeps the tag
// and the hub's time `at` of its notice, a closing push (PushClose) takes it off the screen,
// and the hub is told when it leaves by hand, so it sends no closing push here.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: 'twb', body: event.data ? event.data.text() : '' };
  }
  if (data.close !== undefined) {
    event.waitUntil(closeNotice(data.close, data.at));
    return;
  }
  const { title = 'twb', body = '', tag = 'tmux', url = '/', actions = [], respond = null, agentMessage = null, at } = data;
  event.waitUntil(
    showNotice(title, {
      body,
      tag,
      renotify: true,
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-96.png',
      actions,
      data: { url, respond, agentMessage, at },
    }),
  );
});

/**
 * Shows the notification and, for a notice with a time, tells the panel's windows: the list that
 * leaves it out may have reached them before it was on screen.
 */
async function showNotice(title, options) {
  await self.registration.showNotification(title, options);
  if (options.data.at === undefined) return;
  try {
    for (const client of await panelWindows()) client.postMessage({ type: 'noticeShown' });
  } catch {
    /* the notification is up: it closes with the panel's next list */
  }
}

/** Closes the notice of `tag` sent at `at`, and an older one; a newer one, or one without a time, stays. */
async function closeNotice(tag, at) {
  const shown = await self.registration.getNotifications({ tag });
  for (const notification of shown) if (notification.data?.at <= at) notification.close();
}

/** Tells the hub that a notice with a time is no longer on this device (PushGoneRequest). */
async function reportGone(notification) {
  const at = notification.data?.at;
  if (at === undefined) return;
  try {
    const subscription = await self.registration.pushManager.getSubscription();
    if (!subscription) return;
    await fetch('/api/push/gone', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: subscription.endpoint, tag: notification.tag, at }),
    });
  } catch {
    /* lost: the cost is one closing push that finds nothing to close */
  }
}

// Swiped away by the owner: a close() of ours or of the panel fires no such event.
self.addEventListener('notificationclose', (event) => event.waitUntil(reportGone(event.notification)));

/** The pages of the panel, also those this worker does not control yet. */
async function panelWindows() {
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  return windows.filter((client) => new URL(client.url).origin === self.location.origin);
}

async function openApp(url) {
  for (const client of await panelWindows()) {
    await client.focus();
    client.postMessage({ type: 'navigate', url });
    return;
  }
  await self.clients.openWindow(url);
}

self.addEventListener('notificationclick', (event) => {
  const { url: path = '/', respond, agentMessage } = event.notification.data ?? {};
  const url = new URL(path, self.location.origin).href;
  event.notification.close();
  // Beside the action, which it neither delays nor breaks.
  event.waitUntil(reportGone(event.notification));

  // An answer button: pick that option without opening the app. The hub checks the
  // pane still shows the same menu; if not (or on any error), open the pane instead.
  if (event.action.startsWith('choice:') && respond) {
    const key = event.action.slice('choice:'.length);
    event.waitUntil(
      (async () => {
        try {
          const res = await fetch('/api/respond', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...respond, key }),
          });
          if (res.ok) return;
        } catch {
          /* fall through to opening the app */
        }
        await openApp(url);
      })(),
    );
    return;
  }

  // «Aceptar» or «Rechazar» of a message between agents, without opening the app. A message
  // already decided elsewhere (or any error) opens the panel, where «Pendientes» shows what is left.
  if ((event.action === 'agent:accept' || event.action === 'agent:reject') && agentMessage) {
    const decision = event.action.slice('agent:'.length);
    event.waitUntil(
      (async () => {
        try {
          const res = await fetch(`/api/agent-messages/${encodeURIComponent(agentMessage.id)}/decide`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ decision }),
          });
          if (res.ok) return;
        } catch {
          /* fall through to opening the app */
        }
        await openApp(url);
      })(),
    );
    return;
  }

  event.waitUntil(openApp(url));
});
