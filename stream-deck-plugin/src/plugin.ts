import streamDeck from '@elgato/streamdeck';
import { ClaudeAction } from './actions/claude.js';
import { LimitsAction } from './actions/limits.js';
import { MachineAction } from './actions/machine.js';
import { ShortcutAction } from './actions/shortcut.js';
import { TasksAction } from './actions/tasks.js';
import { Hub, type GlobalSettings } from './hub.js';

// The plugin's entry point: one hub for every action, set from the global settings (the hub's
// address, the status token and where links open, which every key's settings page edits).

const hub = new Hub();
const configure = (s: GlobalSettings): void => hub.configure(s);

streamDeck.actions.registerAction(new ClaudeAction(hub));
streamDeck.actions.registerAction(new TasksAction(hub));
streamDeck.actions.registerAction(new LimitsAction(hub));
streamDeck.actions.registerAction(new MachineAction(hub));
streamDeck.actions.registerAction(new ShortcutAction(hub));
streamDeck.settings.onDidReceiveGlobalSettings((ev) => configure(ev.settings));

await streamDeck.connect();
configure(await streamDeck.settings.getGlobalSettings());
