import streamDeck from '@elgato/streamdeck';
import type { HubStatus } from '../../shared/types.js';
import type { PollView } from './poll.js';
import { Poller } from './poller.js';

// The plugin's one connection to the hub, shared by every action: the poller, the latest status
// it got, and opening a panel link.

export class Hub {
  readonly poller: Poller;
  /** The latest status the hub gave, kept while it cannot be read: the pickers offer its machines. */
  lastStatus: HubStatus | undefined;
  private readonly listeners: (() => void)[] = [];

  constructor(private readonly openUrl: (url: string) => Promise<void> = (url) => streamDeck.system.openUrl(url)) {
    this.poller = new Poller((view) => this.changed(view));
  }

  get view(): PollView {
    return this.poller.view;
  }

  /** Called whenever the keys' view changes. */
  onChange(fn: () => void): void {
    this.listeners.push(fn);
  }

  /** Opens a panel link (`#/…`) on the hub, in the installed app when the browser hands it over. */
  open(link: string): Promise<void> {
    return this.openUrl(`${this.poller.hubUrl}/${link}`);
  }

  private changed(view: PollView): void {
    if (view.kind === 'ok') this.lastStatus = view.status;
    for (const fn of this.listeners) fn();
  }
}
