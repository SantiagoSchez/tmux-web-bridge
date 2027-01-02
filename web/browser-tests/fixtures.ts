// What every browser test starts from: the two servers, and the client page opened on them.

import { inflateSync } from 'node:zlib';
import { test as base, type Frame, type Page } from '@playwright/test';
import { BRANCHES, queued, TARGETS } from './samples';
import { clientServer, hubServer, type TestServer } from './servers';

export { expect } from '@playwright/test';

/** What the client's window was sent, kept for the tests. */
declare global {
  interface Window {
    received: unknown[];
  }
}

/** An answer of the client's own server: with a `status` over 399, `json` is `{ error, action? }`. */
export interface Reply {
  status?: number;
  json: unknown;
}

/** What the client of a test answers with, in place of the samples. */
export interface Bench {
  targets?: unknown;
  item?: unknown;
  /** What the client kept from before. */
  remembered?: unknown;
  /** Added to `init`. */
  options?: Record<string, unknown>;
  context?: () => Reply | Promise<Reply>;
  branches?: (body: { host: string; target: unknown }) => Reply | Promise<Reply>;
  add?: (body: Record<string, unknown>) => Reply | Promise<Reply>;
}

/** The client page, and the dialog it shows. */
export class Client {
  /** What the client's server was asked, in order. */
  readonly asked: { path: string; body?: Record<string, unknown> }[] = [];

  constructor(
    readonly page: Page,
    readonly hub: string,
    private readonly origin: string,
  ) {}

  /** The same client on another page, as of a phone. */
  on(page: Page): Client {
    return new Client(page, this.hub, this.origin);
  }

  /** Loads the client's own page; `theme` is the one it gives the dialog, else its own. */
  async load(theme?: 'light' | 'dark', bench: Bench = {}): Promise<void> {
    await this.page.route(`${this.origin}/twb/*`, async (route) => {
      const path = new URL(route.request().url()).pathname;
      const body = route.request().postDataJSON() ?? undefined;
      this.asked.push({ path, body });
      const reply: Reply =
        path === '/twb/context'
          ? ((await bench.context?.()) ?? { json: { targets: bench.targets ?? TARGETS, item: bench.item } })
          : path === '/twb/branches'
            ? ((await bench.branches?.(body)) ?? { json: BRANCHES })
            : ((await bench.add?.(body)) ?? { json: queued(body) });
      await route.fulfill({ status: reply.status ?? 200, json: reply.json });
    });
    await this.page.addInitScript(
      ({ options, remembered }) => {
        if (window !== window.top) return;
        window.received = [];
        addEventListener('message', (ev) => window.received.push(ev.data));
        Object.assign(window, { options });
        // Once per tab: what the dialog gives to keep later is not overwritten on a reload.
        if (remembered && !sessionStorage.getItem('seeded')) {
          localStorage.setItem('twb', JSON.stringify(remembered));
          sessionStorage.setItem('seeded', 'yes');
        }
      },
      { options: bench.options, remembered: bench.remembered },
    );
    await this.page.goto(theme ? `${this.origin}/?theme=${theme}` : this.origin);
  }

  /** Presses the client's button and waits for the dialog to be drawn. */
  async open(button = 'Añadir tarea a twb'): Promise<Frame> {
    await this.page.getByRole('button', { name: button }).click();
    const frame = await this.frame();
    await frame.getByRole('dialog').first().waitFor();
    return frame;
  }

  /** As `open`, with the machines read and in the form. */
  async openLoaded(button?: string): Promise<Frame> {
    const frame = await this.open(button);
    await frame.getByRole('combobox', { name: 'Carpeta' }).filter({ hasNotText: 'Cargando' }).waitFor();
    return frame;
  }

  /** Sends the open dialog a message of its client, as its page would. */
  async tell(message: Record<string, unknown>): Promise<void> {
    await this.page.evaluate(
      ({ hub, message }) => document.querySelector('iframe')!.contentWindow!.postMessage({ twb: 'launch-dialog', ...message }, hub),
      { hub: this.hub, message },
    );
  }

  /** What the client's server was asked to add. */
  added(): Record<string, unknown>[] {
    return this.asked.filter((a) => a.path === '/twb/add').map((a) => a.body!);
  }

  /** The messages of the dialog of one type, in order. */
  async messages(type: string): Promise<Record<string, unknown>[]> {
    return (await this.received()).filter((m) => (m as { type?: string }).type === type) as Record<string, unknown>[];
  }

  /** The dialog's frame, once the client has added it. */
  async frame(): Promise<Frame> {
    const element = await this.page.waitForSelector('iframe', { state: 'attached' });
    return (await element.contentFrame())!;
  }

  received(): Promise<unknown[]> {
    return this.page.evaluate(() => window.received);
  }

  /** The colour on screen at a point of the window: red, green and blue. */
  async pixel(x: number, y: number): Promise<number[]> {
    const png = await this.page.screenshot({ clip: { x, y, width: 1, height: 1 }, scale: 'css' });
    const data: Buffer[] = [];
    for (let at = 8; at < png.length; at += 12 + png.readUInt32BE(at)) {
      if (png.toString('latin1', at + 4, at + 8) === 'IDAT') data.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
    }
    // One pixel: whatever filter its row has, with no neighbour its bytes are the colour's own.
    return [...inflateSync(Buffer.concat(data)).subarray(1, 4)];
  }
}

export const test = base.extend<{ client: Client }, { servers: { hub: TestServer; client: TestServer } }>({
  servers: [
    async ({}, use) => {
      const hub = await hubServer();
      const client = await clientServer(hub.origin);
      await use({ hub, client });
      await client.close();
      await hub.close();
    },
    { scope: 'worker' },
  ],
  client: async ({ page, servers }, use) => {
    servers.hub.forget();
    servers.client.forget();
    await use(new Client(page, servers.hub.origin, servers.client.origin));
  },
});
