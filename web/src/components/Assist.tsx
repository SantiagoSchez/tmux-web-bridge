import { stateAgent } from '../../../shared/mascots';
import type { HostInfo, PaneInfo } from '../../../shared/types';
import { openWindow } from '../router';
import { agentMessages, multiHost, pending, spacePaletteOf } from '../state';
import { endName, openAgentMessage } from './AgentMessage';
import { StateIcon } from './Mascot';

/**
 * What waits for you, under the terminal, without going to the list: the agents' messages to decide on (those about
 * the open window too: nothing else on this screen says they wait), then the other panes (a question, a request for
 * attention, a finished task), to jump between them.
 */
export function PendingStrip({ host, pane }: { host: HostInfo; pane: PaneInfo }) {
  const messages = agentMessages.value.filter((m) => m.status === 'pending');
  const others = pending.value.filter((p) => !(p.host.id === host.id && p.pane.id === pane.id));
  if (!messages.length && !others.length) return null;
  return (
    <div class="pending-strip scroll-x" role="navigation" aria-label="Pendientes">
      {messages.map((m) => (
        <button
          key={`agent-${m.id}`}
          class="pchip pchip-message"
          aria-haspopup="dialog"
          aria-label={`Mensaje de ${endName(m.from, ', ')} para ${endName(m.to, ', ')}`}
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => openAgentMessage(m.id)}
        >
          <span>📨</span>
          <span class="pchip-name">{m.from.windowName}</span>
          <span>→</span>
          <span class="pchip-name">{m.to.windowName}</span>
        </button>
      ))}
      {others.map((p) => (
        <button
          key={`${p.host.id}:${p.pane.id}`}
          class={`pchip state-${p.pane.state}`}
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => openWindow(p.host.id, p.window.id, p.pane.id, true)}
        >
          <span>
            <StateIcon agent={stateAgent(p.pane)} state={p.pane.state} icon={p.pane.icon} palette={spacePaletteOf(p.host.id, p.session.name)} />
          </span>
          <span class="pchip-name">{p.window.name}</span>
          {multiHost.value && <span class="pchip-host">{p.host.name}</span>}
        </button>
      ))}
    </div>
  );
}
