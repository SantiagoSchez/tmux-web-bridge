// What the dictation tests share: the hub's dictation socket, which the test plays, and the
// browser's own fake microphone.

import type { Frame, Page, WebSocketRoute } from '@playwright/test';
import type { DictateClientMessage, DictateFallback, DictateServerMessage } from '../../shared/types';
import type { Bench, Client } from './fixtures';
import { DICTATION, TARGETS } from './samples';

/** One dictation socket the page opened. */
export class PlayedDictation {
  /** What the page sent on it, but for the sound. */
  readonly messages: DictateClientMessage[] = [];
  /** The frames of sound it sent, and their bytes. */
  frames = 0;
  bytes = 0;
  /** The page closed it. */
  closed = false;

  constructor(private readonly socket: WebSocketRoute) {
    socket.onMessage((data) => {
      if (typeof data === 'string') this.messages.push(JSON.parse(data) as DictateClientMessage);
      else {
        this.frames++;
        this.bytes += data.length;
      }
    });
    socket.onClose((code, reason) => {
      this.closed = true;
      void socket.close({ code, reason });
    });
  }

  get url(): URL {
    return new URL(this.socket.url());
  }

  /** The subprotocols it was opened with. */
  get protocols(): string[] {
    return this.socket.protocols();
  }

  private send(msg: DictateServerMessage): void {
    this.socket.send(JSON.stringify(msg));
  }

  phrase(text: string): void {
    this.send({ t: 'phrase', text });
  }

  done(text: string, fallback?: DictateFallback): void {
    this.send({ t: 'done', text, fallback });
  }

  /** The hub refuses the dictation, or it fails: an error, and the socket closes. */
  refuse(error: string): void {
    this.send({ t: 'error', error });
    void this.socket.close();
  }

  /** The connection is lost. */
  drop(): void {
    void this.socket.close({ code: 1011 });
  }
}

/**
 * Plays every dictation socket of the page and of its frames: `/ws/dictate`, with a pane or
 * `to=text`, and `/ws/ext/dictate`. Call before the page loads.
 */
export async function playDictation(page: Page): Promise<PlayedDictation[]> {
  const opened: PlayedDictation[] = [];
  await page.routeWebSocket(/\/ws\/(ext\/)?dictate/, (socket) => {
    opened.push(new PlayedDictation(socket));
  });
  return opened;
}

declare global {
  interface Window {
    /** Every track of every microphone the page opened. */
    micTracks: MediaStreamTrack[];
    /** Holds the microphone from opening until it is called. */
    openMicrophone?: () => void;
  }
}

/**
 * The browser's fake microphone, watched: `live` counts the tracks still capturing, and with
 * `held` it does not open until `open`. Call before the page loads.
 */
export async function microphone(page: Page, { held = false } = {}): Promise<{ opened: (at?: Page | Frame) => Promise<number>; live: (at?: Page | Frame) => Promise<number>; open: () => Promise<void> }> {
  // Chromium and Firefox are told by their launch options; Firefox does not know this permission.
  await page.context().grantPermissions(['microphone']).catch(() => {});
  await page.addInitScript((held) => {
    window.micTracks = [];
    if (typeof MediaDevices === 'undefined') return;
    const real = MediaDevices.prototype.getUserMedia;
    const gate = held ? new Promise<void>((resolve) => (window.openMicrophone = resolve)) : Promise.resolve();
    // On the prototype: WebKit may drop a property set on `navigator.mediaDevices` itself.
    MediaDevices.prototype.getUserMedia = async function (this: MediaDevices, constraints) {
      await gate;
      const stream = await real.call(this, constraints);
      window.micTracks.push(...stream.getTracks());
      return stream;
    };
  }, held);
  return {
    opened: (at = page) => at.evaluate(() => window.micTracks.length),
    live: (at = page) => at.evaluate(() => window.micTracks.filter((t) => t.readyState === 'live').length),
    open: () => page.evaluate(() => window.openMicrophone!()),
  };
}

/** Whether the browser runs an audio graph here, which is what hands the page the sound: Firefox needs a sound device for it. */
export function hearsSound(page: Page): Promise<boolean> {
  return page.evaluate(async () => {
    const audio = new AudioContext();
    await Promise.race([audio.resume(), new Promise((done) => setTimeout(done, 2000))]);
    const running = audio.state === 'running';
    void audio.close();
    return running;
  });
}

/** A microphone the browser has blocked for the site. */
export async function blockedMicrophone(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const getUserMedia = () => Promise.reject(new DOMException('refused', 'NotAllowedError'));
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
    if (typeof AudioWorkletNode === 'undefined') Object.assign(window, { AudioWorkletNode: class {} });
  });
}

/**
 * The shared dialog open in its client, on a hub with dictation on: `button` and `shortcut` are
 * the hub's settings, and with `held` the microphone does not open until `mics.open`.
 */
export async function dictatingDialog(
  client: Client,
  { held, button = DICTATION.button, shortcut = DICTATION.shortcut, ...bench }: Bench & { held?: boolean; button?: string; shortcut?: string } = {},
) {
  const sockets = await playDictation(client.page);
  const mics = await microphone(client.page, { held });
  await client.load(undefined, { targets: { ...TARGETS, dictation: { ...DICTATION, button, shortcut } }, ...bench });
  const frame = await client.openLoaded();
  const named = (name: string) => frame.getByRole('button', { name, exact: true });
  return {
    sockets,
    mics,
    frame,
    prompt: frame.getByRole('textbox', { name: 'Prompt' }),
    /** The 🎤 of tap mode, as it looks in each phase. */
    mic: named('Dictar'),
    recording: named('Parar el dictado'),
    finishing: named('Terminando el dictado'),
    /** Where the dialog says what it has to about a dictation. */
    said: frame.getByRole('status'),
    /** The folder a task needs. */
    async chooseShop() {
      await frame.getByRole('combobox', { name: 'Carpeta' }).click();
      await frame.getByRole('option', { name: /^shop/ }).click();
    },
  };
}
