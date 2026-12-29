import type { ButtonHTMLAttributes } from 'preact';
import type { BoardTask } from '../../../shared/types';
import { api } from '../api';
import { toast } from '../state';
import {
  IconBell,
  IconCheck,
  IconCheckDouble,
  IconClose,
  IconGear,
  IconNext,
  IconOpenOutside,
  IconPause,
  IconPencil,
  IconPlay,
  IconPlus,
  IconPrevious,
  IconQueue,
  IconReload,
  IconSend,
  IconSeparate,
  IconTerminal,
  IconTrash,
  IconUndo,
} from './icons';

// The actions of the «Agentes» board: one text and one icon each, the same wherever the action
// appears, and what each one asks of the hub. The card, the detail and the forms take them from here.

export const TASK_ACTIONS = {
  add: { label: 'Añadir', Icon: IconPlus },
  run: { label: 'Ejecutar ya', Icon: IconPlay },
  retry: { label: 'Reintentar', Icon: IconReload },
  seen: { label: 'Marcar como leída', Icon: IconCheckDouble },
  queue: { label: 'A la cola', Icon: IconQueue },
  save: { label: 'Guardar', Icon: IconCheck },
  done: { label: 'Marcar como hecha', Icon: IconCheck },
  back: { label: 'Reabrir', Icon: IconUndo },
  edit: { label: 'Editar', Icon: IconPencil },
  remove: { label: 'Quitar', Icon: IconTrash },
  separate: { label: 'Separar', Icon: IconSeparate },
  window: { label: 'Ver ventana', Icon: IconTerminal },
  open: { label: 'Abrir', Icon: IconOpenOutside },
  send: { label: 'Enviar', Icon: IconSend },
  previous: { label: 'Anterior', Icon: IconPrevious },
  next: { label: 'Siguiente', Icon: IconNext },
  pause: { label: 'Pausar la cola', Icon: IconPause },
  limits: { label: 'Límites de la cola', Icon: IconGear },
  waiting: { label: 'Te esperan', Icon: IconBell },
  close: { label: 'Cerrar', Icon: IconClose },
} as const;

export type TaskAction = keyof typeof TASK_ACTIONS;

/** An action's icon and its text (`label` when this place words it otherwise), for a button or a link of class `btn-act`. */
export function ActionLabel({ action, label }: { action: TaskAction; label?: string }) {
  const { label: own, Icon } = TASK_ACTIONS[action];
  return (
    <>
      <Icon />
      <span>{label ?? own}</span>
    </>
  );
}

/** A button that carries out an action of the board. */
export function ActionButton({ action, label, class: cls = '', ...rest }: { action: TaskAction; label?: string; class?: string } & Omit<ButtonHTMLAttributes, 'class' | 'label' | 'action'>) {
  return (
    <button type="button" class={`btn btn-act ${cls}`} {...rest}>
      <ActionLabel action={action} label={label} />
    </button>
  );
}

/** A call to a task's route; what fails is a notice. */
async function call(path: string, body?: unknown, method?: 'DELETE'): Promise<BoardTask | null> {
  try {
    return await api<BoardTask>(path, body, method);
  } catch (err) {
    toast((err as Error).message, 'error');
    return null;
  }
}

/** What the actions on a task ask of the hub, which sends back the board as it then stands. */
export const taskCalls = {
  /** «Ejecutar ya» and «Reintentar»: a launch that fails says why. */
  run: (t: BoardTask) => void call(`/api/tasks/${t.id}/run`, {}).then((r) => r?.error && toast(`No se ha podido lanzar: ${r.error}`, 'error')),
  /** «Marcar como leída»: every finished turn the card waits for counts as seen. */
  seen: (t: BoardTask) => void call(`/api/tasks/${t.id}/seen`, {}),
  done: (t: BoardTask) => void call(`/api/tasks/${t.id}/move`, { to: 'done' }),
  back: (t: BoardTask) => void call(`/api/tasks/${t.id}/move`, { to: 'doing' }),
  remove: (t: BoardTask) => void call(`/api/tasks/${t.id}`, undefined, 'DELETE'),
  /** «Separar»: the card leaves its family; those it opened stay with it. */
  separate: (t: BoardTask) => void call(`/api/tasks/${t.id}/separate`, {}),
};
