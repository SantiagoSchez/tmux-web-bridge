// The dialogs the content script has opened: what each is about, under a key of its own that
// only its address carries. The service worker answers the dialog's page alone, by that key, so
// a site that shows the page by itself gets nothing.
import type { LaunchItem, Source } from './types';

/** An opened dialog: what it is about, and the card or issue once the panel has read it. */
export interface Opening {
  source: Source;
  item?: LaunchItem;
}

/** What is used of chrome.storage.session: it outlives the service worker, and no web page reads it. */
export interface OpeningArea {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(key: string): Promise<void>;
}

const REFUSED = 'Este diálogo ya no es válido: ciérralo y vuelve a abrirlo.';

export function createOpenings(area: OpeningArea, extensionId: string) {
  const slot = (key: string) => `opening:${key}`;
  // The dialog's page, as the sender of its messages says it (never its dynamic address).
  const page = `chrome-extension://${extensionId}/shell.html`;
  return {
    async open(source: Source): Promise<string> {
      const key = crypto.randomUUID();
      await area.set({ [slot(key)]: { source } });
      return key;
    },
    /** The opening of `key`, for the extension's dialog page alone. */
    async admit(key: unknown, sender: { id?: string; url?: string }): Promise<Opening> {
      if (sender.id !== extensionId || sender.url?.split(/[?#]/)[0] !== page || typeof key !== 'string') throw new Error(REFUSED);
      const opening = (await area.get(slot(key)))[slot(key)] as Opening | undefined;
      if (!opening) throw new Error(REFUSED);
      return opening;
    },
    keep: (key: string, opening: Opening): Promise<void> => area.set({ [slot(key)]: opening }),
    drop: (key: string): Promise<void> => area.remove(slot(key)),
  };
}
