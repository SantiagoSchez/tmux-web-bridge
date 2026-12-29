import { useEffect, useState } from 'preact/hooks';
import { isTaskLimit, TASK_LIMIT_MIN } from '../../../shared/board';
import type { TaskSettings } from '../../../shared/types';
import { panelLaunchSource } from '../panelLaunchSource';
import { hosts, toast, wsStatus } from '../state';
import { loadOf } from '../taskBoard';
import { hub } from '../ws';
import { IconClose } from './icons';
import { MachineLoad } from './MachineLoad';
import { Sheet } from './Sheet';
import { TASK_ACTIONS } from './taskActions';

/**
 * «Límites de la cola»: a row per machine with its tasks in course and its limit, and the pause
 * of every queue. The same on every device: the hub keeps them, and ignores a limit that is not
 * a whole number from 1.
 */
export function TaskLimits({ settings, close }: { settings: TaskSettings; close: () => void }) {
  const send = (patch: Partial<TaskSettings>) => {
    if (wsStatus.value !== 'open') return toast('Sin conexión con el servidor central: no se ha cambiado', 'error');
    // The change alone: the rest may have changed on another device since these were drawn.
    hub.send({ t: 'settings', settings: { tasks: patch } });
  };
  return (
    <Sheet title={TASK_ACTIONS.limits.label} class="tb-limits" action={{ label: 'Cerrar', icon: <IconClose size={18} />, onClick: close }} onClose={close}>
      <p class="settings-state small">La cola lanza en cada máquina hasta su límite de tareas en curso. «Ejecutar ya» lanza también por encima.</p>
      {hosts.value.map((h) => (
        <LimitField key={h.id} name={h.name} host={h.id} value={loadOf(h.id).limit} onSave={(v) => send({ limits: { [h.id]: v } })} />
      ))}
      <label class="kb-check tb-pause">
        <input type="checkbox" checked={settings.paused} onChange={(e) => send({ paused: e.currentTarget.checked })} />
        <TASK_ACTIONS.pause.Icon />
        {TASK_ACTIONS.pause.label}
      </label>
    </Sheet>
  );
}

/** A machine's limit, sent when it changes; anything but a whole number from 1 goes back to the hub's value. */
function LimitField({ name, host, value, onSave }: { name: string; host: string; value: number; onSave: (v: number) => void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const commit = () => {
    const v = Number(text);
    if (isTaskLimit(v)) {
      if (v !== value) onSave(v);
      return;
    }
    toast(`El límite es un número entero de ${TASK_LIMIT_MIN} en adelante`, 'error');
    setText(String(value));
  };
  return (
    <label class="tb-limit">
      <span class="tb-limit-name">
        <span>{name}</span>
        <span class="small">
          <MachineLoad source={panelLaunchSource} host={host} />
        </span>
      </span>
      <input
        class="text-input"
        type="number"
        inputMode="numeric"
        min={TASK_LIMIT_MIN}
        value={text}
        onInput={(e) => setText(e.currentTarget.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && commit()}
      />
    </label>
  );
}
