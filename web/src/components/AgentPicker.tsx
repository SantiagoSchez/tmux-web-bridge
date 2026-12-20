import { AGENTS, type AgentId } from '../../../shared/agents';
import { prefs } from '../prefs';
import { Mascot } from './Mascot';

/**
 * The agent a launch starts, as one button per agent: its mascot standing awake, breathing and blinking, never asleep (with «Mascotas de los agentes» off on this
 * device, its name alone) and its name. The one pressed is `value`.
 */
export function AgentPicker({ value, onChange, disabled }: { value: AgentId; onChange: (agent: AgentId) => void; disabled?: boolean }) {
  return (
    <div class="agent-picker" role="group" aria-label="Agente">
      {AGENTS.map((a) => (
        <button key={a.id} type="button" class={value === a.id ? 'on' : ''} aria-pressed={value === a.id} disabled={disabled} onClick={() => onChange(a.id)}>
          {prefs.value.mascots && (
            <span aria-hidden="true" class="agent-mascot">
              <Mascot agent={a.id} state="rest" />
            </span>
          )}
          {a.name}
        </button>
      ))}
    </div>
  );
}
