import streamDeck from '@elgato/streamdeck';
import { ClaudeAction } from './actions/claude.js';
import { ClawdAction } from './actions/clawd.js';
import { LimitsAction } from './actions/limits.js';
import { MachineAction } from './actions/machine.js';
import { TasksAction } from './actions/tasks.js';
import { Hub } from './hub.js';

// The plugin's entry point: one hub for every action, set from the global settings (the hub's
// address and the status token, which every key's settings page edits).

interface GlobalSettings {
  hubUrl?: unknown;
  token?: unknown;
}

const hub = new Hub();
const configure = (s: GlobalSettings) => hub.poller.configure(typeof s.hubUrl === 'string' ? s.hubUrl : '', typeof s.token === 'string' ? s.token : '');

streamDeck.actions.registerAction(new ClaudeAction(hub));
streamDeck.actions.registerAction(new TasksAction(hub));
streamDeck.actions.registerAction(new LimitsAction(hub));
streamDeck.actions.registerAction(new MachineAction(hub));
streamDeck.actions.registerAction(new ClawdAction(hub));
streamDeck.settings.onDidReceiveGlobalSettings((ev) => configure(ev.settings));

await streamDeck.connect();
configure(await streamDeck.settings.getGlobalSettings());
