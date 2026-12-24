import { resolvedNotices } from '../../shared/notices';
import type { PushGoneRequest } from '../../shared/types';

// This device's notifications, closed from the panel, and the hub told which ones left. Where
// there is no service worker, subscription or getNotifications() (plain http, an old Safari),
// nothing closes and nothing fails.

/** The hub's last list of open notices, to apply again to a notification that shows after it. */
let last: { open: readonly number[]; at: number } | null = null;

function withRegistration(job: (reg: ServiceWorkerRegistration) => Promise<void>): void {
  if (!('serviceWorker' in navigator)) return;
  // `ready`: the hub's first list may arrive before the service worker is there. A failure is
  // silent: a notification left on screen closes with the next list, or with the closing push
  // where its browser gets one.
  void navigator.serviceWorker.ready.then(job).catch(() => {});
}

/** Closes these notifications and reports the ones of a notice with a time. */
async function close(reg: ServiceWorkerRegistration, notifications: Notification[]): Promise<void> {
  for (const n of notifications) n.close();
  const timed = notifications.filter((n) => n.data?.at !== undefined);
  if (!timed.length) return;
  const subscription = await reg.pushManager.getSubscription();
  if (!subscription) return;
  await Promise.all(
    timed.map((n) => {
      const body: PushGoneRequest = { endpoint: subscription.endpoint, tag: n.tag, at: n.data.at };
      return fetch('/api/push/gone', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    }),
  );
}

/** Closes what the hub's list of open notices leaves out (ServerMessage `openNotices`). */
export function closeResolvedNotices(open: readonly number[], at: number): void {
  last = { open, at };
  applyLastList();
}

/** Closes what the last list leaves out: again when the service worker says a notice has just shown. */
export function applyLastList(): void {
  if (!last) return;
  const { open, at } = last;
  withRegistration(async (reg) => {
    const shown = (await reg.getNotifications()).map((notification) => ({ at: notification.data?.at as number | undefined, notification }));
    await close(reg, resolvedNotices(shown, open, at).map((n) => n.notification));
  });
}

/** The notification of a window (one per window, by its tag) leaves once the window is on screen. */
export function closeWindowNotice(tag: string): void {
  withRegistration(async (reg) => close(reg, await reg.getNotifications({ tag })));
}
