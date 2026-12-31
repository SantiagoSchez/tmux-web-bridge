import { useEffect, useRef } from 'preact/hooks';
import { canSeparate, openWithAgent } from '../../../shared/board';
import type { BoardTask } from '../../../shared/types';
import { openWindow } from '../router';
import { dialog, taskLayer, type MenuItem } from '../state';
import { IconMore } from './icons';
import { TASK_ACTIONS, type TaskAction } from './taskActions';
import { taskCalls } from './taskCalls';
import type { TaskView } from './TaskCard';

// The «⋯» menu of a task, the same on its card and its detail (design D3): the actions neither
// shows, and the only place where a task is marked as done.

/** What can be done to a task from its menu, as it stands. Nothing while it launches. */
function items(t: BoardTask, view: TaskView): MenuItem[] {
  const item = (action: TaskAction, run: () => void, danger = false): MenuItem => {
    const { label, Icon } = TASK_ACTIONS[action];
    return { label, icon: <Icon />, run, danger };
  };
  const open = { ...item('window', () => openWindow(t.host, t.window!.window, view.found!.pane?.id ?? null)), label: view.see };
  const remove = item('remove', () => taskCalls.remove(t), true);
  const separate = canSeparate(t) ? [item('separate', () => taskCalls.separate(t))] : [];
  if (t.column === 'inbox') return t.launching ? [] : [item('edit', () => (taskLayer.value = { kind: 'edit', task: t })), ...separate, remove];
  const see = view.found && t.window ? [open] : [];
  if (t.column === 'doing') return [...see, item('done', () => taskCalls.done(t)), ...separate];
  // A session goes back only to a window that is there, and a window with an agent keeps its task.
  const back = t.origin.kind !== 'session' || !!view.found;
  return [...see, ...(back ? [item('back', () => taskCalls.back(t))] : []), ...separate, ...(openWithAgent(t, view.host) ? [] : [remove])];
}

/** The «⋯» button of a task, and nothing when its menu would be empty. */
export function TaskMenuButton({ t, view }: { t: BoardTask; view: TaskView }) {
  const button = useRef<HTMLButtonElement>(null);
  /** This button opened the menu that is open. */
  const opened = useRef(false);
  const open = dialog.value?.kind === 'menu' && dialog.value.task === t.id;
  // Closing the menu leaves the focus nowhere: it goes back to the button.
  useEffect(() => {
    if (open || !opened.current) return;
    opened.current = false;
    if (document.activeElement === document.body) button.current?.focus({ preventScroll: true });
  }, [open]);
  const menu = items(t, view);
  if (!menu.length) return null;
  return (
    <button
      ref={button}
      type="button"
      class="tb-more"
      aria-label={`Más acciones de «${t.origin.title}»`}
      title="Más acciones"
      aria-haspopup="dialog"
      onClick={(e) => {
        opened.current = true;
        dialog.value = { kind: 'menu', title: t.origin.title, items: menu, task: t.id };
        // Opened with the keyboard (a click of no press): the menu takes the focus, which is at its end of the page.
        if (e.detail === 0) requestAnimationFrame(() => document.querySelector<HTMLElement>('.sheet .menu-item:not(:disabled)')?.focus());
      }}
    >
      <IconMore />
    </button>
  );
}
