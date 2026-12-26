import { useEffect, useState } from 'preact/hooks';
import { TASK_LIMIT_MAX, TASK_LIMIT_MIN } from '../../../shared/board';
import type { TaskSettings } from '../../../shared/types';
import { toast, wsStatus } from '../state';
import { hub } from '../ws';
import { IconClose } from './icons';
import { Sheet } from './Sheet';
import { TASK_ACTIONS } from './taskActions';

/** «Límites de la cola»: its limits and its pause, the same on every device: the hub keeps them, and ignores a limit out of range. */
export function TaskLimits({ settings, close }: { settings: TaskSettings; close: () => void }) {
  const send = (patch: Partial<TaskSettings>) => {
    if (wsStatus.value !== 'open') return toast('Sin conexión con el servidor central: no se ha cambiado', 'error');
    // The change alone: the rest may have changed on another device since these were drawn.
    hub.send({ t: 'settings', settings: { tasks: patch } });
  };
  return (
    <Sheet title={TASK_ACTIONS.limits.label} class="tb-limits" action={{ label: 'Cerrar', icon: <IconClose size={18} />, onClick: close }} onClose={close}>
      <LimitField label="Tareas en curso, como mucho" value={settings.maxRunning} onSave={(v) => send({ maxRunning: v })} />
      <LimitField label="Por máquina" value={settings.maxPerMachine} onSave={(v) => send({ maxPerMachine: v })} />
      <label class="kb-check tb-pause">
        <input type="checkbox" checked={settings.paused} onChange={(e) => send({ paused: e.currentTarget.checked })} />
        <TASK_ACTIONS.pause.Icon />
        {TASK_ACTIONS.pause.label}
      </label>
    </Sheet>
  );
}

/** A limit: a whole number from 1 to 20, sent when it changes; anything else goes back to the hub's value. */
function LimitField({ label, value, onSave }: { label: string; value: number; onSave: (v: number) => void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const commit = () => {
    const v = Number(text);
    if (Number.isInteger(v) && v >= TASK_LIMIT_MIN && v <= TASK_LIMIT_MAX) {
      if (v !== value) onSave(v);
      return;
    }
    toast(`Un número entero de ${TASK_LIMIT_MIN} a ${TASK_LIMIT_MAX}`, 'error');
    setText(String(value));
  };
  return (
    <label class="tb-limit">
      <span>{label}</span>
      <input
        class="text-input"
        type="number"
        inputMode="numeric"
        min={TASK_LIMIT_MIN}
        max={TASK_LIMIT_MAX}
        value={text}
        onInput={(e) => setText(e.currentTarget.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && commit()}
      />
    </label>
  );
}
