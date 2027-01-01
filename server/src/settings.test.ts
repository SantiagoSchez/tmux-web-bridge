import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { DEFAULT_KEYBAR, type KeybarButton } from '../../shared/keybar.js';
import { DEFAULT_QUIET_HOURS } from '../../shared/quiet-hours.js';
import { DEFAULT_GLOSSARY, SettingsStore } from './settings.js';

function withDir(fn: (dir: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), 'twb-settings-'));
  try {
    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('a new hub starts with the default glossary and 10 s for the cleanup', () =>
  withDir((dir) => {
    const s = new SettingsStore(dir).value;
    assert.equal(s.dictationGlossary, DEFAULT_GLOSSARY);
    assert.equal(s.dictationTimeout, 10);
  }));

test('an empty glossary from before gets the default once, and can be emptied again', () =>
  withDir((dir) => {
    const file = join(dir, 'settings.json');
    writeFileSync(file, JSON.stringify({ limitsInStatusLine: false, dictation: true, dictationCleanup: 'llm', dictationGlossary: '' }));
    const store = new SettingsStore(dir);
    assert.equal(store.value.dictationGlossary, DEFAULT_GLOSSARY);
    assert.equal(store.value.limitsInStatusLine, false);
    assert.equal('dictationGlossarySeeded' in store.value, false);

    store.update({ dictationGlossary: '' });
    assert.equal(new SettingsStore(dir).value.dictationGlossary, '');
    assert.equal(JSON.parse(readFileSync(file, 'utf8')).dictationGlossarySeeded, true);
  }));

test('a glossary already written is kept as it is', () =>
  withDir((dir) => {
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ dictationGlossary: 'mi-proyecto' }));
    assert.equal(new SettingsStore(dir).value.dictationGlossary, 'mi-proyecto');
  }));

test('only the offered cleanup timeouts are accepted', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    store.update({ dictationTimeout: 20 });
    assert.equal(store.value.dictationTimeout, 20);
    store.update({ dictationTimeout: 7 });
    store.update({ dictationTimeout: '30' as unknown as number });
    assert.equal(store.value.dictationTimeout, 20);
  }));

test('single-window spaces fold into one row unless turned off', () =>
  withDir((dir) => {
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ limitsInStatusLine: true }));
    const store = new SettingsStore(dir);
    assert.equal(store.value.soloSpaces, true);
    store.update({ soloSpaces: false });
    store.update({ soloSpaces: 'yes' as unknown as boolean });
    assert.equal(new SettingsStore(dir).value.soloSpaces, false);
  }));

test('the dictation button holds by default, and the shortcut keeps only valid combinations', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    assert.equal(store.value.dictationButton, 'hold');
    assert.equal(store.value.dictationShortcut, 'ctrl+shift+Space');
    store.update({ dictationButton: 'toggle', dictationShortcut: 'alt+KeyD' });
    store.update({ dictationButton: 'press' as unknown as 'hold', dictationShortcut: 'KeyD' });
    store.update({ dictationShortcut: 'ctrl+KeyC' });
    const saved = new SettingsStore(dir).value;
    assert.equal(saved.dictationButton, 'toggle');
    assert.equal(saved.dictationShortcut, 'alt+KeyD');
  }));

test('a dictation is not sent with Enter until the owner turns it on, and only a boolean changes that', () =>
  withDir((dir) => {
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ dictation: true, dictationButton: 'hold' }));
    const store = new SettingsStore(dir);
    assert.equal(store.value.dictationSend, false);
    store.update({ dictationSend: true });
    store.update({ dictationSend: 'yes' as unknown as boolean });
    assert.equal(new SettingsStore(dir).value.dictationSend, true);
  }));

test('the key bar starts as the default one, and keeps only well-formed buttons', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    assert.deepEqual(store.value.keybar, DEFAULT_KEYBAR);
    store.update({
      keybar: [
        { kind: 'text', label: 'clear', text: '/clear', enter: true },
        { kind: 'key', label: '', key: 'd', ctrl: true },
        { kind: 'key', label: '', key: 'nope' },
        { kind: 'text', label: 'vacío', text: '' },
        { kind: 'bogus', label: 'x' } as unknown as KeybarButton,
      ],
    });
    store.update({ keybar: 'nope' as unknown as KeybarButton[] });
    assert.deepEqual(new SettingsStore(dir).value.keybar, [
      { kind: 'text', label: 'clear', text: '/clear', enter: true },
      { kind: 'key', label: '', key: 'd', ctrl: true },
    ]);
    store.update({ keybar: [] });
    assert.deepEqual(new SettingsStore(dir).value.keybar, []);
  }));

test('a key bar saved with 📎 and 🎤 is read without them', () =>
  withDir((dir) => {
    writeFileSync(
      join(dir, 'settings.json'),
      JSON.stringify({ keybar: [{ kind: 'attach', label: '' }, { kind: 'mic', label: '' }, { kind: 'key', label: '', key: 'up' }, { kind: 'key', label: '', key: 'enter' }] }),
    );
    assert.deepEqual(new SettingsStore(dir).value.keybar, [
      { kind: 'key', label: '', key: 'up' },
      { kind: 'key', label: '', key: 'enter' },
    ]);
  }));

test('a broken key bar in the file falls back to the default one', () =>
  withDir((dir) => {
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ keybar: { up: true } }));
    assert.deepEqual(new SettingsStore(dir).value.keybar, DEFAULT_KEYBAR);
  }));

test('the key bar scale takes only the offered steps, and survives a restart', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    assert.equal(store.value.keybarScale, 100);
    store.update({ keybarScale: 130 });
    assert.equal(new SettingsStore(dir).value.keybarScale, 130);
    for (const bad of [60, 160, 125, 112.5, '120' as unknown as number]) store.update({ keybarScale: bad });
    assert.equal(store.value.keybarScale, 130);
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ keybarScale: 999 }));
    assert.equal(new SettingsStore(dir).value.keybarScale, 100);
  }));

test('folders: a patch replaces the lists of the hosts it names and keeps the rest', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    assert.deepEqual(store.value.folders, {});
    store.update({ folders: { mac: [{ name: 'twb', path: '~/Proyectos/twb/' }], dev: [{ name: 'x', path: '/srv/x' }] } });
    store.update({ folders: { dev: [] } });
    assert.deepEqual(new SettingsStore(dir).value.folders, { mac: [{ name: 'twb', path: '~/Proyectos/twb' }] });
  }));

test('folders: invalid entries and repeated names are dropped', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    store.update({
      folders: {
        mac: [
          { name: ' a ', path: '~' },
          { name: 'a', path: '/otra' },
          { name: '.oculta', path: '/x' },
          { name: 'b/c', path: '/x' },
          { name: 'rel', path: 'relativa' },
          { name: 'raro', path: '~usuario/x' },
          { name: 'ok', path: '/' },
        ],
        bad: 'nope',
      } as never,
    });
    assert.deepEqual(store.value.folders, { mac: [{ name: 'a', path: '~' }, { name: 'ok', path: '/' }] });
  }));

test('folders: a folder ending in spaces is kept as itself, beside its sibling without them', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    const folders = [{ name: 'end', path: '/srv/end' }, { name: 'end  ', path: '/srv/end  ' }];
    store.update({ folders: { mac: folders } });
    assert.deepEqual(new SettingsStore(dir).value.folders, { mac: folders });
  }));

test('folders: the same path may be there on its own and with its subfolders', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    store.update({
      folders: {
        mac: [
          { name: 'Proyectos', path: '~/Proyectos', subfolders: true },
          { name: 'raiz', path: '~/Proyectos' },
          { name: 'otra', path: '~/Proyectos/', subfolders: true },
        ],
      },
    });
    assert.deepEqual(store.value.folders.mac, [
      { name: 'Proyectos', path: '~/Proyectos', subfolders: true },
      { name: 'raiz', path: '~/Proyectos' },
    ]);
  }));

test('commands: per machine, claude is the default and one line at most', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    store.update({ commands: { mac: 'nvim .', dev: '' } });
    store.update({ commands: { mac: 'claude', dev: 'a\nb' } });
    assert.deepEqual(new SettingsStore(dir).value.commands, { dev: '' });
  }));

test('the projects block of an old config becomes a folder with subfolders, once', () =>
  withDir((dir) => {
    const hosts = [
      { id: 'dev', projects: { dir: '~/Proyectos/', command: 'claude --model opus' } },
      { id: 'mac', projects: null },
    ];
    const store = new SettingsStore(dir);
    store.update({ folders: { dev: [{ name: 'Proyectos', path: '/srv/otro' }] } });
    assert.deepEqual(store.migrateProjects(hosts), ['dev']);
    assert.deepEqual(store.value.folders.dev, [
      { name: 'Proyectos', path: '/srv/otro' },
      { name: 'Proyectos-2', path: '~/Proyectos', subfolders: true },
    ]);
    assert.deepEqual(store.value.commands, { dev: 'claude --model opus' });

    // Removed afterwards, it stays removed (even after a restart).
    store.update({ folders: { dev: [] } });
    const again = new SettingsStore(dir);
    assert.deepEqual(again.migrateProjects(hosts), []);
    assert.equal(again.value.folders.dev, undefined);
  }));

test('only the hub sets which machines keep the browser extension, and it survives a restart', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    assert.deepEqual(store.value.browserExtension, {});
    // From a client, as any other setting: ignored.
    store.update({ browserExtension: { mac: '/tmp/x' } } as never);
    assert.deepEqual(store.value.browserExtension, {});
    store.setBrowserExtension('mac', '/Users/ana/.local/share/tmux-web-bridge/browser-extension');
    store.setBrowserExtension('dev', '/home/ana/.local/share/tmux-web-bridge/browser-extension');
    store.setBrowserExtension('dev', null);
    assert.deepEqual(new SettingsStore(dir).value.browserExtension, { mac: '/Users/ana/.local/share/tmux-web-bridge/browser-extension' });
    // A hand-edited file keeps only absolute folders.
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ browserExtension: { a: 'relativa', b: 3, c: '/ok/browser-extension' } }));
    assert.deepEqual(new SettingsStore(dir).value.browserExtension, { c: '/ok/browser-extension' });
  }));

test('the machines a settings.json kept under the old name trelloExtension load as browserExtension, and are saved only under the new one', () =>
  withDir((dir) => {
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ trelloExtension: { mac: '/Users/ana/.local/share/tmux-web-bridge/trello-extension', bad: 'relativa' } }));
    const store = new SettingsStore(dir);
    assert.deepEqual(store.value.browserExtension, { mac: '/Users/ana/.local/share/tmux-web-bridge/trello-extension' });
    assert.equal('trelloExtension' in store.value, false);
    store.setBrowserExtension('dev', '/home/ana/.local/share/tmux-web-bridge/browser-extension');
    const saved = JSON.parse(readFileSync(join(dir, 'settings.json'), 'utf8')) as Record<string, unknown>;
    assert.equal('trelloExtension' in saved, false);
    assert.deepEqual(saved.browserExtension, {
      mac: '/Users/ana/.local/share/tmux-web-bridge/trello-extension',
      dev: '/home/ana/.local/share/tmux-web-bridge/browser-extension',
    });
    // Once both are there (a file saved by this hub and edited by hand), the new name wins.
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ browserExtension: { mac: '/new/browser-extension' }, trelloExtension: { mac: '/old/trello-extension' } }));
    assert.deepEqual(new SettingsStore(dir).value.browserExtension, { mac: '/new/browser-extension' });
  }));

test('the GitHub prompt template starts as the default, is trimmed and cut, and an empty one goes back to the default', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    assert.equal(store.value.githubPromptTemplate, 'Haz el issue {url}');
    store.update({ githubPromptTemplate: '  Arregla {url} ({title})  ' });
    assert.equal(new SettingsStore(dir).value.githubPromptTemplate, 'Arregla {url} ({title})');
    store.update({ githubPromptTemplate: 'x'.repeat(3000) });
    assert.equal(store.value.githubPromptTemplate.length, 2000);
    store.update({ githubPromptTemplate: '   ' });
    assert.equal(store.value.githubPromptTemplate, 'Haz el issue {url}');
    store.update({ githubPromptTemplate: 7 } as never);
    assert.equal(store.value.githubPromptTemplate, 'Haz el issue {url}');
  }));

test('the quiet schedule starts off, 22:00 to 08:00 every day, and a valid one survives a restart', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    assert.deepEqual(store.value.quietHours, DEFAULT_QUIET_HOURS);
    store.update({ quietHours: { enabled: true, from: '23:00', to: '07:30', days: [5, 6], allDay: [0] } });
    assert.deepEqual(new SettingsStore(dir).value.quietHours, { enabled: true, from: '23:00', to: '07:30', days: [5, 6], allDay: [0] });
  }));

test('a quiet window from 08:00 to 08:00 is ignored and the previous schedule stays', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    store.update({ quietHours: { enabled: true, from: '22:00', to: '08:00', days: [5], allDay: [] } });
    store.update({ quietHours: { enabled: true, from: '08:00', to: '08:00', days: [5], allDay: [] } });
    assert.deepEqual(store.value.quietHours, { enabled: true, from: '22:00', to: '08:00', days: [5], allDay: [] });
  }));

test('turning the quiet schedule off keeps its window and days', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    const fridays = { enabled: true, from: '22:00', to: '08:00', days: [5], allDay: [0] };
    store.update({ quietHours: fridays });
    store.update({ quietHours: { ...store.value.quietHours, enabled: false } });
    assert.deepEqual(new SettingsStore(dir).value.quietHours, { ...fridays, enabled: false });
  }));

test('a broken quiet schedule in the file falls back to the default one', () =>
  withDir((dir) => {
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ quietHours: { enabled: true, from: '25:00', to: '08:00', days: [5], allDay: [] } }));
    assert.deepEqual(new SettingsStore(dir).value.quietHours, DEFAULT_QUIET_HOURS);
  }));

const ALL_SHOWN = { cpu: true, mem: true, temp: true, disk: true };
const NONE_SHOWN = { cpu: false, mem: false, temp: false, disk: false };

test("a new hub shows the four values of the machines' load, read every 5 s", () =>
  withDir((dir) => {
    const s = new SettingsStore(dir).value;
    assert.deepEqual(s.machineStatsShow, ALL_SHOWN);
    assert.equal(s.machineStatsInterval, 5);
  }));

test("a hub from before, which says nothing about the load's values, shows the four", () =>
  withDir((dir) => {
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ machineStats: true, machineStatsInterval: 30 }));
    const s = new SettingsStore(dir).value;
    assert.deepEqual(s.machineStatsShow, ALL_SHOWN);
    assert.equal(s.machineStatsInterval, 30);
  }));

test('a hub from before with the load turned off starts with the four values hidden', () =>
  withDir((dir) => {
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ machineStats: false }));
    assert.deepEqual(new SettingsStore(dir).value.machineStatsShow, NONE_SHOWN);
  }));

test("the old switch of the machines' load is dropped from the state and from the file", () =>
  withDir((dir) => {
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ machineStats: false }));
    const store = new SettingsStore(dir);
    assert.ok(!('machineStats' in store.value));
    store.update({ soloSpaces: false });
    assert.ok(!('machineStats' in JSON.parse(readFileSync(join(dir, 'settings.json'), 'utf8'))));
  }));

test("a saved choice of the load's values wins over the old switch, and a broken key keeps its default", () =>
  withDir((dir) => {
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ machineStats: false, machineStatsShow: { cpu: false, mem: 'yes', temp: true } }));
    assert.deepEqual(new SettingsStore(dir).value.machineStatsShow, { cpu: false, mem: true, temp: true, disk: true });
  }));

test("the load's values take booleans, keep a key that is not one as it was, and survive a restart", () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    store.update({ machineStatsShow: { cpu: false, mem: true, temp: true, disk: true } });
    store.update({ machineStatsShow: { cpu: true, mem: 'no', temp: false, disk: 1 } as unknown as typeof ALL_SHOWN });
    store.update({ machineStatsShow: 'none' as unknown as typeof ALL_SHOWN });
    assert.deepEqual(new SettingsStore(dir).value.machineStatsShow, { cpu: true, mem: true, temp: false, disk: true });
  }));

test("the machines' load takes only the offered intervals, and it survives a restart", () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    store.update({ machineStatsInterval: 30 });
    store.update({ machineStatsInterval: 7 });
    store.update({ machineStatsInterval: '5' as unknown as number });
    assert.equal(new SettingsStore(dir).value.machineStatsInterval, 30);
  }));

test("a settings file with a broken interval of the machines' load gets the default", () =>
  withDir((dir) => {
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ machineStatsInterval: 7 }));
    assert.equal(new SettingsStore(dir).value.machineStatsInterval, 5);
  }));

test('the automatic account switch starts at 90 % and 95 %, on no machine, and a change survives a restart', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    // The refinement's defaults: 90 % of the 5-hour limit, 95 % of the weekly one, on no machine.
    assert.deepEqual(store.value.accountRotation, { fiveHour: 90, sevenDay: 95, hosts: [] });
    store.update({ accountRotation: { fiveHour: 80, sevenDay: 90, hosts: ['linux-box'] } });
    assert.deepEqual(new SettingsStore(dir).value.accountRotation, { fiveHour: 80, sevenDay: 90, hosts: ['linux-box'] });
  }));

test('an automatic switch threshold out of range keeps the previous one', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    store.update({ accountRotation: { fiveHour: 80, sevenDay: 90, hosts: [] } });
    store.update({ accountRotation: { fiveHour: 150, sevenDay: 0, hosts: [] } });
    assert.deepEqual(store.value.accountRotation, { fiveHour: 80, sevenDay: 90, hosts: [] });
  }));

test('a broken automatic switch in the file keeps only its valid fields', () =>
  withDir((dir) => {
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ accountRotation: { fiveHour: 'x', sevenDay: 70, hosts: 'mac' } }));
    assert.deepEqual(new SettingsStore(dir).value.accountRotation, { fiveHour: 90, sevenDay: 70, hosts: [] });
  }));

test('the Gemini warning starts at 90 % of the 5-hour bucket and 95 % of the weekly one, and a change survives a restart', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    assert.deepEqual(store.value.geminiWarning, { fiveHour: 90, sevenDay: 95 });
    store.update({ geminiWarning: { fiveHour: 80, sevenDay: 70 } });
    assert.deepEqual(new SettingsStore(dir).value.geminiWarning, { fiveHour: 80, sevenDay: 70 });
  }));

test('a Gemini warning threshold that is not a whole percentage from 1 to 100 keeps the previous one', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    store.update({ geminiWarning: { fiveHour: 80, sevenDay: 70 } });
    store.update({ geminiWarning: { fiveHour: 150, sevenDay: 0 } });
    assert.deepEqual(store.value.geminiWarning, { fiveHour: 80, sevenDay: 70 });
    store.update({ geminiWarning: { fiveHour: 85.5, sevenDay: 60 } });
    assert.deepEqual(store.value.geminiWarning, { fiveHour: 80, sevenDay: 60 });
    store.update({ geminiWarning: 'high' as never });
    assert.deepEqual(store.value.geminiWarning, { fiveHour: 80, sevenDay: 60 });
  }));

test('a broken Gemini warning in the file keeps only its valid fields', () =>
  withDir((dir) => {
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ geminiWarning: { fiveHour: 'x', sevenDay: 70 } }));
    assert.deepEqual(new SettingsStore(dir).value.geminiWarning, { fiveHour: 90, sevenDay: 70 });
  }));

test('settings saved before the Gemini warning start with its defaults', () =>
  withDir((dir) => {
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ soloSpaces: false }));
    assert.deepEqual(new SettingsStore(dir).value.geminiWarning, { fiveHour: 90, sevenDay: 95 });
  }));

test('a machine that leaves the hub loses its automatic switch', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    store.update({ accountRotation: { fiveHour: 90, sevenDay: 95, hosts: ['linux-box', 'mac'] } });
    store.forgetHost('linux-box');
    assert.deepEqual(new SettingsStore(dir).value.accountRotation.hosts, ['mac']);
  }));

test('the board starts with no limit of its own for any machine, not paused, and a change survives a restart', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    assert.deepEqual(store.value.tasks, { limits: {}, paused: false });
    store.update({ tasks: { limits: { mac: 4 }, paused: true } });
    assert.deepEqual(new SettingsStore(dir).value.tasks, { limits: { mac: 4 }, paused: true });
  }));

test('a limit that is not a whole number from 1 is refused, and a broken value in the file keeps only its valid fields', () =>
  withDir((dir) => {
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ tasks: { limits: { mac: 0, 'linux-box': 4 }, paused: 'no' } }));
    const store = new SettingsStore(dir);
    assert.deepEqual(store.value.tasks, { limits: { 'linux-box': 4 }, paused: false });
    for (const bad of [0, 1.5, '3']) store.update({ tasks: { limits: { 'linux-box': bad as number } } });
    assert.deepEqual(store.value.tasks, { limits: { 'linux-box': 4 }, paused: false });
  }));

test('the two limits of an older hub are dropped, and its pause kept', () =>
  withDir((dir) => {
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ tasks: { maxRunning: 3, maxPerMachine: 2, paused: true } }));
    assert.deepEqual(new SettingsStore(dir).value.tasks, { limits: {}, paused: true });
  }));

test('a change of one board setting keeps what another device changed of the others', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    // One device pauses the queue, and two that have not heard of it yet change a limit each.
    store.update({ tasks: { paused: true } });
    store.update({ tasks: { limits: { mac: 5 } } });
    store.update({ tasks: { limits: { 'linux-box': 2 } } });
    assert.deepEqual(store.value.tasks, { limits: { mac: 5, 'linux-box': 2 }, paused: true });
    assert.deepEqual(new SettingsStore(dir).value.tasks, { limits: { mac: 5, 'linux-box': 2 }, paused: true });
  }));

test('a machine taken out of the panel keeps its limit for when it is added again', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    store.update({ tasks: { limits: { mac: 4 } } });
    store.forgetHost('mac');
    assert.deepEqual(new SettingsStore(dir).value.tasks.limits, { mac: 4 });
  }));

const NOW = new Date(2026, 10, 20, 15, 0).getTime();
const HOUR = 3_600_000;

test('a new hub is not muted, and a file from before the mute loads as not muted', () =>
  withDir((dir) => {
    assert.equal(new SettingsStore(dir).value.mute, null);
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ soloSpaces: false }));
    assert.equal(new SettingsStore(dir).value.mute, null);
  }));

test('muting for some hours ends on the hub clock, tells its listeners and survives a restart', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    const changes: unknown[] = [];
    store.on('change', (v: { mute: unknown }) => changes.push(v.mute));
    store.mute(2, NOW);
    assert.deepEqual(store.value.mute, { until: NOW + 2 * HOUR });
    assert.deepEqual(changes, [{ until: NOW + 2 * HOUR }]);
    assert.deepEqual(new SettingsStore(dir).value.mute, { until: NOW + 2 * HOUR });
  }));

test('muting until further notice keeps no end', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    store.mute(null, NOW);
    assert.deepEqual(new SettingsStore(dir).value.mute, { until: null });
  }));

test('a duration the bell does not offer changes nothing', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    store.mute(1, NOW);
    for (const hours of [4, 0, '2', 24, undefined]) store.mute(hours, NOW);
    assert.deepEqual(store.value.mute, { until: NOW + HOUR });
  }));

test('unmuting ends the mute, tells its listeners and survives a restart', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    store.mute(null, NOW);
    let told = false;
    store.on('change', () => (told = true));
    store.unmute();
    assert.equal(store.value.mute, null);
    assert.equal(told, true);
    assert.equal(new SettingsStore(dir).value.mute, null);
  }));

test('a settings patch cannot mute or unmute', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    store.update({ mute: { until: null } });
    assert.equal(store.value.mute, null);
    store.mute(3, NOW);
    store.update({ mute: null });
    assert.deepEqual(store.value.mute, { until: NOW + 3 * HOUR });
  }));

test('a broken mute in the file loads as not muted', () =>
  withDir((dir) => {
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ mute: { until: 'luego' } }));
    assert.equal(new SettingsStore(dir).value.mute, null);
  }));

test('the explorer of «Agentes» hides nothing on a new hub, and a patch replaces the hidden places, malformed keys left out', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    assert.deepEqual(store.value.explorerHidden, []);
    store.update({ explorerHidden: ['github:acme/old', 'github:acme/shop'] });
    store.update({ explorerHidden: ['github:acme/shop', 'trello:5f1e2d3c4b5a69788796a5b4', 'github:nope', 'board'] });
    assert.deepEqual(store.value.explorerHidden, ['github:acme/shop', 'trello:5f1e2d3c4b5a69788796a5b4']);
    assert.deepEqual(new SettingsStore(dir).value.explorerHidden, ['github:acme/shop', 'trello:5f1e2d3c4b5a69788796a5b4']);
  }));

test('a patch without a list keeps the hidden places', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    store.update({ explorerHidden: ['github:acme/old'] });
    store.update({ soloSpaces: false });
    store.update({ explorerHidden: 'github:acme/shop' as unknown as string[] });
    assert.deepEqual(store.value.explorerHidden, ['github:acme/old']);
  }));

test('broken hidden places in the file load as none hidden, or as their valid keys', () =>
  withDir((dir) => {
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ explorerHidden: 'github:acme/old' }));
    assert.deepEqual(new SettingsStore(dir).value.explorerHidden, []);
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ explorerHidden: ['github:acme/old', 7, 'github:acme/old'] }));
    assert.deepEqual(new SettingsStore(dir).value.explorerHidden, ['github:acme/old']);
  }));

test('the windows get a title from the first prompt unless turned off, and only a boolean changes it', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    assert.equal(store.value.windowTitles, true);
    store.update({ windowTitles: false });
    store.update({ windowTitles: 'no' as unknown as boolean });
    assert.equal(new SettingsStore(dir).value.windowTitles, false);
  }));

test('OpenSpec shows unless turned off, also in a file that never had the field, and only a boolean changes it', () =>
  withDir((dir) => {
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ windowTitles: false }));
    const store = new SettingsStore(dir);
    assert.equal(store.value.openspec, true);
    store.update({ openspec: false });
    store.update({ openspec: 'no' as unknown as boolean });
    assert.equal(store.value.openspec, false);
    assert.equal(new SettingsStore(dir).value.openspec, false);
    store.update({ openspec: true });
    store.update({ openspec: 0 as unknown as boolean });
    assert.equal(new SettingsStore(dir).value.openspec, true);
  }));

test('setSpacePalette stores palettes 2 to 20 by space name, saves them and tells the listeners', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    assert.deepEqual(store.value.spacePalettes, {});
    let changes = 0;
    store.on('change', () => changes++);
    store.setSpacePalette('web', 7);
    store.setSpacePalette('blog', 20);
    store.setSpacePalette('web', 2);
    assert.deepEqual(store.value.spacePalettes, { web: 2, blog: 20 });
    assert.equal(changes, 3);
    assert.deepEqual(JSON.parse(readFileSync(join(dir, 'settings.json'), 'utf8')).spacePalettes, { web: 2, blog: 20 });
    assert.deepEqual(new SettingsStore(dir).value.spacePalettes, { web: 2, blog: 20 });
  }));

test('choosing palette 1 removes the space entry', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    store.setSpacePalette('web', 7);
    store.setSpacePalette('blog', 3);
    store.setSpacePalette('web', 1);
    assert.deepEqual(store.value.spacePalettes, { blog: 3 });
    store.setSpacePalette('blog', 1);
    assert.deepEqual(store.value.spacePalettes, {});
    assert.deepEqual(new SettingsStore(dir).value.spacePalettes, {});
  }));

test('the settings patch cannot change the space palettes', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    store.setSpacePalette('web', 7);
    store.update({ spacePalettes: { web: 9, blog: 4 } });
    assert.deepEqual(store.value.spacePalettes, { web: 7 });
  }));

test('a settings file without space palettes loads with none', () =>
  withDir((dir) => {
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ limitsInStatusLine: false }));
    assert.deepEqual(new SettingsStore(dir).value.spacePalettes, {});
  }));

test('loading keeps only the space palettes that are valid', () =>
  withDir((dir) => {
    const file = join(dir, 'settings.json');
    writeFileSync(file, JSON.stringify({ spacePalettes: { web: 7, zero: 0, over: 21, text: '5', half: 2.5, '': 4, one: 1 } }));
    assert.deepEqual(new SettingsStore(dir).value.spacePalettes, { web: 7 });
    for (const bad of ['no', [3], 7, null]) {
      writeFileSync(file, JSON.stringify({ spacePalettes: bad }));
      assert.deepEqual(new SettingsStore(dir).value.spacePalettes, {}, JSON.stringify(bad));
    }
  }));

test('a space named __proto__ keeps its palette when the settings are loaded', () =>
  withDir((dir) => {
    writeFileSync(join(dir, 'settings.json'), '{"spacePalettes":{"__proto__":7,"web":3}}');
    const palettes = new SettingsStore(dir).value.spacePalettes;
    assert.equal(Object.hasOwn(palettes, '__proto__'), true);
    assert.equal(palettes['__proto__'], 7);
    assert.equal(palettes.web, 3);
  }));

test('a space named __proto__ keeps its palette when it is chosen and when the settings are reloaded', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    store.setSpacePalette('__proto__', 9);
    store.setSpacePalette('web', 4);
    for (const s of [store, new SettingsStore(dir)]) {
      const palettes = s.value.spacePalettes;
      assert.equal(Object.hasOwn(palettes, '__proto__'), true);
      assert.equal(palettes['__proto__'], 9);
      assert.equal(palettes.web, 4);
    }
    store.setSpacePalette('__proto__', 1);
    assert.deepEqual(Object.keys(store.value.spacePalettes), ['web']);
  }));

test('a space renamed to __proto__ takes its palette there, and one renamed from it brings it back', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    store.setSpacePalette('web', 7);
    store.renameSpacePalettes([{ from: 'web', to: '__proto__' }], new Set());
    for (const s of [store, new SettingsStore(dir)]) {
      assert.equal(Object.hasOwn(s.value.spacePalettes, '__proto__'), true);
      assert.equal(s.value.spacePalettes['__proto__'], 7);
    }
    store.renameSpacePalettes([{ from: '__proto__', to: 'blog' }], new Set());
    assert.equal(store.value.spacePalettes.blog, 7);
  }));

test('forgetting a machine leaves the space palettes, which belong to names other machines may have', () =>
  withDir((dir) => {
    const store = new SettingsStore(dir);
    store.setSpacePalette('web', 7);
    store.forgetHost('dev-box');
    assert.deepEqual(store.value.spacePalettes, { web: 7 });
    assert.deepEqual(new SettingsStore(dir).value.spacePalettes, { web: 7 });
  }));

// The palettes an earlier version kept by machine and space name (`mascotPalettes`).

/** What a hub started on `settings`, as the earlier version left them in its file, has as space palettes. */
function palettesLoadedFrom(dir: string, settings: string): Record<string, number> {
  writeFileSync(join(dir, 'settings.json'), settings);
  return new SettingsStore(dir).value.spacePalettes;
}

test('the palettes chosen by machine pass to the names of their spaces', () =>
  withDir((dir) => {
    assert.deepEqual(palettesLoadedFrom(dir, JSON.stringify({ mascotPalettes: { 'dev-box': { shop: 7 } } })), { shop: 7 });
  }));

test('of two machines with different palettes for a name, the last one in the file stays', () =>
  withDir((dir) => {
    const devBox = { shop: 7, web: 2 };
    const mac = { shop: 3 };
    assert.deepEqual(palettesLoadedFrom(dir, JSON.stringify({ mascotPalettes: { 'dev-box': devBox, mac } })), { shop: 3, web: 2 });
    assert.deepEqual(palettesLoadedFrom(dir, JSON.stringify({ mascotPalettes: { mac, 'dev-box': devBox } })), { shop: 7, web: 2 });
  }));

test('a palette saved by name stays over what the old form says of the same space', () =>
  withDir((dir) => {
    const settings = { mascotPalettes: { 'dev-box': { shop: 7, web: 2 } }, spacePalettes: { shop: 12 } };
    assert.deepEqual(palettesLoadedFrom(dir, JSON.stringify(settings)), { shop: 12, web: 2 });
  }));

test('the entries of the old form that are no palette are dropped, and none of them hides a valid one', () =>
  withDir((dir) => {
    const settings = {
      mascotPalettes: { 'dev-box': { web: 7, zero: 0, over: 21, text: '5', half: 2.5, '': 4, one: 1 }, mac: { web: 1, x: 0 }, bad: 'no', list: [3], none: null },
    };
    assert.deepEqual(palettesLoadedFrom(dir, JSON.stringify(settings)), { web: 7 });
    for (const bad of ['no', [{ web: 3 }], 7, null]) assert.deepEqual(palettesLoadedFrom(dir, JSON.stringify({ mascotPalettes: bad })), {}, JSON.stringify(bad));
  }));

test('a space named __proto__ keeps its palette when it passes from the old form', () =>
  withDir((dir) => {
    const palettes = palettesLoadedFrom(dir, '{"mascotPalettes":{"dev-box":{"__proto__":7,"web":3}}}');
    assert.equal(Object.hasOwn(palettes, '__proto__'), true);
    assert.equal(palettes['__proto__'], 7);
    assert.equal(palettes.web, 3);
  }));

test('the old key is not among the settings the hub serves, and leaves the file with the next save', () =>
  withDir((dir) => {
    const file = join(dir, 'settings.json');
    writeFileSync(file, JSON.stringify({ mascotPalettes: { 'dev-box': { shop: 7, web: 2 } } }));
    const store = new SettingsStore(dir);
    assert.equal('mascotPalettes' in store.value, false);
    store.setSpacePalette('shop', 1);
    const saved = JSON.parse(readFileSync(file, 'utf8'));
    assert.equal('mascotPalettes' in saved, false);
    assert.deepEqual(saved.spacePalettes, { web: 2 });
    // The palette taken off after the update does not come back from the old form.
    assert.deepEqual(new SettingsStore(dir).value.spacePalettes, { web: 2 });
  }));

// A rename the hub sees: `elsewhere` is the names the other machines' spaces have.

/** A store with palettes already chosen, and a counter of its `change` events. */
function storeWithPalettes(dir: string, palettes: Record<string, number>) {
  const store = new SettingsStore(dir);
  for (const [name, palette] of Object.entries(palettes)) store.setSpacePalette(name, palette);
  const seen = { changes: 0 };
  store.on('change', () => seen.changes++);
  return { store, seen };
}

/** One rename of `web` to `tienda` over `palettes`, and the palettes it leaves, also in a hub restarted after it. */
function webToTienda(dir: string, palettes: Record<string, number>, elsewhere: string[] = []): { palettes: Record<string, number>; changes: number } {
  const { store, seen } = storeWithPalettes(dir, palettes);
  store.renameSpacePalettes([{ from: 'web', to: 'tienda' }], new Set(elsewhere));
  assert.deepEqual(new SettingsStore(dir).value.spacePalettes, store.value.spacePalettes);
  return { palettes: store.value.spacePalettes, changes: seen.changes };
}

test('a renamed space takes its palette to a free name, the old name keeps it, and it saves once', () =>
  withDir((dir) => {
    assert.deepEqual(webToTienda(dir, { web: 7, docs: 12 }), { palettes: { web: 7, tienda: 7, docs: 12 }, changes: 1 });
  }));

test('a palette left over under the new name, which no other machine has, gives way to that of the renamed space', () =>
  withDir((dir) => {
    assert.deepEqual(webToTienda(dir, { web: 7, tienda: 3 }, ['blog']), { palettes: { web: 7, tienda: 7 }, changes: 1 });
  }));

test('a name another machine has keeps the palette it has', () =>
  withDir((dir) => {
    assert.deepEqual(webToTienda(dir, { web: 7, tienda: 3 }, ['tienda']), { palettes: { web: 7, tienda: 3 }, changes: 0 });
  }));

test('a name another machine has with no palette takes that of the renamed space', () =>
  withDir((dir) => {
    assert.deepEqual(webToTienda(dir, { web: 7 }, ['tienda']), { palettes: { web: 7, tienda: 7 }, changes: 1 });
  }));

test('a renamed space whose old name had no palette drops the one left over under its new name', () =>
  withDir((dir) => {
    assert.deepEqual(webToTienda(dir, { tienda: 3, docs: 12 }), { palettes: { docs: 12 }, changes: 1 });
  }));

test('a renamed space whose old name had no palette takes that of a new name another machine has', () =>
  withDir((dir) => {
    assert.deepEqual(webToTienda(dir, { tienda: 3 }, ['tienda']), { palettes: { tienda: 3 }, changes: 0 });
  }));

const chain = [{ from: 'blog', to: 'notas' }, { from: 'web', to: 'blog' }];
const swap = [{ from: 'web', to: 'blog' }, { from: 'blog', to: 'web' }];
for (const [order, reorder] of [['as listed', (p: typeof chain) => p], ['reversed', (p: typeof chain) => [...p].reverse()]] as const) {
  test(`a chain of renames in one snapshot gives each space its palette under its new name (${order})`, () =>
    withDir((dir) => {
      const { store, seen } = storeWithPalettes(dir, { web: 7, blog: 3 });
      store.renameSpacePalettes(reorder(chain), new Set());
      assert.deepEqual(store.value.spacePalettes, { web: 7, blog: 7, notas: 3 });
      assert.equal(seen.changes, 1);
      assert.deepEqual(new SettingsStore(dir).value.spacePalettes, { web: 7, blog: 7, notas: 3 });
    }));

  test(`in a chain, a name taken by a space that had no palette loses its own (${order})`, () =>
    withDir((dir) => {
      const { store } = storeWithPalettes(dir, { blog: 3 });
      store.renameSpacePalettes(reorder(chain), new Set());
      assert.deepEqual(store.value.spacePalettes, { notas: 3 });
    }));

  test(`a swap of two spaces in one snapshot swaps their palettes (${order})`, () =>
    withDir((dir) => {
      const { store, seen } = storeWithPalettes(dir, { web: 7, blog: 3 });
      store.renameSpacePalettes(reorder(swap), new Set());
      assert.deepEqual(store.value.spacePalettes, { web: 3, blog: 7 });
      assert.equal(seen.changes, 1);
    }));
}

test('renaming spaces saves nothing and tells nobody when no palette changes', () =>
  withDir((dir) => {
    const { store, seen } = storeWithPalettes(dir, { docs: 12, web: 7, tienda: 7 });
    store.renameSpacePalettes([{ from: 'shop', to: 'notas' }], new Set());
    store.renameSpacePalettes([{ from: 'web', to: 'tienda' }], new Set());
    store.renameSpacePalettes([{ from: 'web', to: 'web' }], new Set());
    store.renameSpacePalettes([], new Set());
    assert.deepEqual(store.value.spacePalettes, { docs: 12, web: 7, tienda: 7 });
    assert.equal(seen.changes, 0);
  }));
