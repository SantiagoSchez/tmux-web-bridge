// What every browser test starts from: the two servers, and the client page opened on them.

import { inflateSync } from 'node:zlib';
import { test as base, type Frame, type Page } from '@playwright/test';
import { clientServer, hubServer, type TestServer } from './servers';

export { expect } from '@playwright/test';

/** What the client's window was sent, kept for the tests. */
declare global {
  interface Window {
    received: unknown[];
  }
}

/** The client page, and the dialog it shows. */
export class Client {
  constructor(
    readonly page: Page,
    readonly hub: string,
    private readonly origin: string,
  ) {}

  /** Loads the client's own page; `theme` is the one it gives the dialog, else its own. */
  async load(theme?: 'light' | 'dark'): Promise<void> {
    await this.page.addInitScript(() => {
      if (window !== window.top) return;
      window.received = [];
      addEventListener('message', (ev) => window.received.push(ev.data));
    });
    await this.page.goto(theme ? `${this.origin}/?theme=${theme}` : this.origin);
  }

  /** Presses the client's button and waits for the dialog to be drawn. */
  async open(): Promise<Frame> {
    await this.page.getByRole('button', { name: 'Añadir tarea a twb' }).click();
    const frame = await this.frame();
    await frame.getByRole('dialog').waitFor();
    return frame;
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
    await use(new Client(page, servers.hub.origin, servers.client.origin));
  },
});
