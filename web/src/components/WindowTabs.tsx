import { signal } from '@preact/signals';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { dialog, terminalFocus } from '../state';
import { closeTab, editedTabs, openWindowKey, showTab, tabKey, windowTabs, type Tab } from '../windowTabs';
import { OpenSpecChanges } from './ChangeGraph';
import { ExplorerView } from './Explorer';
import { ChangesView, DiffView, FileView } from './Files';
import { FileTypeIcon, IconClose, IconFileDiff, IconFolder, IconTerminal } from './icons';

// The window's tabs (windowTabs.ts): the row under its header, and the panels of every tab of
// every window, all mounted, laid over the open window's body.

/** The box of the open window's body (WindowView's slot), where the tab panels lie; null on any other page. */
export const tabSlot = signal<DOMRect | null>(null);

/** Keeps `tabSlot` on the element of the window's body while it is mounted. */
export function useTabSlot(): (el: HTMLElement | null) => void {
  const el = useRef<HTMLElement | null>(null);
  const observer = useRef<ResizeObserver | null>(null);
  useEffect(() => {
    const measure = () => {
      if (el.current) tabSlot.value = el.current.getBoundingClientRect();
    };
    observer.current = new ResizeObserver(measure);
    if (el.current) observer.current.observe(el.current);
    measure();
    addEventListener('resize', measure);
    return () => {
      observer.current?.disconnect();
      removeEventListener('resize', measure);
      tabSlot.value = null;
    };
  }, []);
  return (node) => {
    if (node === el.current) return;
    if (el.current) observer.current?.unobserve(el.current);
    el.current = node;
    if (node) observer.current?.observe(node);
  };
}

/** What a tab shows in the row: its name, its whole path for the tooltip, and its icon. */
function label(t: Tab): { name: string; path: string; icon: preact.ComponentChildren } {
  const s = t.screen;
  const base = (p: string) => p.replace(/\/+$/, '').split('/').pop() || p;
  if (s.kind === 'file') return { name: base(s.abs ?? s.path), path: s.abs ?? s.path, icon: <FileTypeIcon name={s.path} /> };
  if (s.kind === 'diff') return { name: base(s.file.path), path: `${s.changes.root}/${s.file.path}`, icon: <IconFileDiff /> };
  if (s.kind === 'dir') return { name: base(s.path), path: s.path, icon: <IconFolder /> };
  if (s.kind === 'change') return { name: 'Cambios', path: 'Cambios de OpenSpec', icon: <span class="window-tab-change" aria-hidden="true">☑</span> };
  return { name: 'Ficheros cambiados', path: 'Ficheros cambiados', icon: <span class="window-tab-diff">±</span> };
}

/** Closes a tab; one with a file changed and not saved asks first. */
export function closeTabAsking(key: string, id: string, name: string): void {
  if (!editedTabs.value.has(`${key}#${id}`)) return closeTab(key, id);
  dialog.value = {
    kind: 'confirm',
    title: `¿Cerrar ${name}?`,
    message: 'Tiene cambios sin guardar. Si la cierras, se pierden.',
    confirm: 'Descartar los cambios',
    cancel: 'Seguir editando',
    danger: true,
    onSubmit: () => closeTab(key, id),
  };
}

/** Shows the window's own tab, its terminal, which takes the keyboard as when the window opens. */
function showTerminal(key: string): void {
  showTab(key, null);
  terminalFocus.value = { pane: null, at: Date.now() };
}

/**
 * The row of the window's tabs, between its header and its pane tabs, while it has a tab
 * besides its own: a tab list the arrow keys move along, which scrolls sideways.
 */
export function WindowTabsRow({ host, window, name }: { host: string; window: string; name: string }) {
  const key = tabKey(host, window);
  const w = windowTabs.value[key];
  const row = useRef<HTMLDivElement>(null);
  const shown = w?.shown ?? null;
  // The tab shown in view, whenever it changes.
  useLayoutEffect(() => {
    row.current?.querySelector('[aria-selected="true"]')?.closest('.window-tab')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [shown, w?.tabs.length]);
  if (!w?.tabs.length) return null;
  const ids: (string | null)[] = [null, ...w.tabs.map((t) => t.id)];
  const onKey = (e: KeyboardEvent) => {
    const at = ids.indexOf(shown);
    const to = e.key === 'ArrowRight' ? at + 1 : e.key === 'ArrowLeft' ? at - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? ids.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const id = ids[(to + ids.length) % ids.length];
    showTab(key, id);
    // The focus stays in the row: the terminal takes it only from a tap on its tab.
    requestAnimationFrame(() => row.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus());
  };
  return (
    <div class="window-tabs scroll-x" role="tablist" aria-label="Pestañas de la ventana" ref={row} onKeyDown={onKey}>
      <div class={`window-tab ${shown === null ? 'on' : ''}`}>
        {/* Named «tmux», the window's name in its tooltip: the header already says which window. */}
        <button role="tab" aria-selected={shown === null} tabIndex={shown === null ? 0 : -1} class="window-tab-btn" title={name} onClick={() => showTerminal(key)}>
          <span class="window-tab-icon" aria-hidden="true">
            <IconTerminal />
          </span>
          <span class="window-tab-name">tmux</span>
        </button>
      </div>
      {w.tabs.map((t) => {
        const l = label(t);
        const on = shown === t.id;
        const edited = editedTabs.value.has(`${key}#${t.id}`);
        return (
          <div key={t.id} class={`window-tab ${on ? 'on' : ''}`} onAuxClick={(e) => e.button === 1 && (e.preventDefault(), closeTabAsking(key, t.id, l.name))}>
            <button role="tab" aria-selected={on} tabIndex={on ? 0 : -1} class="window-tab-btn" title={l.path} onClick={() => showTab(key, t.id)}>
              <span class="window-tab-icon" aria-hidden="true">
                {l.icon}
              </span>
              <span class="window-tab-name">{l.name}</span>
              {edited && (
                <span class="window-tab-edited" title="Cambios sin guardar">
                  ●
                </span>
              )}
            </button>
            <button class="window-tab-close" aria-label={`Cerrar ${l.name}`} title={`Cerrar ${l.name}`} tabIndex={-1} onClick={() => closeTabAsking(key, t.id, l.name)}>
              <IconClose />
            </button>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Every tab of every window, mounted while it exists so it comes back as it was left, laid
 * over the open window's body; only the shown tab of the open window is seen, the others
 * are hidden and inert (their scroll kept). The window's own tab has no panel: the terminal
 * underneath is seen.
 */
export function TabPanels() {
  const all = windowTabs.value;
  const open = openWindowKey.value;
  const box = tabSlot.value;
  const style = box ? { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` } : undefined;
  return (
    <div class="tab-layer" style={style}>
      {Object.entries(all).flatMap(([key, w]) =>
        w.tabs.map((t) => {
          const visible = !!box && key === open && w.shown === t.id;
          return (
            <div key={`${key}#${t.id}`} class="tab-panel" role="tabpanel" aria-label={label(t).name} inert={!visible} aria-hidden={!visible}>
              <TabContent tabKey={key} tab={t} />
            </div>
          );
        }),
      )}
    </div>
  );
}

function TabContent({ tabKey: key, tab }: { tabKey: string; tab: Tab }) {
  const s = tab.screen;
  if (s.kind === 'changes') return <ChangesView tabKey={key} tab={tab} mode={s.mode} />;
  if (s.kind === 'diff') return <DiffView origin={tab.origin} changes={s.changes} file={s.file} />;
  if (s.kind === 'dir') return <ExplorerView tabKey={key} tab={tab} screen={s} />;
  // Keyed by its origin: opened again from a pane of another worktree, it starts anew with that worktree's changes.
  if (s.kind === 'change') return <OpenSpecChanges key={`${tab.origin.host}#${tab.origin.pane ?? ''}`} tabKey={key} tab={tab} focus={s.name} at={s.at} />;
  return <FileView tabKey={key} tab={tab} screen={s} />;
}
