import type { RefObject } from 'preact';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { clearPlan, clearTexts } from '../../../shared/board-clear';
import { dialog, hosts, type Dialog } from '../state';
import { boardDrawn, boardFilter, shownTasks } from '../taskBoard';
import { filterName } from './BoardFilter';
import { ActionButton, TASK_ACTIONS } from './taskActions';
import { taskCalls } from './taskCalls';

// «Limpiar» of «Hechas»: it removes the tasks the column shows that nothing holds there
// (shared/board-clear.ts), once the owner confirms how many.

const planNow = () => clearPlan(shownTasks.value, boardDrawn.value.places, (host) => hosts.value.find((h) => h.id === host));

// What scrolls in «Hechas», not its section, so that Page Down then scrolls the cards (Tasks.tsx).
const focusColumn = () => document.querySelector<HTMLElement>('#tb-panel-done .tb-column-scroll')?.focus({ preventScroll: true });

/** The button, and nothing when there is nothing to remove. Stays mounted then, for the focus of a dialog still open. */
export function ClearDone() {
  const button = useRef<HTMLButtonElement>(null);
  /** The dialog this opened, until it is seen closed. */
  const asked = useRef<Dialog | null>(null);
  const current = dialog.value;
  const open = !!asked.current && current === asked.current;
  // Closing the dialog leaves the focus nowhere: it goes back to the button, or to its column.
  useEffect(() => {
    if (open || !asked.current) return;
    asked.current = null;
    if (document.activeElement !== document.body) return;
    if (button.current) button.current.focus({ preventScroll: true });
    else focusColumn();
  }, [open]);

  const press = (e: MouseEvent) => {
    // Worked out again: what the dialog counts is what is asked for.
    const plan = planNow();
    if (!plan.ids.length) return;
    asked.current = {
      kind: 'confirm',
      ...clearTexts(plan, boardFilter.value ? filterName() : undefined),
      confirm: TASK_ACTIONS.clear.label,
      danger: true,
      onSubmit: () => taskCalls.clearDone(plan.ids),
    };
    dialog.value = asked.current;
    // Opened with the keyboard (a click of no press): the dialog takes the focus, on the way out of it.
    if (e.detail === 0) requestAnimationFrame(() => document.querySelector<HTMLElement>('.sheet .sheet-actions .btn')?.focus());
  };

  return planNow().ids.length ? <ClearButton button={button} onClick={press} /> : null;
}

function ClearButton({ button, onClick }: { button: RefObject<HTMLButtonElement | null>; onClick: (e: MouseEvent) => void }) {
  // A button that goes with the focus on it hands it to its column. Read before it leaves the page.
  useLayoutEffect(() => {
    const el = button.current;
    return () => {
      if (document.activeElement === el) focusColumn();
    };
  }, []);
  return (
    <div class="tb-clear">
      <ActionButton ref={button} action="clear" aria-label={`${TASK_ACTIONS.clear.label} «Hechas»`} aria-haspopup="dialog" onClick={onClick} />
    </div>
  );
}
