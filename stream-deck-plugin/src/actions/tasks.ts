import type { KeyDownEvent } from '@elgato/streamdeck';
import { tasksView, type KeyView } from '../keys.js';
import { StatusAction } from './status-action.js';

// «Tareas»: the board's Inbox and Doing; a press opens the board.
export class TasksAction extends StatusAction {
  override readonly manifestId = 'dev.twb.status.tasks';

  protected view(): KeyView {
    return tasksView(this.hub.view);
  }

  override async onKeyDown(ev: KeyDownEvent): Promise<void> {
    if (ev.action.isKey()) await this.open(ev.action, '#/tasks');
  }
}
