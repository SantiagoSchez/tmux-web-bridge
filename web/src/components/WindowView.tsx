import { useEffect, useRef, useState } from 'preact/hooks';
import type { HostInfo, SessionInfo, WindowInfo } from '../../../shared/types';
import { taskPercent, taskProgress } from '../../../shared/change-progress';
import { stateAgent } from '../../../shared/mascots';
import { oneWindowNames } from '../../../shared/space-names';
import { windowNoun } from '../../../shared/vocabulary';
import { killPane, windowMenu } from '../menus';
import { paneTarget } from '../dictation';
import { isDesktop, prefs, setPref } from '../prefs';
import { dictationBlur, dictationKeyDown, dictationKeyUp } from '../recorder';
import { goHome, openWindow } from '../router';
import { hubSettings, isSolo, multiHost, paneOf, spacePaletteOf, stateLabel, type MenuItem } from '../state';
import { uploadFiles } from '../upload';
import { hub } from '../ws';
import { PendingStrip } from './Assist';
import { IconBack, IconMore } from './icons';
import { StateIcon, WindowIcon } from './Mascot';
import { EDGE } from './Drawer';
import { ChangesButton, openChange } from './Files';
import { TerminalView } from './TerminalView';
import { useTabSlot, WindowTabsRow } from './WindowTabs';
import { tabKey, windowTabs } from '../windowTabs';

interface Props {
  host: HostInfo;
  session: SessionInfo;
  window: WindowInfo;
  paneId: string | null;
}

/** One tmux window: pane tabs, its terminal and window actions. */
export function WindowView({ host, session, window, paneId }: Props) {
  const desktop = isDesktop.value;
  const pane = paneOf(window, paneId);

  // Tell the hub what this tab shows: connection list + no push for what you are looking at.
  useEffect(() => {
    hub.setView({ host: host.id, session: session.id, window: window.id, pane: pane?.id });
  }, [host.id, session.id, window.id, pane?.id]);
  useEffect(() => () => hub.setView(null), []);

  // The dictation shortcut (Ajustes › Atajos), in the recording mode of Ajustes › Dictado: held, talk
  // and let go; or press, talk and press again. Capture phase, before xterm sees the key.
  const dictation = !!hubSettings.value?.dictation;
  useEffect(() => {
    if (!dictation || !pane) return;
    const claim = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };
    const onDown = (e: KeyboardEvent) => dictationKeyDown(e, paneTarget(host.id, pane.id)) && claim(e);
    const onUp = (e: KeyboardEvent) => dictationKeyUp(e) && claim(e);
    globalThis.addEventListener('keydown', onDown, { capture: true });
    globalThis.addEventListener('keyup', onUp, { capture: true });
    globalThis.addEventListener('blur', dictationBlur);
    return () => {
      globalThis.removeEventListener('keydown', onDown, { capture: true });
      globalThis.removeEventListener('keyup', onUp, { capture: true });
      globalThis.removeEventListener('blur', dictationBlur);
    };
  }, [dictation, host.id, pane?.id]);

  const selectPane = (id: string) => {
    openWindow(host.id, window.id, id, true);
    void hub.action(host.id, { op: 'selectPane', pane: id });
  };

  // Swipe on the header: previous / next window of this space.
  const touch = useRef<{ x: number; y: number } | null>(null);
  const sibling = (dir: 1 | -1) => {
    const i = session.windows.findIndex((w) => w.id === window.id);
    const next = session.windows[(i + dir + session.windows.length) % session.windows.length];
    if (next && next.id !== window.id) openWindow(host.id, next.id, null, true);
  };

  const solo = isSolo(session);
  // The header's title: a one-window space is named as its row names it (oneWindowNames).
  const names = solo ? oneWindowNames(session, window) : { lead: window.name, other: '', pinned: window.pinned };
  // A tab other than the window's own shows over its body: the terminal and the key bar stay
  // mounted under it, out of the focus and the keys.
  const onTab = !!windowTabs.value[tabKey(host.id, window.id)]?.shown;
  const slot = useTabSlot();

  // Files dropped on the window, or an image pasted (Cmd+V of a screenshot), go to the pane for Claude.
  const [dropping, setDropping] = useState(false);
  const carriesFiles = (e: DragEvent) => !!pane && !!e.dataTransfer?.types.includes('Files');
  const onDragOver = (e: DragEvent) => {
    if (!carriesFiles(e)) return;
    e.preventDefault();
    setDropping(true);
  };
  const onDragLeave = (e: DragEvent) => {
    if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) setDropping(false);
  };
  const onDrop = (e: DragEvent) => {
    if (!carriesFiles(e)) return;
    e.preventDefault();
    setDropping(false);
    void uploadFiles(host.id, pane!.id, [...e.dataTransfer!.files]);
  };
  const onPaste = (e: ClipboardEvent) => {
    const data = e.clipboardData;
    // Text wins: copying spreadsheet cells also carries a picture of them.
    if (!pane || !data?.files.length || data.getData('text/plain')) return;
    e.preventDefault();
    e.stopPropagation();
    void uploadFiles(host.id, pane.id, [...data.files]);
  };
  const openMenu = () => {
    const extra: MenuItem[] = [];
    if (pane) extra.push({ label: `Cerrar panel ${pane.index}`, icon: '✕', danger: true, run: () => killPane(host, window, pane) });
    windowMenu(host, session, window, { pane, extra, leave: !desktop, top: <FontSizeRow />, inView: true });
  };

  // Above the keyboard bar: the other pending panes (on wide screens the sidebar already lists them).
  const above = pane && !desktop && <PendingStrip host={host} pane={pane} />;

  return (
    <div class={`wv ${dropping ? 'dropping' : ''}`} onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop} onPasteCapture={onPaste}>
      <header
        class="wv-head"
        onTouchStart={(e) => {
          // A touch from either edge opens a drawer (the list, the scratchpads), not another window.
          const { clientX: x, clientY: y } = e.touches[0];
          touch.current = x > EDGE && x < innerWidth - EDGE ? { x, y } : null;
        }}
        onTouchEnd={(e) => {
          const t = touch.current;
          touch.current = null;
          if (!t) return;
          const dx = e.changedTouches[0].clientX - t.x;
          const dy = e.changedTouches[0].clientY - t.y;
          if (Math.abs(dx) > 70 && Math.abs(dy) < 40) sibling(dx < 0 ? 1 : -1);
        }}
      >
        {!desktop && (
          <button class="icon-btn" aria-label="Volver a la lista" onClick={goHome}>
            <IconBack />
          </button>
        )}
        <div class="wv-title">
          <div class="wv-name">
            <span class="wv-icon">
              <WindowIcon agent={window.agent} state={window.state} icon={window.icon} palette={spacePaletteOf(session.name)} panes={window.panes} />
            </span>
            <span class={names.pinned ? 'pinned' : ''}>{names.lead}</span>
          </div>
          <div class="wv-sub">
            <span>
              {[
                solo ? names.other : `${session.name} · ${window.index}/${session.windows.length}`,
                multiHost.value ? host.name : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
            {window.state && <span class={`state-chip state-${window.state}`}>{stateLabel(window.state, window.agent)}</span>}
          </div>
        </div>
        {/* Each active OpenSpec change with tasks of the pane's repository: its progress, opening its graph.
            The group gives up its room first, leaving out the buttons that do not fit (styles.css). */}
        {pane?.changes?.some((c) => c.tasks) && (
          <div class="wv-changes">
            {pane.changes.map(({ name, tasks }) => {
              if (!tasks) return null;
              const label = `Grafo de ${name}: ${taskProgress(tasks)}`;
              return (
                <button key={name} class="changes-btn wv-change" aria-label={label} title={label} onClick={() => openChange({ host: host.id, window: window.id, pane: pane.id }, name)}>
                  {/* The whole count, or only the percentage when the header is narrow. */}
                  <span class="wv-change-text">
                    ☑ <span class="wv-change-full">{taskProgress(tasks)}</span>
                    <span class="wv-change-short">{taskPercent(tasks)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
        <ChangesButton host={host} window={window} paneId={pane?.id} />
        <button class="icon-btn" aria-label={`Acciones del ${windowNoun(window.panes)}`} onClick={openMenu}>
          <IconMore />
        </button>
      </header>

      <WindowTabsRow host={host.id} window={window.id} name={window.name} />

      {window.panes.length > 1 && !onTab && (
        <div class="pane-tabs scroll-x" role="tablist" aria-label="Paneles">
          {window.panes.map((p) => (
            <button key={p.id} role="tab" aria-selected={p.id === pane?.id} class={`pane-tab ${p.id === pane?.id ? 'on' : ''}`} onClick={() => selectPane(p.id)}>
              {p.state && (
                <span>
                  <StateIcon agent={stateAgent(p)} state={p.state} icon={p.icon} palette={spacePaletteOf(session.name)} />
                </span>
              )}
              <span class="pane-tab-idx">{p.index}</span>
              <span class="pane-tab-cmd">{p.command}</span>
            </button>
          ))}
        </div>
      )}

      <div class="wv-body" ref={slot} inert={onTab}>
        {pane && <TerminalView key={`${host.id}:${session.id}`} host={host} session={session} window={window} pane={pane} above={above} />}
      </div>
    </div>
  );
}

/** Font size of the terminal (stored per device), at the top of the window's menu: it stays open while tapping. */
function FontSizeRow() {
  const size = prefs.value.termFontSize;
  return (
    <div class="font-size-row">
      <span class="menu-icon">Aa</span>
      <span class="font-size-label">Tamaño de letra</span>
      <div class="view-tools">
        <button onClick={() => setPref('termFontSize', Math.max(8, size - 1))} disabled={size <= 8} aria-label="Letra más pequeña">
          A−
        </button>
        <span class="font-size-value" aria-live="polite">
          {size}
        </span>
        <button onClick={() => setPref('termFontSize', Math.min(22, size + 1))} disabled={size >= 22} aria-label="Letra más grande">
          A+
        </button>
      </div>
    </div>
  );
}
