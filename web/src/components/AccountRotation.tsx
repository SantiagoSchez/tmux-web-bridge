import { useEffect, useState } from 'preact/hooks';
import { sanitizeAccountRotation } from '../../../shared/rotation';
import type { AccountRotationSettings } from '../../../shared/types';
import { addAccount } from '../accounts';
import { hubSettings, machinesInfo } from '../state';
import { hub } from '../ws';

// Ajustes › Claude Code › «Cambio automático de cuenta»: the two thresholds, the same for
// every machine, one switch per machine, and adding a Claude account. The hub decides
// (server/src/rotation.ts).

/** Saves a change, shown here at once, before the hub sends it back to every device. */
function save(patch: Partial<AccountRotationSettings>): void {
  // The hub's settings as they are now, not as a render saw them: two taps in a row build on each other.
  const current = hubSettings.value;
  if (!current) return;
  const accountRotation = sanitizeAccountRotation({ ...current.accountRotation, ...patch }, current.accountRotation);
  hubSettings.value = { ...current, accountRotation };
  hub.send({ t: 'settings', settings: { accountRotation } });
}

/**
 * A threshold as typed, saved when the field loses focus; a value the hub would refuse is put back.
 * `saved` is what the hub holds, `onSave` gets a whole percentage from 1 to 100 that differs from it.
 */
export function Threshold({ saved, label, onSave }: { saved: number | undefined; label: string; onSave: (n: number) => void }) {
  const [typed, setTyped] = useState(String(saved ?? ''));
  const [problem, setProblem] = useState(false);
  useEffect(() => setTyped(String(saved ?? '')), [saved]);
  const commit = () => {
    const n = Number(typed);
    if (!Number.isInteger(n) || n < 1 || n > 100) {
      setProblem(true);
      setTyped(String(saved ?? ''));
      return;
    }
    setProblem(false);
    if (n !== saved) onSave(n);
  };
  return (
    <>
      <label>
        {label}
        <input class="text-input" type="number" min={1} max={100} step={1} inputMode="numeric" value={typed} onInput={(e) => setTyped(e.currentTarget.value)} onBlur={commit} />%
      </label>
      {problem && (
        <p class="rotation-problem small" role="alert">
          Tiene que ser un número entero del 1 al 100.
        </p>
      )}
    </>
  );
}

export function AccountRotationSettings() {
  const s = hubSettings.value?.accountRotation;
  const machines = machinesInfo.value?.list ?? [];
  if (!s) return null;
  const toggle = (id: string, on: boolean) => {
    const hosts = hubSettings.value?.accountRotation.hosts ?? [];
    save({ hosts: on ? [...hosts, id] : hosts.filter((h) => h !== id) });
  };
  return (
    <section class="setting">
      <h3>Cambio automático de cuenta</h3>
      <p class="dim small">
        Cuando la cuenta de Claude de una máquina llega al umbral de su límite de 5 h o del semanal, el servidor central la pasa a otra cuenta con margen, igual que al cambiarla desde la franja de límites, sin reiniciar sus Claude Code. Solo puede pasarla a una cuenta de la que guarde una sesión libre: el número junto a cada cuenta de la franja dice cuántas tiene, y el menú de la cuenta añade otra. Una cuenta nueva se añade con el botón de abajo. Si la vuelves a poner a mano en una cuenta por encima del umbral, la cambia otra vez: apaga aquí su interruptor para dejarla. Cada cambio sale en «Actividad» y en una notificación.
      </p>
      <div class="rotation-thresholds">
        <Threshold saved={s.fiveHour} label="Límite de 5 h" onSave={(fiveHour) => save({ fiveHour })} />
        <Threshold saved={s.sevenDay} label="Límite semanal" onSave={(sevenDay) => save({ sevenDay })} />
      </div>
      {machines.length > 0 && (
        <ul class="machine-list">
          {machines.map((m) => {
            const on = s.hosts.includes(m.id);
            return (
              <li key={m.id}>
                <span class="project-text">
                  <span class="project-name">{m.name}</span>
                </span>
                <button class={`switch ${on ? 'on' : ''}`} role="switch" aria-checked={on} aria-label={`Cambio automático de cuenta en ${m.name}`} onClick={() => toggle(m.id, !on)} />
              </li>
            );
          })}
        </ul>
      )}
      <div class="row-btns">
        <button class="btn" onClick={addAccount}>
          Añadir una cuenta de Claude
        </button>
      </div>
    </section>
  );
}
