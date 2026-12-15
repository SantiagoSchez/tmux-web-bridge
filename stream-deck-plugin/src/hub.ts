import { execFile } from 'node:child_process';
import streamDeck from '@elgato/streamdeck';
import { protocolLink } from '../../shared/panel-links.js';
import type { PluginStatus, PollView } from './poll.js';
import { Poller } from './poller.js';

// The plugin's one connection to the hub, shared by every action: the poller, the latest status
// it got, and opening a panel link.

/**
 * Has the operating system open a link, through the app registered for its scheme: the SDK's
 * openUrl takes every URL to the default browser, and does not support custom schemes such as
 * web+twb. Never through a shell: the link carries a pane link the hub gave.
 */
export function openWithSystem(url: string): Promise<void> {
  const windows = process.platform === 'win32';
  return new Promise((resolve, reject) => {
    execFile(windows ? 'explorer.exe' : 'open', [url], (err) => {
      // explorer.exe exits with 1 even when it opened the link: there, only a command that did not run failed.
      if (err && (!windows || typeof err.code === 'string')) reject(err);
      else resolve();
    });
  });
}

/** The plugin's global settings, edited from any key's settings page, as the Stream Deck stores them. */
export interface GlobalSettings {
  hubUrl?: unknown;
  token?: unknown;
  /** «Abrir en»: 'app' opens links through the web+twb protocol; anything else, the browser. */
  openIn?: unknown;
}

export class Hub {
  readonly poller: Poller;
  /** The latest status the hub gave, kept while it cannot be read: the pickers offer its machines. */
  lastStatus: PluginStatus | undefined;
  /** Open links in the installed panel app, through the web+twb protocol, instead of the browser. */
  private inApp = false;
  /** The address and token last given to the poller. */
  private configured: { hubUrl: string; token: string } | null = null;
  private readonly listeners: (() => void)[] = [];

  private readonly openUrl: (url: string) => Promise<void>;
  private readonly openApp: (url: string) => Promise<void>;
  private readonly onError: (err: unknown) => void;

  constructor(opts: { openUrl?: (url: string) => Promise<void>; openWithSystem?: (url: string) => Promise<void>; onError?: (err: unknown) => void } = {}) {
    this.openUrl = opts.openUrl ?? ((url) => streamDeck.system.openUrl(url));
    this.openApp = opts.openWithSystem ?? ((url) => openWithSystem(url).catch((err: unknown) => void streamDeck.logger.error(`No se pudo abrir ${url}: ${(err as Error).message}`)));
    this.onError = opts.onError ?? ((err) => streamDeck.logger.error(`No se pudo dibujar una tecla: ${(err as Error).message}`));
    this.poller = new Poller((view) => this.changed(view));
  }

  get view(): PollView {
    return this.poller.view;
  }

  /** Takes the global settings: the hub's address and token for the poller, and where links open. */
  configure(s: GlobalSettings): void {
    this.inApp = s.openIn === 'app';
    const hubUrl = typeof s.hubUrl === 'string' ? s.hubUrl : '';
    const token = typeof s.token === 'string' ? s.token : '';
    // The keys start over only for another hub or token, not when «Abrir en» alone changes.
    if (hubUrl === this.configured?.hubUrl && token === this.configured.token) return;
    this.configured = { hubUrl, token };
    this.poller.configure(hubUrl, token);
  }

  /** Called whenever the keys' view changes. */
  onChange(fn: () => void): void {
    this.listeners.push(fn);
  }

  /**
   * Opens a panel link (`#/…`): on the hub's address with the default browser, which hands it to
   * the installed app when it captures links; or, with «Abrir en» set to the app, as a web+twb
   * link the operating system opens, which hands it to the app that registered the protocol.
   */
  open(link: string): Promise<void> {
    return this.inApp ? this.openApp(protocolLink(link)) : this.openUrl(`${this.poller.hubUrl}/${link}`);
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
