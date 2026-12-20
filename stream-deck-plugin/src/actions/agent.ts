import type { DidReceiveSettingsEvent, KeyDownEvent, KeyUpEvent, WillDisappearEvent } from '@elgato/streamdeck';
import streamDeck from '@elgato/streamdeck';
import { spaceChoices, machineChoices, type Choice } from '../choices.js';
import { agentView, FASTEST_FRAME_MS, waitingPanes, type AgentSettings, type KeyView } from '../keys.js';
import type { PluginPane } from '../poll.js';
import { nextInTurn, paneKey, type PaneKey } from '../turn.js';
import { StatusAction, text, type Key, type Settings } from './status-action.js';

/** Held this long, the press is a long one. */
export const LONG_PRESS_MS = 500;

const ANY: Choice = { label: 'Todas', value: '' };

const agentSettings = (s: Settings): AgentSettings => ({ host: text(s, 'host'), space: text(s, 'space'), mascot: text(s, 'mascot') });

// «Agente esperando»: the mascot of the agent the panes report, in the pose of what they do, and
// the panes that wait for the owner. A short press opens the most urgent; a long one the next in
// turn. Its UUID keeps the name the action had when it showed Claude Code alone, so the keys
// already placed keep their place and settings.
export class AgentAction extends StatusAction {
  override readonly manifestId = 'dev.twb.status.claude';
  protected override readonly animate = FASTEST_FRAME_MS;
  /** The pending press of each key: its long-press timer, and whether it fired. */
  private readonly presses = new Map<string, { timer: NodeJS.Timeout; long: boolean }>();
  /** The pane each key opened last, where its turn goes on from. */
  private readonly lastOpened = new Map<string, PaneKey>();

  // No label: the owner's title goes wherever the app puts it.
  protected view(s: Settings): KeyView {
    return agentView(this.hub.view, agentSettings(s), Date.now());
  }

  protected override choices(datasource: string, s: Settings): Choice[] | undefined {
    const st = this.hub.lastStatus;
    if (datasource === 'machines') return [ANY, ...machineChoices(st, text(s, 'host'))];
    if (datasource === 'spaces') return [ANY, ...spaceChoices(st, text(s, 'host'), text(s, 'space'))];
    return undefined;
  }

  override onDidReceiveSettings(ev: DidReceiveSettingsEvent): void {
    super.onDidReceiveSettings(ev);
    // The space list follows the chosen machine.
    if (streamDeck.ui.action?.id === ev.action.id) void this.sendChoices('spaces', ev.payload.settings);
  }

  override onKeyDown(ev: KeyDownEvent): void {
    const action = ev.action;
    if (!action.isKey()) return;
    this.cancel(action.id);
    const press = {
      long: false,
      timer: setTimeout(() => {
        press.long = true;
        void this.openNext(action);
      }, LONG_PRESS_MS),
    };
    this.presses.set(action.id, press);
  }

  override onKeyUp(ev: KeyUpEvent): void {
    const press = this.presses.get(ev.action.id);
    this.cancel(ev.action.id);
    if (press && !press.long && ev.action.isKey()) void this.openFirst(ev.action);
  }

  override onWillDisappear(ev: WillDisappearEvent): void {
    super.onWillDisappear(ev);
    this.cancel(ev.action.id);
    this.lastOpened.delete(ev.action.id);
  }

  private cancel(id: string): void {
    const press = this.presses.get(id);
    if (press) clearTimeout(press.timer);
    this.presses.delete(id);
  }

  private panes(action: Key) {
    const view = this.hub.view;
    return view.kind === 'ok' ? waitingPanes(view.status, agentSettings(this.settingsOf(action))) : [];
  }

  private async openFirst(action: Key): Promise<void> {
    await this.openPane(action, this.panes(action)[0]);
  }

  private async openNext(action: Key): Promise<void> {
    await this.openPane(action, nextInTurn(this.panes(action), this.lastOpened.get(action.id) ?? null));
  }

  private async openPane(action: Key, pane: PluginPane | undefined): Promise<void> {
    if (!pane) return action.showAlert();
    this.lastOpened.set(action.id, paneKey(pane));
    await this.open(action, pane.link);
  }
}
