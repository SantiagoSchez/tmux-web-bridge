import { askIcon } from '../../../shared/agent-messages';
import { stateAgent } from '../../../shared/mascots';
import { prefs, toggleSidebar } from '../prefs';
import { shortcutLabel } from '../shortcuts';
import { openWindow, route } from '../router';
import { agentAsks, multiHost, pending, spacePaletteOf, stateLabel, wsStatus, type PaneRef } from '../state';
import { ago } from '../time';
import { askLabel, openAgentAsk } from './AgentAsks';
import { useHoverTip, windowTip } from './HoverTip';
import { IconSidebar } from './icons';
import { StateIcon } from './Mascot';

const STATUS_LABEL = { open: 'Conectado', connecting: 'Conectando…', closed: 'Sin conexión' } as const;

/**
 * The list folded on a wide screen: a strip with the button that unfolds it, the hub link
 * status and, one under another, what the agents ask you to decide (a click opens its card)
 * and the panes that are waiting for you (a click opens one).
 */
export function Rail() {
  const status = wsStatus.value;
  const r = route.value;
  const asks = agentAsks.value;
  const items = pending.value;
  return (
    <nav class="rail-body" aria-label="Lista plegada">
      <button class="icon-btn" aria-label="Mostrar la lista" aria-expanded={!prefs.value.sidebarCollapsed} title={`Mostrar la lista (${shortcutLabel('foldList')})`} onClick={toggleSidebar}>
        <IconSidebar />
      </button>
      <span class={`dot dot-${status}`} title={STATUS_LABEL[status]} />
      {asks.length + items.length > 0 && (
        <ul class="rail-pending scroll" aria-label="Pendientes">
          {asks.map((a) => (
            <li key={`agent-${a.id}`}>
              <button class="rail-item rail-ask" aria-haspopup="dialog" aria-label={askLabel(a)} title={askLabel(a)} onClick={() => openAgentAsk(a.id)}>
                {askIcon([a])}
              </button>
            </li>
          ))}
          {items.map((ref) => (
            <RailItem key={`${ref.host.id}:${ref.pane.id}`} item={ref} current={r.name === 'window' && r.host === ref.host.id && r.window === ref.window.id} />
          ))}
        </ul>
      )}
    </nav>
  );
}

/** A pane waiting for you: its icon; resting the mouse on it shows its window, with it marked. */
function RailItem({ item: { host, session, window, pane }, current }: { item: PaneRef; current: boolean }) {
  const tip = useHoverTip(`rail:${host.id}:${pane.id}`, windowTip(host.id, window.id, { mark: pane.id }));
  const where = [session.name, window.panes.length > 1 ? `panel ${pane.index}` : '', multiHost.value ? host.name : ''].filter(Boolean).join(' · ');
  const label = `${window.name}: ${stateLabel(pane.state!, stateAgent(pane))}${pane.since ? ` ${ago(pane.since)}` : ''} (${where})`;
  return (
    <li>
      <button class={`rail-item state-${pane.state} ${current ? 'current' : ''}`} aria-label={label} onClick={() => openWindow(host.id, window.id, pane.id)} {...tip}>
        {pane.state ? <StateIcon agent={stateAgent(pane)} state={pane.state} icon={pane.icon} palette={spacePaletteOf(host.id, session.name)} /> : '•'}
      </button>
    </li>
  );
}
