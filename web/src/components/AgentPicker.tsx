import { AGENTS, type AgentId } from '../../../shared/agents';
import { prefs } from '../prefs';
import { Mascot } from './Mascot';
import { Select } from './Select';

/**
 * The agent a launch starts, as a drop-down with one option per agent: its name and its mascot standing awake, breathing and
 * blinking, never asleep (with «Mascotas de los agentes» off on this device, its name alone). The one chosen is `value`.
 */
export function AgentPicker({ value, onChange, disabled, label = 'Agente' }: { value: AgentId; onChange: (agent: AgentId) => void; disabled?: boolean; label?: string }) {
  return (
    <Select
      class="text-input agent-picker"
      aria-label={label}
      value={value}
      options={AGENTS.map((a) => ({ value: a.id, label: a.name }))}
      onChange={(id) => onChange(id as AgentId)}
      disabled={disabled}
      icon={prefs.value.mascots ? (id) => <Mascot agent={id} state="rest" /> : undefined}
    />
  );
}
