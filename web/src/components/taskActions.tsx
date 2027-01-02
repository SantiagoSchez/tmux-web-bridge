import type { ButtonHTMLAttributes } from 'preact';
import {
  IconBell,
  IconBroom,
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
// appears. The card, the detail, the forms and the dialog of other programs take them from here, so
// this asks nothing of the hub: what each action asks of it is in taskCalls.ts.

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
  clear: { label: 'Limpiar', Icon: IconBroom },
  separate: { label: 'Separar', Icon: IconSeparate },
  window: { label: 'Ver agente', Icon: IconTerminal },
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
