import type { KeyDownEvent } from '@elgato/streamdeck';
import { limitsAccountChoices, type Choice } from '../choices.js';
import { limitsView, type KeyView } from '../keys.js';
import { StatusAction, text, type Settings } from './status-action.js';

// «Límites de Claude»: one account's 5 h and weekly use, or every account in turn; a press opens the panel.
export class LimitsAction extends StatusAction {
  override readonly manifestId = 'dev.twb.status.limits';

  protected view(s: Settings, title: string): KeyView {
    return limitsView(this.hub.view, { account: text(s, 'account') }, title, Date.now());
  }

  protected override choices(datasource: string, s: Settings): Choice[] | undefined {
    return datasource === 'accounts' ? limitsAccountChoices(this.hub.lastStatus, text(s, 'account')) : undefined;
  }

  override async onKeyDown(ev: KeyDownEvent): Promise<void> {
    if (ev.action.isKey()) await this.open(ev.action, '#/');
  }
}
