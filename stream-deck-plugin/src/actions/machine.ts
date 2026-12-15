import type { KeyDownEvent } from '@elgato/streamdeck';
import { machineChoices, type Choice } from '../choices.js';
import { machineView, type KeyView, type MachineSettings, type Metric } from '../keys.js';
import { StatusAction, text, type Settings } from './status-action.js';

const METRICS: readonly string[] = ['cpu', 'mem', 'temp', 'disk'] satisfies Metric[];
const metric = (v: string | undefined): Metric | undefined => (v !== undefined && METRICS.includes(v) ? (v as Metric) : undefined);

function machineSettings(s: Settings): MachineSettings {
  const second = text(s, 'second');
  return { host: text(s, 'host'), first: metric(text(s, 'first')), second: second === 'none' ? 'none' : metric(second) };
}

// «Máquina»: one machine's state and one or two of its values; a press opens the machine's first
// window, or the panel when the hub gives none (a machine not connected, an older hub).
export class MachineAction extends StatusAction {
  override readonly manifestId = 'dev.twb.status.machine';

  protected view(s: Settings, titled: boolean): KeyView {
    return machineView(this.hub.view, machineSettings(s), titled);
  }

  protected override choices(datasource: string, s: Settings): Choice[] | undefined {
    return datasource === 'machines' ? machineChoices(this.hub.lastStatus, text(s, 'host')) : undefined;
  }

  override async onKeyDown(ev: KeyDownEvent): Promise<void> {
    if (!ev.action.isKey()) return;
    const view = this.hub.view;
    const host = text(this.settingsOf(ev.action), 'host');
    const link = view.kind === 'ok' ? view.status.machines.find((m) => m.id === host)?.link : undefined;
    await this.open(ev.action, link ?? '#/');
  }
}
