import type { KeyDownEvent } from '@elgato/streamdeck';
import { tasksView, type KeyView } from '../keys.js';
import { StatusAction, type Settings } from './status-action.js';

// «Agentes»: the board's tasks queued and under way; a press opens the board.
export class TasksAction extends StatusAction {
  override readonly manifestId = 'dev.twb.status.tasks';

  protected view(_s: Settings, titled: boolean): KeyView {
    return tasksView(this.hub.view, titled);
  }

  override async onKeyDown(ev: KeyDownEvent): Promise<void> {
    if (ev.action.isKey()) await this.open(ev.action, '#/tasks');
  }
}
