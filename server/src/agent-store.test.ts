import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import type { AgentLaunch, AgentMessage, AgentRef, AgentTeam } from '../../shared/types.js';
import { AgentLaunchStore, AgentMessageStore, AgentRuleStore, AgentTeamStore } from './agent-store.js';

const DAY = 86_400_000;

function withDir(fn: (dir: string) => void): void {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'twb-agent-store-')));
  try {
    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const ref = (host: string, space: string, pane: string): AgentRef => ({ host, hostName: host, space, window: '@1', windowName: 'w', pane, serverPid: 1 });
const draft = (over: Partial<AgentMessage> = {}): Omit<AgentMessage, 'id'> => ({ at: 1000, from: ref('dev-box', 'shop', '%3'), to: ref('mac', 'api', '%2'), text: 'hola', status: 'pending', ...over });

test('messages get growing ids, are saved on every change and come back after a restart', () => {
  withDir((dir) => {
    let changes = 0;
    const store = new AgentMessageStore(dir, () => 1000);
    store.on('change', () => changes++);
    const a = store.add(draft());
    const b = store.add(draft({ text: 'otro' }));
    assert.equal(b.id, a.id + 1);
    store.update({ ...a, status: 'accepted', by: 'owner', decidedAt: 1001 });
    assert.equal(changes, 3);
    assert.equal(store.get(a.id)?.status, 'accepted');

    const again = new AgentMessageStore(dir, () => 1000);
    assert.deepEqual(again.list, store.list);
    // Ids keep growing after a restart, also once older messages are pruned.
    assert.equal(again.add(draft()).id, b.id + 1);
  });
});

test('ids never come back, even once every message was pruned', () => {
  withDir((dir) => {
    let now = 0;
    const store = new AgentMessageStore(dir, () => now);
    const first = store.add(draft({ at: 0, status: 'rejected', endedAt: 0 }));
    now = 8 * DAY;
    store.update({ ...first, text: 'poda' });
    assert.deepEqual(store.list, []);
    assert.equal(new AgentMessageStore(dir, () => now).add(draft({ at: now })).id, first.id + 1);
  });
});

test('an ended message leaves after 7 days, on load and on the next change', () => {
  withDir((dir) => {
    let now = 0;
    const store = new AgentMessageStore(dir, () => now);
    const old = store.add(draft({ at: 0, status: 'rejected', endedAt: 0 }));
    const waiting = store.add(draft({ at: 0 }));
    now = 7 * DAY;
    store.add(draft({ at: now }));
    assert.equal(store.get(old.id), undefined);
    assert.ok(store.get(waiting.id));
    assert.equal(new AgentMessageStore(dir, () => now).get(old.id), undefined);
  });
});

test('a message or a notice found being pasted after a restart counts as delivered, never pasted again', () => {
  withDir((dir) => {
    const store = new AgentMessageStore(dir, () => 5000);
    const pasting = store.add(draft({ status: 'delivering', by: 'owner', decidedAt: 1000 }));
    const notice = store.add(draft({ status: 'rejected', decidedAt: 1000, endedAt: 1000, notice: 'delivering' }));
    const again = new AgentMessageStore(dir, () => 9000);
    assert.equal(again.get(pasting.id)?.status, 'delivered');
    assert.equal(again.get(pasting.id)?.endedAt, 9000);
    assert.equal(again.get(notice.id)?.notice, 'delivered');
  });
});

test('a message to a window that is not open is kept, without a pane, until twb opens it', () => {
  withDir((dir) => {
    const store = new AgentMessageStore(dir, () => 5000);
    const to = { ...ref('mac', 'blog', '%2'), window: null, pane: null };
    const waiting = store.add(draft({ to, opens: 'new' }));
    const opening = store.add(draft({ to, opens: 'again', status: 'accepted', by: 'rule', decidedAt: 1000, openedAt: 4000 }));
    const again = new AgentMessageStore(dir, () => 6000);
    assert.deepEqual(again.get(waiting.id), waiting);
    assert.deepEqual(again.get(opening.id), opening);
  });
});

test('an unreadable messages file starts empty', () => {
  withDir((dir) => {
    writeFileSync(join(dir, 'agent-messages.json'), 'no');
    assert.deepEqual(new AgentMessageStore(dir).list, []);
  });
});

test('a rule is saved once per pair of spaces, in either order, and revoked by its id', () => {
  withDir((dir) => {
    let changes = 0;
    const rules = new AgentRuleStore(dir, () => 7);
    rules.on('change', () => changes++);
    const shop = { host: 'dev-box', space: 'shop' };
    const api = { host: 'mac', space: 'api' };
    const r = rules.add(shop, api);
    assert.deepEqual(r, { id: r.id, a: shop, b: api, createdAt: 7 });
    assert.equal(rules.add(api, shop).id, r.id);
    assert.equal(rules.list.length, 1);
    assert.equal(changes, 1);
    assert.deepEqual(new AgentRuleStore(dir).list, [r]);
    assert.ok(readFileSync(join(dir, 'agent-rules.json'), 'utf8').includes('shop'));

    assert.equal(rules.revoke('nope'), false);
    assert.equal(rules.revoke(r.id), true);
    assert.equal(changes, 2);
    assert.deepEqual(new AgentRuleStore(dir).list, []);
  });
});

const TEAM: AgentTeam = { id: 'a1b2c3', host: 'dev-box', serverPid: 100, window: '@1', names: { hostName: 'Dev box', space: 'shop', windowName: 'plan' }, createdAt: 500 };
const TIE = { child: { host: 'mac', serverPid: 200, window: '@4' }, parent: { host: 'dev-box', serverPid: 100, window: '@1' }, createdAt: 1000 };
const RESTARTED = { host: 'dev-box', task: 'f00ba7', serverPid: 100, space: 'shop', windowName: 'plan' };

test('the pending ties and the cards of a restart are kept beside the teams in agent-teams.json', () => {
  withDir((dir) => {
    const path = join(dir, 'agent-teams.json');
    writeFileSync(path, JSON.stringify({ teams: [TEAM] }));
    const store = new AgentTeamStore(dir);
    store.setTies([TIE]);
    store.setRestarted([RESTARTED]);

    const again = new AgentTeamStore(dir);
    assert.deepEqual([again.teams, again.ties, again.restarted], [[TEAM], [TIE], [RESTARTED]]);
    assert.equal(statSync(path).mode & 0o777, 0o600);

    again.setTies([]);
    again.setRestarted([]);
    const last = new AgentTeamStore(dir);
    assert.deepEqual([last.teams, last.ties, last.restarted], [[TEAM], [], []]);
  });
});

test('a missing agent-teams.json starts empty, and so does a damaged one', () => {
  withDir((dir) => {
    const empty = (s: AgentTeamStore) => assert.deepEqual([s.teams, s.ties, s.restarted], [[], [], []]);
    empty(new AgentTeamStore(dir));
    const path = join(dir, 'agent-teams.json');
    for (const bad of ['{ half', 'null', '{"teams":1,"ties":"x","restarted":{}}', '{"teams":[null,{"id":1}],"ties":[{"child":{}}],"restarted":[7]}']) {
      writeFileSync(path, bad);
      empty(new AgentTeamStore(dir));
    }
    new AgentTeamStore(dir).setTies([TIE]);
    assert.deepEqual(new AgentTeamStore(dir).ties, [TIE]);
  });
});

const launch = (over: Partial<AgentLaunch> = {}): Omit<AgentLaunch, 'id'> => ({ at: 1000, from: ref('dev-box', 'shop', '%3'), host: 'mac', hostName: 'Mac', folder: 'api', target: { folder: '~/api' }, title: 'Tests', prompt: 'Pasa los tests', agent: 'claude', status: 'pending', ...over });

test('a launch takes its id from the counter of the messages, also after a restart of the hub', () => {
  withDir((dir) => {
    const messages = new AgentMessageStore(dir, () => 1000);
    let changes = 0;
    messages.on('change', () => changes++);
    const launches = new AgentLaunchStore(dir, messages, () => 1000);
    const first = messages.add(draft());
    const second = launches.add(launch());
    assert.equal(second.id, first.id + 1);
    assert.equal(changes, 1, 'taking an id is no change to the messages');

    // The launch took the last id before the restart: no message gets it again.
    const messagesAgain = new AgentMessageStore(dir, () => 1000);
    assert.equal(messagesAgain.add(draft()).id, second.id + 1);
  });
});

test('launches are saved on every change and come back after a restart', () => {
  withDir((dir) => {
    const messages = new AgentMessageStore(dir, () => 1000);
    const store = new AgentLaunchStore(dir, messages, () => 1000);
    const seen: number[] = [];
    store.on('change', (list: AgentLaunch[]) => seen.push(list.length));
    const a = store.add(launch());
    const b = store.add(launch({ title: 'Docs' }));
    store.update({ ...a, status: 'accepted', by: 'owner', decidedAt: 1001, task: 'f00ba7' });
    assert.deepEqual(seen, [1, 2, 2]);
    assert.equal(store.get(a.id)?.task, 'f00ba7');

    const again = new AgentLaunchStore(dir, messages, () => 1000);
    assert.deepEqual(again.list, store.list);
    assert.deepEqual(again.get(b.id), b);
    assert.equal(statSync(join(dir, 'agent-launches.json')).mode & 0o777, 0o600);
  });
});

test('a launch leaves 7 days after it ended, and one whose task is still on the board stays', () => {
  withDir((dir) => {
    let now = 0;
    const messages = new AgentMessageStore(dir, () => now);
    const store = new AgentLaunchStore(dir, messages, () => now);
    const rejected = store.add(launch({ at: 0, status: 'rejected', endedAt: 0 }));
    const running = store.add(launch({ at: 0, status: 'launched', task: 'f00ba7' }));
    now = 7 * DAY;
    store.add(launch({ at: now }));
    assert.equal(store.get(rejected.id), undefined);
    assert.ok(store.get(running.id));
    assert.equal(new AgentLaunchStore(dir, messages, () => now).get(rejected.id), undefined);
  });
});

test('a missing or damaged agent-launches.json starts empty', () => {
  withDir((dir) => {
    const messages = new AgentMessageStore(dir);
    assert.deepEqual(new AgentLaunchStore(dir, messages).list, []);
    for (const bad of ['{ half', 'null', '{"launches":1}', '{"launches":[null,{"id":1},{"id":"2","status":"pending"},{"id":3,"status":"pending","from":{}}]}']) {
      writeFileSync(join(dir, 'agent-launches.json'), bad);
      assert.deepEqual(new AgentLaunchStore(dir, messages).list, [], bad);
    }
  });
});

test('a team permission is one per window, kept until revoked, and leaves the ties as they are', () => {
  withDir((dir) => {
    const store = new AgentTeamStore(dir, () => 700);
    const seen: number[] = [];
    store.on('change', (list: AgentTeam[]) => seen.push(list.length));
    store.setTies([TIE]);
    const { id: _, createdAt: __, ...window } = TEAM;

    const team = store.grant(window);
    assert.deepEqual(team, { ...window, id: team.id, createdAt: 700 });
    assert.equal(store.grant({ ...window, task: 'f00ba7' }).id, team.id);
    store.follow(team.id, 'f00ba7');
    store.follow(team.id, 'f00ba7');
    assert.deepEqual(seen, [1, 1], 'the grant and the card it now has');
    assert.deepEqual(new AgentTeamStore(dir).teams, [{ ...team, task: 'f00ba7' }]);
    // The same window id on another run of tmux, or on another machine, is another window.
    assert.notEqual(store.grant({ ...window, serverPid: 101 }).id, team.id);
    assert.notEqual(store.grant({ ...window, host: 'mac' }).id, team.id);

    assert.equal(store.revoke('nope'), false);
    assert.equal(store.revoke(team.id), true);
    assert.equal(new AgentTeamStore(dir).teams.length, 2);
    assert.deepEqual(new AgentTeamStore(dir).ties, [TIE]);
  });
});

test("a launch's notice a stop of the hub cut short is never typed again", () => {
  const dir = mkdtempSync(join(tmpdir(), 'twb-launches-'));
  try {
    const messages = new AgentMessageStore(dir);
    const launches = new AgentLaunchStore(dir, messages);
    const { id } = launches.add({ at: 1, from: { host: 'linux-box', hostName: 'Linux box', space: 'shop', window: '@1', windowName: 'plan', pane: '%3', serverPid: 100 }, host: 'mac', hostName: 'Mac', folder: 'shop', target: { folder: '~/shop' }, title: 'Pagos', prompt: 'x', agent: 'claude', status: 'rejected', endedAt: Date.now(), notice: 'delivering' });
    assert.equal(new AgentLaunchStore(dir, messages).get(id)!.notice, 'delivered');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
