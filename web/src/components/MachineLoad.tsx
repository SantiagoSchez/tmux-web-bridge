import { loadLine, loadWarning } from '../../../shared/board';
import type { LaunchSource } from '../launchSource';

/**
 * A machine's tasks in course against its limit, «3/10 en curso»: in red, and saying so, at the
 * limit or over it. It only informs: nothing is disabled for it.
 */
export function MachineLoad({ source, host }: { source: Pick<LaunchSource, 'loadOf'>; host: string }) {
  const load = source.loadOf(host);
  if (!load) return null;
  return <span class={loadWarning(load) ? 'machine-load full' : 'machine-load'}>{loadLine(load)}</span>;
}
