import { loadLine, loadWarning } from '../../../shared/board';
import { loadOf } from '../taskBoard';

/**
 * A machine's tasks in course against its limit, «3/10 en curso»: in red, and saying so, at the
 * limit or over it. It only informs: nothing is disabled for it.
 */
export function MachineLoad({ host }: { host: string }) {
  const load = loadOf(host);
  return <span class={loadWarning(load) ? 'machine-load full' : 'machine-load'}>{loadLine(load)}</span>;
}
