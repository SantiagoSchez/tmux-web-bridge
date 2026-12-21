import type { KeyDownEvent } from '@elgato/streamdeck';
import { limitsAccountChoices, type Choice } from '../choices.js';
import { ALL_ACCOUNTS, limitsView, nextRotation, rotationTurn, START_ROTATION, type KeyView, type Rotation } from '../keys.js';
import { StatusAction, text, type Key, type Settings } from './status-action.js';

// «Límites de las cuentas»: one account's 5 h and weekly use, or every account in turn («Todas»). A
// press opens the panel, or moves a «Todas» key to the next account.
export class LimitsAction extends StatusAction {
  override readonly manifestId = 'dev.twb.status.limits';
  /** Where each «Todas» key's turn stands, kept when it leaves the screen, as the title is. */
  private readonly rotations = new Map<string, Rotation>();

  protected view(s: Settings, titled: boolean, id: string): KeyView {
    return limitsView(this.hub.view, { account: text(s, 'account') }, titled, rotationTurn(this.rotations.get(id) ?? START_ROTATION, Date.now()));
  }

  protected override choices(datasource: string, s: Settings): Choice[] | undefined {
    return datasource === 'accounts' ? limitsAccountChoices(this.hub.lastStatus, text(s, 'account')) : undefined;
  }

  override async onKeyDown(ev: KeyDownEvent): Promise<void> {
    if (!ev.action.isKey()) return;
    if (text(this.settingsOf(ev.action), 'account') === ALL_ACCOUNTS) return this.rotate(ev.action);
    await this.open(ev.action, '#/');
  }

  /** A press on a «Todas» key: the next account at once, or the alert when there is none to show. */
  private async rotate(action: Key): Promise<void> {
    const view = this.hub.view;
    if (view.kind !== 'ok' || !view.status.accounts?.length) return action.showAlert();
    this.rotations.set(action.id, nextRotation(this.rotations.get(action.id) ?? START_ROTATION, Date.now()));
    this.draw(action);
  }
}
