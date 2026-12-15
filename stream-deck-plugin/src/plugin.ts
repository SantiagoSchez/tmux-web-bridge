import { homedir } from 'node:os';
import streamDeck from '@elgato/streamdeck';
import { ClaudeAction } from './actions/claude.js';
import { LimitsAction } from './actions/limits.js';
import { MachineAction } from './actions/machine.js';
import { ShortcutAction } from './actions/shortcut.js';
import { TasksAction } from './actions/tasks.js';
import { Hub, type GlobalSettings } from './hub.js';
import { keepSaved, readSaved, settingsFile, startSettings } from './saved-settings.js';

// The plugin's entry point: one hub for every action, set from the global settings (the hub's
// address, the status token and where links open, which every key's settings page edits).

const hub = new Hub();
/** The copy of the global settings that outlives an uninstall (saved-settings.ts). */
const savedFile = settingsFile(process.platform, process.env, homedir());

/** Takes the global settings, and keeps them in the file when they changed. */
const configure = (s: GlobalSettings): void => {
  hub.configure(s);
  try {
    keepSaved(savedFile, s);
  } catch (err) {
    streamDeck.logger.error(`No se pudieron guardar los ajustes en ${savedFile}: ${(err as Error).message}`);
  }
};

streamDeck.actions.registerAction(new ClaudeAction(hub));
streamDeck.actions.registerAction(new TasksAction(hub));
streamDeck.actions.registerAction(new LimitsAction(hub));
streamDeck.actions.registerAction(new MachineAction(hub));
streamDeck.actions.registerAction(new ShortcutAction(hub));
streamDeck.settings.onDidReceiveGlobalSettings((ev) => configure(ev.settings));

await streamDeck.connect();
// A reinstall starts with no global settings: they come back from the file, and into every key's settings page.
const start = startSettings(await streamDeck.settings.getGlobalSettings(), readSaved(savedFile));
// Only the file's strings, as its settings type says.
if (start.restore) await streamDeck.settings.setGlobalSettings({ ...start.settings } as Record<string, string>);
configure(start.settings);
