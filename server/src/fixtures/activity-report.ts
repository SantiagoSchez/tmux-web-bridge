// What the reports of «Actividad» and their pushes are tested with.

import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestContext } from 'node:test';
import { ActivityLog } from '../activity.js';
import type { NoticeAbout } from '../open-notices.js';
import type { PushService } from '../push.js';

/** A real «Actividad» log and a recorded push (a network boundary): what each push depends on, and the entries already there as it went. */
export function reporting(t: TestContext) {
  // The log's own delayed save must not fire once the folder is gone.
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const dir = mkdtempSync(join(tmpdir(), 'twb-report-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const activity = new ActivityLog(dir);
  const sent: { title: string; about: NoticeAbout | undefined; entries: number }[] = [];
  const push: Pick<PushService, 'send'> = {
    send: async (p, _only, options) => sent.push({ title: p.title, about: options?.about, entries: activity.list.length }),
  };
  return { deps: { activity, push }, activity, sent };
}
