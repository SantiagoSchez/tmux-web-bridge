import streamDeck, { SingletonAction, type DidReceiveSettingsEvent, type KeyAction, type SendToPluginEvent, type TitleParametersDidChangeEvent, type WillAppearEvent, type WillDisappearEvent } from '@elgato/streamdeck';
import type { Choice } from '../choices.js';
import type { Hub } from '../hub.js';
import { titleShown, type KeyView } from '../keys.js';
import { keyImage } from '../svg.js';

/** The JSON object the Stream Deck stores a key's settings in (the SDK does not export its type). */
type Stored = WillAppearEvent['payload']['settings'];

/** A key of one of the plugin's actions. */
export type Key = KeyAction<Stored>;

/** A key's saved settings, as the Stream Deck stores them: read each field with `text()`. */
export type Settings = Readonly<Record<string, unknown>>;

/** A text setting, or undefined when it is missing or empty (a picker's «Todas»). */
export function text(s: Settings, key: string): string | undefined {
  const v = s[key];
  return typeof v === 'string' && v !== '' ? v : undefined;
}

/** How long after a frame is due its key is drawn, so that the clock is surely in the new frame. */
const FRAME_MARGIN_MS = 5;

// What every action of the plugin does the same way: it counts its keys on screen for the
// poller, keeps each key's settings and whether the app shows the owner's title on it, draws each
// key from the hub's status, and answers the pickers of its property inspector.
export abstract class StatusAction extends SingletonAction {
  protected readonly settings = new Map<string, Settings>();
  /**
   * The keys on which the Stream Deck app shows the owner's title, which then leave out their
   * label. Kept when the key leaves the screen: it comes back with the same id, and the app need
   * not send the title again.
   */
  private readonly titled = new Set<string>();
  /** The keys of this action on screen. */
  private readonly keys = new Map<string, Key>();
  /** The image each key shows, so a key is drawn again only when it changes. */
  private readonly drawn = new Map<string, string>();
  /** When the image each animated key shows changes next (its view's `nextFrameAt`). */
  private readonly nextFrameAt = new Map<string, number>();
  /** The animation's timer: one for the action, set to the earliest of those moments while a key is on screen. */
  private ticker: NodeJS.Timeout | null = null;

  constructor(protected readonly hub: Hub) {
    super();
    hub.onChange(() => this.drawAll());
  }

  /** What the key `id` with these settings shows, `titled` when the app shows the owner's title on it. */
  protected abstract view(s: Settings, titled: boolean, id: string): KeyView;

  /** The items of a picker (its `datasource`), or undefined for one this action does not have. */
  protected choices(_datasource: string, _s: Settings): Choice[] | undefined {
    return undefined;
  }

  override onWillAppear(ev: WillAppearEvent): void {
    this.settings.set(ev.action.id, ev.payload.settings);
    this.hub.poller.show(ev.action.id);
    if (!ev.action.isKey()) return;
    this.keys.set(ev.action.id, ev.action);
    this.draw(ev.action);
  }

  override onWillDisappear(ev: WillDisappearEvent): void {
    this.hub.poller.hide(ev.action.id);
    this.settings.delete(ev.action.id);
    this.keys.delete(ev.action.id);
    this.drawn.delete(ev.action.id);
    this.nextFrameAt.delete(ev.action.id);
    this.schedule();
  }

  override onDidReceiveSettings(ev: DidReceiveSettingsEvent): void {
    this.settings.set(ev.action.id, ev.payload.settings);
    if (ev.action.isKey()) this.draw(ev.action);
  }

  override onTitleParametersDidChange(ev: TitleParametersDidChangeEvent): void {
    if (titleShown(ev.payload.title, ev.payload.titleParameters.showTitle)) this.titled.add(ev.action.id);
    else this.titled.delete(ev.action.id);
    if (ev.action.isKey()) this.draw(ev.action);
  }

  override async onSendToPlugin(ev: SendToPluginEvent<Stored[string], Stored>): Promise<void> {
    const event = typeof ev.payload === 'object' && ev.payload !== null && !Array.isArray(ev.payload) ? ev.payload.event : undefined;
    if (typeof event !== 'string') return;
    await this.sendChoices(event, this.settings.get(ev.action.id) ?? {});
  }

  /** Sends a picker its items, when it belongs to this action. */
  protected async sendChoices(datasource: string, s: Settings): Promise<void> {
    const items = this.choices(datasource, s);
    if (items) await streamDeck.ui.sendToPropertyInspector({ event: datasource, items: items.map((c) => ({ label: c.label, value: c.value })) });
  }

  /** The key's settings, as last saved. */
  protected settingsOf(action: Key): Settings {
    return this.settings.get(action.id) ?? {};
  }

  /** Opens a panel link, or shows the alert mark when the hub is not set up or the link could not be opened. */
  protected async open(action: Key, link: string): Promise<void> {
    if (!this.hub.poller.hubUrl) return action.showAlert();
    try {
      await this.hub.open(link);
    } catch (err) {
      // «App instalada» with no app registered for web+twb: the operating system opened nothing.
      streamDeck.logger.error(`No se pudo abrir ${link}: ${(err as Error).message}`);
      await action.showAlert();
    }
  }

  private drawAll(): void {
    for (const key of this.keys.values()) this.render(key);
    this.schedule();
  }

  /** Draws the key again from its view, unless its image did not change. */
  protected draw(action: Key): void {
    this.render(action);
    this.schedule();
  }

  private render(action: Key): void {
    const view = this.view(this.settingsOf(action), this.titled.has(action.id), action.id);
    if (view.nextFrameAt === undefined) this.nextFrameAt.delete(action.id);
    else this.nextFrameAt.set(action.id, view.nextFrameAt);
    const image = keyImage(view);
    if (this.drawn.get(action.id) === image) return;
    this.drawn.set(action.id, image);
    void action.setImage(image);
  }

  /**
   * Sets the one timer to draw the keys when the first of their frames changes, or leaves none when
   * no key on screen moves. Run after every draw, since what a key shows decides its next frame.
   */
  private schedule(): void {
    if (this.ticker) clearTimeout(this.ticker);
    this.ticker = null;
    if (this.nextFrameAt.size === 0) return;
    const next = Math.min(...this.nextFrameAt.values());
    this.ticker = setTimeout(() => {
      this.ticker = null;
      this.drawAll();
    }, Math.max(next - Date.now(), 0) + FRAME_MARGIN_MS);
  }
}
