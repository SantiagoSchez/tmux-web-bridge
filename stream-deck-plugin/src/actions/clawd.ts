import type { KeyDownEvent } from '@elgato/streamdeck';
import { clawdView, FRAME_MS, type KeyView } from '../keys.js';
import { StatusAction, type Settings } from './status-action.js';

// «Clawd»: Claude Code's mascot, animated after what the panes do; a press opens the panel.
export class ClawdAction extends StatusAction {
  override readonly manifestId = 'dev.twb.status.clawd';
  protected override readonly animate = FRAME_MS;

  protected view(_s: Settings, title: string): KeyView {
    return clawdView(this.hub.view, title, Date.now());
  }

  override async onKeyDown(ev: KeyDownEvent): Promise<void> {
    if (ev.action.isKey()) await this.open(ev.action, '#/');
  }
}
