import streamDeck, { type DidReceiveSettingsEvent, type KeyDownEvent } from '@elgato/streamdeck';
import { folderChoices, machineChoices, type Choice } from '../choices.js';
import { shortcutLink, shortcutView, type KeyView, type ShortcutSettings } from '../keys.js';
import { StatusAction, text, type Settings } from './status-action.js';

function shortcutSettings(s: Settings): ShortcutSettings {
  return { host: text(s, 'host'), folder: text(s, 'folder'), sub: text(s, 'sub') };
}

// «Atajo»: a folder of «Nuevo espacio» of one machine. A press opens the panel link of that
// folder, and the panel (web/src/openFolder.ts), with the owner's session, opens its space or goes
// to it: the plugin's token only reads.
export class ShortcutAction extends StatusAction {
  override readonly manifestId = 'dev.twb.status.shortcut';

  protected view(s: Settings, titled: boolean): KeyView {
    return shortcutView(this.hub.view, shortcutSettings(s), titled);
  }

  protected override choices(datasource: string, s: Settings): Choice[] | undefined {
    const st = this.hub.lastStatus;
    if (datasource === 'machines') return machineChoices(st, text(s, 'host'));
    if (datasource === 'folders') return folderChoices(st, text(s, 'host'), text(s, 'folder'));
    return undefined;
  }

  override onDidReceiveSettings(ev: DidReceiveSettingsEvent): void {
    super.onDidReceiveSettings(ev);
    // The folder list follows the chosen machine.
    if (streamDeck.ui.action?.id === ev.action.id) void this.sendChoices('folders', ev.payload.settings);
  }

  override async onKeyDown(ev: KeyDownEvent): Promise<void> {
    if (!ev.action.isKey()) return;
    const link = shortcutLink(this.hub.view, shortcutSettings(this.settingsOf(ev.action)));
    if (link === null) return ev.action.showAlert();
    await this.open(ev.action, link);
  }
}
