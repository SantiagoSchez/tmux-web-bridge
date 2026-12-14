import streamDeck from '@elgato/streamdeck';
import type { PluginStatus, PollView } from './poll.js';
import { Poller } from './poller.js';

// The plugin's one connection to the hub, shared by every action: the poller, the latest status
// it got, and opening a panel link.

export class Hub {
  readonly poller: Poller;
  /** The latest status the hub gave, kept while it cannot be read: the pickers offer its machines. */
  lastStatus: PluginStatus | undefined;
  private readonly listeners: (() => void)[] = [];

  private readonly openUrl: (url: string) => Promise<void>;
  private readonly onError: (err: unknown) => void;

  constructor(opts: { openUrl?: (url: string) => Promise<void>; onError?: (err: unknown) => void } = {}) {
    this.openUrl = opts.openUrl ?? ((url) => streamDeck.system.openUrl(url));
    this.onError = opts.onError ?? ((err) => streamDeck.logger.error(`No se pudo dibujar una tecla: ${(err as Error).message}`));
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
    // Each on its own: a key that fails to draw must not leave the others behind, nor end the
    // plugin, whose SDK exits on a second uncaught error.
    for (const fn of this.listeners) {
      try {
        fn();
      } catch (err) {
        this.onError(err);
      }
    }
  }
}
