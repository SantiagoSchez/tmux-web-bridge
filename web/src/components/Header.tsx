import { useEffect } from 'preact/hooks';
import { describeMute, isMutedAt, MUTE_HOURS, type MuteHours } from '../../../shared/mute';
import { openTasks, route, toggleGrid } from '../router';
import { agentAsks, connections, dialog, hubSettings, openSettings, paletteOpen, pending, sheet, toast, wsStatus } from '../state';
import { isDesktop, toggleSidebar } from '../prefs';
import type { PanelShortcutId } from '../../../shared/shortcuts';
import { shortcutLabel } from '../shortcuts';
import { clock } from '../time';
import { hub } from '../ws';
import { hideHoverTip, useHoverTip } from './HoverTip';
import { IconActivity, IconAgents, IconBell, IconBellOff, IconChevronDown, IconGear, IconGrid, IconSearch, IconSidebar, IconUsers } from './icons';

const STATUS_LABEL = { open: 'Conectado', connecting: 'Conectando…', closed: 'Sin conexión' } as const;

/**
 * Top bar of the list: app name, hub link status, and four buttons of one width: the «Agentes»
 * board, which stands out, the search, the mute bell and the «Más» menu (highlighted while the
 * windows view is open, dotted while another device has the panel open).
 */
export function Header() {
  const status = wsStatus.value;
  const waiting = pending.value.length + agentAsks.value.length;
  const foldTip = useBarTip('fold', () => ({ name: 'Ocultar la lista', shortcut: 'foldList' }));
  const agentsTip = useBarTip('agents', () => ({ name: 'Agentes', shortcut: 'tasks' }));
  const searchTip = useBarTip('search', () => ({ name: 'Buscar', shortcut: 'search' }));
  return (
    <header class="topbar">
      <div class="brand">
        {isDesktop.value && (
          <button class="icon-btn sidebar-btn" aria-label="Ocultar la lista" {...foldTip} onClick={pressed(toggleSidebar)}>
            <IconSidebar />
          </button>
        )}
        <span class={`dot dot-${status}`} title={STATUS_LABEL[status]} />
        <span class="brand-name">twb</span>
        {waiting > 0 && (
          <span class="pill pill-alert" title={`${waiting} pendiente${waiting === 1 ? '' : 's'}`}>
            {waiting}
            <span class="pill-word"> pendiente{waiting === 1 ? '' : 's'}</span>
          </span>
        )}
      </div>
      <div class="topbar-actions">
        <button class="icon-btn agents-btn" aria-label="Agentes" {...agentsTip} onClick={pressed(openTasks)}>
          <IconAgents />
        </button>
        <button class="icon-btn search-btn" aria-label="Buscar" {...searchTip} onClick={pressed(() => (paletteOpen.value = true))}>
          <IconSearch />
        </button>
        <MuteButton />
        <MoreButton />
      </div>
    </header>
  );
}

/** What the tip of a button of the bar says. */
interface BarTip {
  name: string;
  shortcut?: PanelShortcutId;
  detail?: string;
}

/**
 * The handlers that show, under a button of the bar, its name and its shortcut after the mouse
 * rests on it. `read` runs while the tip shows, so it follows the panel.
 */
function useBarTip(key: string, read: () => BarTip) {
  const handlers = useHoverTip(
    `bar:${key}`,
    () => {
      const tip = read();
      return (
        <>
          <div class="tip-action">
            <span class="tip-name">{tip.name}</span>
            {tip.shortcut && <kbd>{shortcutLabel(tip.shortcut)}</kbd>}
          </div>
          {tip.detail && <div class="tip-meta">{tip.detail}</div>}
        </>
      );
    },
    'below',
  );
  // The bar leaves with the board, opened by its shortcut too: no pointer leaves a button that is gone.
  useEffect(() => hideHoverTip, []);
  return handlers;
}

/** A press closes the tip, a press from the keyboard too, which no pointer event tells. */
const pressed = (run: () => void) => () => {
  hideHoverTip();
  run();
};

/** The «Más» chevron: what the bar has no button for, and a dot while another device has the panel open. */
function MoreButton() {
  const count = connections.value.length;
  const gridOpen = route.value.name === 'grid';
  const tip = useBarTip('more', () => {
    const now = connections.value.length;
    return { name: 'Más', detail: now > 1 ? `${now} conexiones` : undefined };
  });
  return (
    <button
      class={`icon-btn more-btn ${gridOpen ? 'on' : ''}`}
      aria-label={count > 1 ? `Más, ${count} conexiones` : 'Más'}
      aria-haspopup="menu"
      aria-pressed={gridOpen}
      {...tip}
      onClick={pressed(moreMenu)}
    >
      <IconChevronDown />
      {count > 1 && <span class="more-dot" aria-hidden="true" />}
    </button>
  );
}

/**
 * The «Más» menu: the windows view (its entry closes it while it is open), «Actividad», the
 * connections and the settings.
 */
function moreMenu(): void {
  const gridOpen = route.value.name === 'grid';
  dialog.value = {
    kind: 'menu',
    title: 'Más',
    items: [
      { label: gridOpen ? 'Cerrar la vista de ventanas' : 'Vista de ventanas', icon: <IconGrid />, run: toggleGrid },
      { label: 'Actividad', icon: <IconActivity />, run: () => (sheet.value = 'activity') },
      { label: 'Conexiones', icon: <IconUsers />, end: <ConnectionsCount />, run: () => (sheet.value = 'connections') },
      { label: 'Ajustes', icon: <IconGear />, run: openSettings },
    ],
  };
}

/** How many devices have the panel open, live while the menu shows; more than one stands out. */
function ConnectionsCount() {
  const count = connections.value.length;
  return <span class={`menu-count ${count > 1 ? 'many' : ''}`}>{count}</span>;
}

/**
 * The bell: a menu to mute push notifications on every device for a while, or, while
 * muted, crossed out with until when, and one tap turns them on again. The hub sets the
 * end on its own clock, so the mute shows when the hub sends it back.
 */
function MuteButton() {
  const tip = useBarTip('bell', () => {
    // Read inside: the tip follows the mute while it shows.
    const mute = hubSettings.value?.mute ?? null;
    return mute && isMutedAt(mute, clock.value) ? { name: describeMute(mute, clock.value), detail: 'Pulsa para activarlas' } : { name: 'Silenciar notificaciones' };
  });
  const mute = hubSettings.value?.mute ?? null;
  const muted = isMutedAt(mute, clock.value);
  const until = mute?.until ?? null;
  // The bell turns back at the end itself, not at the next tick of the clock (30 s).
  useEffect(() => {
    if (until === null) return;
    const left = until - Date.now();
    if (left <= 0) return;
    const timer = setTimeout(() => (clock.value = Date.now()), left + 50);
    return () => clearTimeout(timer);
  }, [until]);

  if (!mute || !muted) {
    const menu = () => {
      // Read when the duration is chosen: the connection may drop while the menu is open.
      const run = (hours: MuteHours | null) => () =>
        wsStatus.value === 'open' ? hub.send({ t: 'mute', hours }) : toast('Sin conexión con el servidor central: no se han silenciado', 'error');
      dialog.value = {
        kind: 'menu',
        title: 'Silenciar notificaciones',
        subtitle: 'En todos los dispositivos. «Enviar prueba» llega igual.',
        items: [...MUTE_HOURS.map((h) => ({ label: h === 1 ? '1 hora' : `${h} horas`, run: run(h) })), { label: 'Hasta nuevo aviso', run: run(null) }],
      };
    };
    return (
      <button class="icon-btn bell-btn" aria-label="Silenciar notificaciones" aria-haspopup="menu" {...tip} onClick={pressed(menu)}>
        <IconBell />
      </button>
    );
  }
  const label = `${describeMute(mute, clock.value)}. Pulsa para activarlas.`;
  const unmute = () => {
    // hub.send drops a message while the socket is down: say so instead of showing them on.
    if (wsStatus.value !== 'open') return toast('Sin conexión con el servidor central: no se han activado', 'error');
    const current = hubSettings.value;
    // Shown at once: turning them on needs no word from the hub.
    if (current) hubSettings.value = { ...current, mute: null };
    hub.send({ t: 'unmute' });
    toast('Notificaciones activadas');
  };
  return (
    <button class="icon-btn bell-btn on" aria-label={label} aria-pressed={true} {...tip} onClick={pressed(unmute)}>
      <IconBellOff />
    </button>
  );
}
