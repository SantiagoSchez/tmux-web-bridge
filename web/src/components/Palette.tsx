import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { PanelShortcutId } from '../../../shared/shortcuts';
import type { AutomationInfo, FileList, GitChanges, HostInfo, SessionInfo, WindowInfo } from '../../../shared/types';
import { panelActions } from '../actions';
import { api } from '../api';
import { openWindow, route } from '../router';
import { oneWindowNames } from '../../../shared/space-names';
import { PRIO } from '../../../shared/window-details';
import { ALERT_STATES, drawerOpen, findWindow, hosts, isSolo, multiHost, paletteOpen, paneOf, spacePaletteOf } from '../state';
import { branchChoices, rankActions, rankFiles } from '../../../shared/search';
import { fold } from '../../../shared/text';
import { shortcutLabel } from '../shortcuts';
import type { FileOrigin } from '../windowTabs';
import { openChanges, openFile, qs } from './Files';
import { FileTypeIcon, IconBranch } from './icons';
import { StateIcon } from './Mascot';
import { Sheet } from './Sheet';

interface Entry {
  host: HostInfo;
  session: SessionInfo;
  window: WindowInfo;
  title: string;
  meta: string;
  /** Normalised text the query is matched against. */
  names: string;
  rest: string;
  order: number;
}

/** "/Users/me/x" and "/home/me/x" as "~/x". */
const shortPath = (p: string) => p.replace(/^\/(?:Users|home)\/[^/]+(?=\/|$)/, '~');

function entries(): Entry[] {
  const list: Entry[] = [];
  let order = 0;
  for (const host of hosts.value) {
    if (host.status !== 'ok') continue;
    for (const session of [...host.sessions].sort((a, b) => (a.num ?? 99) - (b.num ?? 99)))
      for (const window of session.windows) {
        const solo = isSolo(session);
        const pane = window.panes.find((p) => p.active) ?? window.panes[0];
        // A one-window space is named as its row names it; a name tmux gave is the command, shown next.
        const names = solo ? oneWindowNames(session, window) : null;
        const title = names ? names.lead : `${session.name} › ${window.name}`;
        const meta = [names && !names.auto ? names.other : '', pane?.command, pane ? shortPath(pane.path) : '', multiHost.value ? host.name : '']
          .filter(Boolean)
          .join(' · ');
        list.push({
          host,
          session,
          window,
          title,
          meta,
          names: fold(`${session.name} ${window.name}`),
          rest: fold(`${pane?.command ?? ''} ${pane?.path ?? ''} ${host.name}`),
          order: order++,
        });
      }
  }
  return list;
}

/** What needs you first, then names starting with the query, then names containing it. */
function search(all: Entry[], query: string): Entry[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  const alert = (e: Entry) => (e.window.state && ALERT_STATES.includes(e.window.state) ? PRIO[e.window.state] : 0);
  const rank = (e: Entry) => {
    if (!words.length) return 0;
    if (e.names.split(/[\s›]+/).some((n) => n.startsWith(words[0]))) return 0;
    return e.names.includes(words[0]) ? 1 : 2;
  };
  return all
    .filter((e) => words.every((w) => e.names.includes(w) || e.rest.includes(w)))
    .sort((a, b) => alert(b) - alert(a) || rank(a) - rank(b) || a.order - b.order);
}

type TabId = 'windows' | 'actions' | 'files' | 'branches';

/** `needsWindow`: about the open window, so it only shows with one open. */
const TABS: { id: TabId; label: string; placeholder: string; needsWindow?: boolean }[] = [
  { id: 'windows', label: 'Ventanas', placeholder: 'Espacio, ventana, comando o carpeta' },
  { id: 'actions', label: 'Acciones', placeholder: 'Acción o automatización' },
  { id: 'files', label: 'Ficheros', placeholder: 'Nombre o carpeta del fichero', needsWindow: true },
  { id: 'branches', label: 'Ramas', placeholder: 'Rama con la que comparar', needsWindow: true },
];

/** A result, of any tab. */
interface Row {
  key: string;
  icon: ComponentChildren;
  name: ComponentChildren;
  hint?: string;
  shortcut?: PanelShortcutId;
  run: () => void;
}

const MAX_FILES = 50;

/** The window open when the search opens and the pane it works on: what «Ficheros», «Ramas» and its actions are about. */
function openContext(): FileOrigin & { window: string } | null {
  const r = route.value;
  if (r.name !== 'window') return null;
  const found = findWindow(r.host, r.window);
  return found && { host: r.host, window: r.window, pane: paneOf(found.window, r.pane)?.id };
}

/** Asked for once, the first time it is wanted while the search is open, and dropped if the search closes first. */
function useOnce<T>(wanted: boolean, load: (signal: AbortSignal) => Promise<T>): { data?: T; error?: string } {
  const [answer, setAnswer] = useState<{ data?: T; error?: string }>({});
  const request = useRef<AbortController | null>(null);
  useEffect(() => {
    if (!wanted || request.current) return;
    const ctl = (request.current = new AbortController());
    load(ctl.signal).then(
      (data) => setAnswer({ data }),
      (err: Error) => !ctl.signal.aborted && setAnswer({ error: err.message }),
    );
  }, [wanted]);
  useEffect(() => () => request.current?.abort(), []);
  return answer;
}

/**
 * The search (⌘K / Ctrl+Shift+K by default): jump to any window of any machine, run an action of
 * the panel, and open a file or compare with a branch of the open window, by typing part of its name.
 */
export function Palette() {
  if (!paletteOpen.value) return null;
  return <PaletteSheet />;
}

function PaletteSheet() {
  const [tab, setTab] = useState<TabId>('windows');
  const [query, setQuery] = useState('');
  const [sel, setSel] = useState(0);
  const [origin] = useState(openContext);
  const input = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const all = useMemo(entries, [hosts.value]);
  const r = route.value;
  const close = () => (paletteOpen.value = false);

  const get = <T,>(path: string, signal: AbortSignal) => api<T>(path, undefined, undefined, signal);
  const automations = useOnce(tab === 'actions', (signal) => get<AutomationInfo[]>('/api/automations', signal));
  const files = useOnce(tab === 'files', (signal) => get<FileList>(`/api/files/list?${qs({ ...origin })}`, signal));
  const changes = useOnce(tab === 'branches', (signal) => get<GitChanges>(`/api/git/changes?${qs({ ...origin, mode: 'head' })}`, signal));
  const found = useMemo(() => (files.data ? rankFiles(files.data.files, query, MAX_FILES) : []), [files.data, query]);

  const go = (e: Entry) => {
    drawerOpen.value = false;
    openWindow(e.host.id, e.window.id);
  };

  const windowRows = (): Row[] =>
    search(all, query).map((e) => ({
      key: `${e.host.id}:${e.window.id}`,
      icon: e.window.state ? <StateIcon agent={e.window.agent} state={e.window.state} icon={e.window.icon} palette={spacePaletteOf(e.host.id, e.session.name)} /> : '▸',
      name: (
        <>
          {e.title}
          {r.name === 'window' && r.host === e.host.id && r.window === e.window.id && <span class="dim small"> · aquí</span>}
        </>
      ),
      hint: e.meta,
      run: () => go(e),
    }));

  const actionRows = (): Row[] => {
    const open = origin && findWindow(origin.host, origin.window);
    return rankActions(panelActions({ open: open && { ...open, pane: origin.pane }, automations: automations.data ?? [] }), query).map((a) => ({
      key: a.id,
      icon: a.icon,
      name: a.label,
      hint: a.hint,
      shortcut: a.shortcut,
      run: a.run,
    }));
  };

  // A file's name, with its folder under it.
  const fileRows = (): Row[] =>
    found.map((path) => {
      const cut = path.lastIndexOf('/');
      const name = path.slice(cut + 1);
      return { key: path, icon: <FileTypeIcon name={name} />, name, hint: path.slice(0, Math.max(cut, 0)), run: () => openFile(origin!, `${files.data!.root}/${path}`) };
    });

  const branchRows = (): Row[] => {
    const choices = branchChoices(changes.data?.defaultBase, changes.data?.branches ?? []);
    return rankActions(choices, query).map((b) => ({
      key: b.value,
      icon: <IconBranch />,
      name: b.label,
      hint: b.value === '' ? 'De la que salió esta rama' : undefined,
      run: () => openChanges(origin!, 'branch', b.value),
    }));
  };

  const rows = { windows: windowRows, actions: actionRows, files: fileRows, branches: branchRows }[tab]();
  const at = Math.max(0, Math.min(sel, rows.length - 1));
  const tabs = TABS.filter((t) => origin || !t.needsWindow);
  const { placeholder } = TABS.find((t) => t.id === tab)!;

  // What the tab says in place of its results.
  const nothing = () => {
    if (tab === 'files') return files.error ?? (!files.data ? 'Leyendo los ficheros…' : query ? 'Nada coincide.' : 'No hay ficheros en esta carpeta.');
    if (tab === 'branches') return changes.error ?? (!changes.data ? 'Leyendo las ramas…' : query ? 'Nada coincide.' : 'No hay ramas con las que comparar.');
    return query || tab === 'actions' ? 'Nada coincide.' : 'No hay ventanas abiertas.';
  };

  useEffect(() => input.current?.focus(), []);
  useEffect(() => setSel(0), [query, tab]);
  useEffect(() => listRef.current?.children[sel]?.scrollIntoView({ block: 'nearest' }), [sel]);

  const choose = (row: Row | undefined) => {
    if (!row) return;
    close();
    row.run();
  };

  return (
    <Sheet title="Buscar" class="palette" onClose={close}>
      <input
        ref={input}
        class="text-input"
        value={query}
        placeholder={placeholder}
        autocapitalize="off"
        autocomplete="off"
        spellcheck={false}
        onInput={(e) => setQuery(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) {
            e.preventDefault();
            const i = tabs.findIndex((t) => t.id === tab);
            setTab(tabs[(i + (e.shiftKey ? -1 : 1) + tabs.length) % tabs.length].id);
          } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (rows.length) setSel((at + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length);
          } else if (e.key === 'Enter') {
            e.preventDefault();
            choose(rows[at]);
          }
        }}
      />
      {/* Out of the Tab order, which in the field moves between them; pressing one leaves the focus, and a phone's keyboard, as they were. */}
      <div class="seg palette-tabs" role="tablist" onMouseDown={(e) => e.preventDefault()}>
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" tabIndex={-1} aria-selected={t.id === tab} class={t.id === tab ? 'on' : ''} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'files' && files.data?.truncated && <p class="dim small palette-note">No se listan todos los ficheros: hay demasiados.</p>}
      <ul class="menu project-list" role="tabpanel" aria-label={TABS.find((t) => t.id === tab)!.label} ref={listRef} key={tab}>
        {rows.map((row, i) => (
          <li key={row.key}>
            <button class={`menu-item ${i === at ? 'selected' : ''}`} onClick={() => choose(row)} onMouseMove={() => i !== at && setSel(i)}>
              <span class="menu-icon">{row.icon}</span>
              <span class="project-text">
                <span class="project-name">{row.name}</span>
                {row.hint && <span class="project-hint">{row.hint}</span>}
              </span>
              {row.shortcut && <span class="palette-key">{shortcutLabel(row.shortcut)}</span>}
            </button>
          </li>
        ))}
        {!rows.length && <li class="dim pad">{nothing()}</li>}
      </ul>
    </Sheet>
  );
}
