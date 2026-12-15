import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { FileCreated, FileNew, FilePage, FileRef, FileSave, FileSaved, FilesError, FileTrashed, GitChange, GitChanges, GitDiffMode, GitStat, HostInfo, WindowInfo } from '../../../shared/types';
import type { TabFrom } from '../../../shared/window-tabs';
import { newFileName, textForm } from '../../../shared/files-edit';
import type { Editor } from '../codemirror';
import { fileType, isHtml } from '../../../shared/file-types';
import { api } from '../api';
import { localFolders, revealHere } from '../localFolder';
import { dialog, drawerOpen, hosts, scratchpadsOpen, toast } from '../state';
import { openWindow, route } from '../router';
import { fold } from '../../../shared/text';
import { changesTree, type ChangesNode } from '../../../shared/file-tree';
import { prefs, setPref } from '../prefs';
import { Select } from './Select';
import { closeTab, fileTabIsFolder, folderOf, openTab, resolveFileTab, setEdited, touchFolders, type FileOrigin, type FileScreen, type Tab } from '../windowTabs';
import { Markdown } from './Markdown';
import { TabPage } from './TabPage';
import { CodeView, WrapButton, type CodeViewProps } from './CodeView';

export type { FileOrigin };
import { FileTypeIcon, IconChevronRight, IconFileDiff, IconFileTree, IconFolder, IconReload } from './icons';

// The tabs of a window besides its terminal (WindowTabs.tsx): a file (an image, a PDF, Markdown
// and HTML rendered, any other text with its lines), the changed files of the window's repo, and
// their diff. The explorer's is in Explorer.tsx.

/**
 * Shows what is opened in a tab of its window, opening the window when another page is shown
 * (a window's menu in the list, the grid). Opened from a drawer on the phone (the project tree,
 * a window's menu), the drawer closes so the tab is seen, and the back button opens it again.
 * The terminal lets go of the focus.
 */
function openInTab(origin: FileOrigin, screen: FileScreen): void {
  if (!origin.window) return;
  (document.activeElement as HTMLElement | null)?.blur?.();
  const r = route.value;
  const here = r.name === 'window' && r.host === origin.host && r.window === origin.window;
  // In another window, the page changes: no way back to the drawer it came from (design D17).
  const from: TabFrom | null | undefined = !here ? null : scratchpadsOpen.value ? { drawer: 'pads' } : drawerOpen.value ? { drawer: 'list' } : undefined;
  if (!here) openWindow(origin.host, origin.window, origin.pane ?? null);
  scratchpadsOpen.value = false;
  drawerOpen.value = false;
  openTab(origin, screen, from);
}

export function openFile(origin: FileOrigin, path: string, line?: number): void {
  openInTab(origin, { kind: 'file', path, line });
}

/** The explorer at a folder: absolute, ~/…, or relative to the origin's panes (`.` is the pane's own). */
export function openExplorer(origin: FileOrigin, path: string): void {
  openInTab(origin, { kind: 'dir', path });
}

/** «Ficheros cambiados», which a window has one of; `mode`: the comparison it starts with, else the hub picks one. */
export function openChanges(origin: FileOrigin, mode?: GitDiffMode): void {
  openInTab(origin, { kind: 'changes', mode });
}

/**
 * «Nuevo fichero»: asks for a name, relative to `dir` of the origin's machine (`where` names it
 * in the question), and creates the file empty, its missing folders too; it opens in a tab
 * ready to edit, and the tree and the explorers showing its folder read it again.
 */
export function askNewFile(origin: FileOrigin, dir: string, where: string): void {
  dialog.value = {
    kind: 'prompt',
    title: 'Nuevo fichero',
    label: `En ${where}. Las carpetas que falten se crean.`,
    value: '',
    placeholder: 'carpeta/nombre.txt',
    confirm: 'Crear',
    onSubmit: (typed) => {
      const name = newFileName(typed);
      if ('error' in name) return toast(name.error, 'error');
      api<FileCreated>('/api/files/new', { host: origin.host, dir, name: name.name } satisfies FileNew).then(
        (r) => {
          touchFolders(origin.host, [dir, folderOf(r.path)]);
          openInTab(origin, { kind: 'file', path: r.path, edit: true });
        },
        (err: Error) => toast(err.message, 'error'),
      );
    },
  };
}

export const qs = (o: Record<string, string | undefined>) =>
  Object.entries(o)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${k}=${encodeURIComponent(v!)}`)
    .join('&');

const fileUrl = (o: FileOrigin, path: string) => `/api/files?${qs({ host: o.host, window: o.window, pane: o.pane, path })}`;

/** The hub's refusal of a file: `dir` when the path is a folder (absolute), to show it in the explorer. */
class FileFetchError extends Error {
  constructor(
    message: string,
    readonly dir?: string,
  ) {
    super(message);
  }
}

async function fileFetchError(res: Response): Promise<FileFetchError> {
  const body = (await res.json().catch(() => ({}))) as Partial<FilesError>;
  return new FileFetchError(typeof body.error === 'string' ? body.error : `Error ${res.status}`, typeof body.dir === 'string' ? body.dir : undefined);
}

/**
 * A text from the hub: its text, the file's whole path and size, its version (when asked for and
 * sent whole) and whether its bytes are valid UTF-8 (only then can it be edited and saved as is).
 */
async function fetchText(url: string, signal?: AbortSignal): Promise<{ text: string; path?: string; size?: number; version: string | null; utf8: boolean }> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw await fileFetchError(res);
  const path = res.headers.get('X-File-Path');
  const size = Number(res.headers.get('X-File-Size'));
  const bytes = await res.arrayBuffer();
  let text: string;
  let utf8 = true;
  try {
    // The byte order mark stays in the text, so saving it writes it back (textForm).
    text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    text = new TextDecoder('utf-8').decode(bytes);
    utf8 = false;
  }
  return { text, path: path ? decodeURIComponent(path) : undefined, size: Number.isFinite(size) ? size : undefined, version: res.headers.get('X-File-Version'), utf8 };
}

/** Whether it is there, and its whole path and size (without reading it). */
export async function probeFile(o: FileOrigin, path: string, signal?: AbortSignal): Promise<{ path: string; size: number }> {
  const res = await fetch(`${fileUrl(o, path)}&probe=1`, { signal });
  if (!res.ok) throw await fileFetchError(res);
  return (await res.json()) as { path: string; size: number };
}

/** The viewer reads this much of a text file; «Abrir aparte» gets all of it. */
const TEXT_MAX = 2 * 1024 * 1024;

/** «840 KB», «23,4 MB». */
export function fileSize(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toLocaleString('es-ES', { maximumFractionDigits: n < 100 * 1024 * 1024 ? 1 : 0 })} MB`;
}

/** How the viewer shows a file: an HTML page rendered; other code, archives and any other file read as text. */
export function fileKind(path: string): 'image' | 'pdf' | 'video' | 'audio' | 'markdown' | 'html' | 'text' {
  if (isHtml(path)) return 'html';
  const t = fileType(path);
  return t === 'code' || t === 'archive' || t === 'file' ? 'text' : t;
}
/** Whether the browser shows it from its URL (an image, a PDF, a video, sound), instead of the viewer reading its text. */
export const isMedia = (kind: ReturnType<typeof fileKind>) => kind !== 'markdown' && kind !== 'html' && kind !== 'text';
/** Whether what was read as text is not: a NUL byte gives away a binary file (an archive, a program, a video named otherwise). */
export const isBinary = (text: string) => text.includes('\0');
export { fileUrl };

// ---------------------------------------------------------------- a file

/** What is known of a file shown: read once per path, at most `max` bytes of its text. */
export interface LoadedFile {
  url: string;
  name: string;
  kind: ReturnType<typeof fileKind>;
  /** Its text (its first `max` bytes); null until read, and for media. */
  text: string | null;
  size: number | null;
  /** Its whole path on the machine, once the hub said it; the path asked for until then. */
  abs: string;
  error: string | null;
  /** A medium the hub confirmed is there (its URL can load). */
  found: boolean;
  binary: boolean;
  max: number;
  /** An HTML page's own address (a token for its folder), where it renders whole; null until the hub gives it, and for any other kind. */
  page: string | null;
  /** The version of the text read (its SHA-256), when asked for and the file came whole; a save checks it. */
  version: string | null;
  /** The text read is valid UTF-8. */
  utf8: boolean;
  /** Reads it again. */
  reload: () => void;
}

/**
 * A file of the machine for the viewer and the explorer's preview: images, PDFs, videos
 * and sound load from their URL (the hub is only asked whether it is there), text is read
 * up to `max` bytes, and an HTML page also gets the address it renders from. `folder`:
 * called when the path turns out to be a folder (its absolute path) instead of showing the error.
 * `versioned`: also asks for the text's version, for a tab that may save it.
 */
export function useFile(origin: FileOrigin, path: string, max: number, folder?: (dir: string) => void, versioned = false): LoadedFile {
  const url = fileUrl(origin, path);
  const kind = fileKind(path);
  const [text, setText] = useState<string | null>(null);
  const [size, setSize] = useState<number | null>(null);
  const [abs, setAbs] = useState<string>(path);
  const [error, setError] = useState<string | null>(null);
  const [found, setFound] = useState(false);
  const [page, setPage] = useState<string | null>(null);
  const [version, setVersion] = useState<string | null>(null);
  const [utf8, setUtf8] = useState(true);
  /** Bumped by `reload`: read again, showing the last text until the new one arrives. */
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!round) {
      setText(null);
      setSize(null);
      setAbs(path);
    }
    setError(null);
    setFound(false);
    setPage(null);
    const ctl = new AbortController();
    const fail = (err: Error) => {
      if (ctl.signal.aborted) return;
      if (err instanceof FileFetchError && err.dir && folder) folder(err.dir);
      else setError(err.message);
    };
    if (isMedia(kind)) {
      probeFile(origin, path, ctl.signal).then((r) => {
        setAbs(r.path);
        setSize(r.size);
        setFound(true);
      }, fail);
    } else {
      // A big text file: its beginning (a cut line or character at the end does not matter).
      fetchText(`${url}&max=${max}${versioned ? '&version=1' : ''}`, ctl.signal).then((r) => {
        setText(r.text);
        setVersion(r.version);
        setUtf8(r.utf8);
        if (r.path) setAbs(r.path);
        if (r.size !== undefined) setSize(r.size);
      }, fail);
    }
    if (kind === 'html') {
      const body: FileRef = { host: origin.host, window: origin.window, pane: origin.pane, path };
      api<FilePage>('/api/files/page', body).then((r) => !ctl.signal.aborted && setPage(r.url), fail);
    }
    return () => ctl.abort();
  }, [url, max, round]);

  const reload = () => setRound((n) => n + 1);
  return { url, name: path.split('/').pop() ?? path, kind, text, size, abs, error, found, binary: text !== null && isBinary(text), max, page, version, utf8, reload };
}

/** Whether a file shows as text with its lines: any text, and Markdown and HTML in their text view. */
export function showsCode(f: LoadedFile, raw = false): boolean {
  return f.text !== null && !f.binary && !f.error && (f.kind === 'text' || ((f.kind === 'markdown' || f.kind === 'html') && raw));
}

/** A file's content as its tab shows it; `more` says how to see the rest of a cut text. */
export function FileBody(props: { f: LoadedFile; line?: number; at?: number; raw?: boolean; more: string; code?: Pick<CodeViewProps, 'editable' | 'onChange' | 'onSave' | 'editor'> }) {
  const { f, line, at, raw, more, code } = props;
  const { url, name, kind, text, size, error, found, binary, page } = f;
  // A rendered page loads whole from its own address: only its text is cut.
  const rendersPage = kind === 'html' && !raw;
  return (
    <>
      {text !== null && !binary && size !== null && size > f.max && !rendersPage && (
        <p class="settings-state small">
          Solo los primeros {fileSize(f.max)} de {fileSize(size)}: {more}
        </p>
      )}
      {error ? (
        <p class="settings-state">{error}</p>
      ) : isMedia(kind) && !found ? (
        <p class="dim pad">Cargando…</p>
      ) : kind === 'image' ? (
        <div class="file-image">
          <img src={url} alt={name} />
        </div>
      ) : kind === 'pdf' ? (
        <iframe class="file-pdf" src={url} title={name} />
      ) : kind === 'video' ? (
        <video class="file-video" src={url} controls playsInline preload="metadata" />
      ) : kind === 'audio' ? (
        <audio class="file-audio" src={url} controls preload="metadata" />
      ) : text === null ? (
        <p class="dim pad">Cargando…</p>
      ) : binary ? (
        <p class="settings-state">No es un fichero de texto{size !== null ? ` (${fileSize(size)})` : ''}: aquí no se puede ver.</p>
      ) : kind === 'markdown' && !raw ? (
        <Markdown text={text.replace(/^\uFEFF/, '')} />
      ) : rendersPage ? (
        page === null ? (
          <p class="dim pad">Cargando…</p>
        ) : (
          // Scripts run, with an origin of their own: no popups, forms, top navigation or access to the panel.
          <iframe class="file-page" src={page} title={name} sandbox="allow-scripts" referrerpolicy="no-referrer" />
        )
      ) : (
        <CodeView text={text} name={name} line={line} at={at} {...code} />
      )}
    </>
  );
}

/**
 * A file's tab. A text file read whole, valid UTF-8, can be edited («Editar», then «Guardar» or
 * ⌘S/Ctrl+S): the save carries the version read, and the hub refuses it when the file changed
 * since, offering «Recargar» and «Sobrescribir». «Borrar» moves the file to its machine's trash.
 */
export function FileView({ tabKey, tab, screen }: { tabKey: string; tab: Tab; screen: Extract<FileScreen, { kind: 'file' }> }) {
  const origin = tab.origin;
  // A folder asked for as a file (a path without its last /) shows in the explorer, in its place.
  const f = useFile(origin, screen.path, TEXT_MAX, (dir) => fileTabIsFolder(tabKey, tab.id, dir), true);
  // A new file opens in its text, ready to edit.
  const [raw, setRaw] = useState(!!screen.edit);
  const [editing, setEditing] = useState(!!screen.edit);
  const [changed, setChanged] = useState(false);
  const [saving, setSaving] = useState(false);
  /** The hub's refusal of a save because the file changed since it was read. */
  const [conflict, setConflict] = useState<string | null>(null);
  /** The version the edits start from: the one read, then each one saved. */
  const [version, setVersion] = useState<string | null>(null);
  const editor = useRef<Editor | null>(null);
  const { url, name, kind, text, size, abs, binary, page } = f;
  useEffect(() => setVersion(f.version), [f.version, text]);
  // Its whole path, once the hub said it: another tab may hold the same file by another path.
  const known = size !== null;
  useEffect(() => {
    if (known) resolveFileTab(tabKey, tab.id, abs);
  }, [known, abs]);
  useEffect(() => setEdited(tabKey, tab.id, changed), [changed]);
  useEffect(() => () => setEdited(tabKey, tab.id, false), []);

  // Lines that end in more than one way cannot be saved as read: an editor joins them with one.
  const oneEnding = useMemo(() => f.text !== null && textForm(f.text).eol !== null, [f.text]);
  const editable = showsCode(f, raw) && f.utf8 && oneEnding && size !== null && size <= TEXT_MAX && version !== null;
  const machine = hosts.value.find((h) => h.id === origin.host)?.name ?? origin.host;
  const ref: FileRef = { host: origin.host, window: origin.window, pane: origin.pane, path: abs };
  const save = (force = false) => {
    const now = editor.current;
    if (!now || saving) return;
    setSaving(true);
    api<FileSaved>('/api/files/save', { ...ref, text: now.text(), version: force ? null : version } satisfies FileSave)
      .then(
        (r) => {
          setVersion(r.version);
          setConflict(null);
          now.markSaved();
          toast(`${name} guardado`);
        },
        (err: Error & { status?: number }) => (err.status === 409 ? setConflict(err.message) : toast(err.message, 'error')),
      )
      .finally(() => setSaving(false));
  };
  /** «Recargar»: the edits go, and the file is read again. */
  const reload = () => {
    setConflict(null);
    if (text !== null) editor.current?.setText(text);
    f.reload();
  };
  const trash = () => {
    dialog.value = {
      kind: 'confirm',
      title: `¿Mover ${name} a la papelera de ${machine}?`,
      message: changed ? 'Se pierden también los cambios sin guardar.' : 'Sigue en la papelera de esa máquina hasta que se vacíe.',
      confirm: 'Mover a la papelera',
      danger: true,
      onSubmit: () =>
        api<FileTrashed>('/api/files/trash', ref).then(
          (r) => {
            closeTab(tabKey, tab.id);
            touchFolders(origin.host, [folderOf(abs)]);
            toast(r.where ? `${name} está en la papelera de ${machine} (${r.where})` : `${name} está en la papelera de ${machine}`);
          },
          (err: Error) => toast(err.message, 'error'),
        ),
    };
  };

  const actions = (
    <>
      {editing && editable ? (
        <button class="btn btn-primary" disabled={!changed || saving} onClick={() => save()}>
          {saving ? 'Guardando…' : 'Guardar'}
        </button>
      ) : (
        editable && (
          <button
            class="btn"
            onClick={() => {
              setEditing(true);
              requestAnimationFrame(() => editor.current?.focus());
            }}
          >
            Editar
          </button>
        )
      )}
      {/* Back to the rendered view would drop the editor and its edits. */}
      {(kind === 'markdown' || kind === 'html') && text !== null && !binary && !(editing && raw) && (
        <button class="btn" onClick={() => setRaw(!raw)}>
          {raw ? 'Ver renderizado' : 'Ver el texto'}
        </button>
      )}
      {binary ? (
        <a class="btn" href={url} download={name}>
          Descargar
        </a>
      ) : kind === 'html' ? (
        // The page rendered, isolated as in the viewer; until the hub gives its address, nothing to open.
        page === null ? (
          <button class="btn" disabled>
            Abrir aparte
          </button>
        ) : (
          <a class="btn" href={page} target="_blank" rel="noreferrer">
            Abrir aparte
          </a>
        )
      ) : (
        <a class="btn" href={url} target="_blank" rel="noreferrer">
          Abrir aparte
        </a>
      )}
      <RevealButton origin={origin} path={screen.path} abs={abs} />
      {known && !f.error && (
        <button class="btn btn-danger-quiet" onClick={trash}>
          Borrar
        </button>
      )}
      {showsCode(f, raw) && <WrapButton />}
    </>
  );
  return (
    <TabPage title={name} subtitle={size !== null ? `${abs} · ${fileSize(size)}` : abs} actions={actions}>
      {conflict && (
        <div class="file-conflict" role="alert">
          <p>{conflict}.</p>
          <div class="file-conflict-actions">
            <button class="btn" onClick={reload}>
              Recargar
            </button>
            <button class="btn btn-danger" disabled={saving} onClick={() => save(true)}>
              Sobrescribir
            </button>
          </div>
        </div>
      )}
      <FileBody
        f={f}
        line={screen.line}
        at={screen.at}
        raw={raw}
        more="«Abrir aparte» lo trae entero."
        code={{ editable: editing && editable, onChange: setChanged, onSave: () => save(), editor }}
      />
    </TabPage>
  );
}

/**
 * «Abrir carpeta»: on this computer when the twb extension's helper answers here
 * (localFolders), with the file's whole path and its machine's home; otherwise the hub opens
 * the file's folder in the file manager of the machine that holds it. `abs` is the file's
 * whole path once the hub said it, else the path as typed.
 */
function RevealButton({ origin, path, abs }: { origin: FileOrigin; path: string; abs: string }) {
  const [busy, setBusy] = useState(false);
  const here = localFolders.value;
  const reveal = () => {
    setBusy(true);
    const host = hosts.value.find((h) => h.id === origin.host);
    const done = here !== null ? revealOnThisComputer(origin, path, abs, host?.home) : revealOnItsMachine(origin, path, host?.name ?? origin.host);
    done.then((text) => toast(text), (err: Error) => toast(err.message, 'error')).finally(() => setBusy(false));
  };
  return (
    <button class="btn" disabled={busy} onClick={reveal}>
      Abrir carpeta
    </button>
  );
}

async function revealOnItsMachine(origin: FileOrigin, path: string, machine: string): Promise<string> {
  const body: FileRef = { host: origin.host, window: origin.window, pane: origin.pane, path };
  await api('/api/files/reveal', body);
  return `Carpeta abierta en ${machine}`;
}

async function revealOnThisComputer(origin: FileOrigin, path: string, abs: string, home: string | undefined): Promise<string> {
  const whole = abs.startsWith('/') ? abs : (await probeFile(origin, path)).path;
  const { machine } = await revealHere(home ? { path: whole, home } : { path: whole });
  return machine ? `Carpeta abierta en este ordenador (${machine})` : 'Carpeta abierta en este ordenador';
}

// ---------------------------------------------------------------- changed files

const STATUS: Record<GitChange['status'], string> = { M: 'Modificado', A: 'Nuevo', D: 'Borrado', R: 'Renombrado', '?': 'Sin seguimiento', U: 'En conflicto' };

/** «Ficheros cambiados», a tab of the window: what it shows stays while the tab is open, a diff opened from it or not. */
export function ChangesView({ tab, mode: start }: { tabKey: string; tab: Tab; mode?: GitDiffMode }) {
  const origin = tab.origin;
  /** The comparison chosen; until then the hub picks one, and the answer says which. */
  const [asked, setAsked] = useState<GitDiffMode | undefined>(start);
  /** The branch of origin «Toda la rama» compares with ('': the one the branch started from). */
  const [picked, setPicked] = useState('');
  /**
   * What the branch choice offers, from the last answer: when a picked branch is gone or has
   * no history in common, the choice stays to pick another one.
   */
  const [choice, setChoice] = useState<Pick<GitChanges, 'defaultBase' | 'branches'> | null>(null);
  const [query, setQuery] = useState('');
  /** The folders folded in the tree, by their path in the repo. */
  const [folded, setFolded] = useState<string[]>([]);
  const [changes, setChanges] = useState<GitChanges | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mode = asked ?? changes?.mode ?? 'head';
  /** The request on its way: a newer one aborts it, so a late answer never shows. */
  const inFlight = useRef<AbortController | null>(null);
  const load = () => {
    inFlight.current?.abort();
    const ctl = (inFlight.current = new AbortController());
    setLoading(true);
    setError(null);
    fetch(`/api/git/changes?${qs({ host: origin.host, window: origin.window, pane: origin.pane, mode: asked, base: asked === 'branch' ? picked : undefined })}`, {
      signal: ctl.signal,
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? `Error ${res.status}`);
        if (ctl.signal.aborted) return;
        const c = data as GitChanges;
        setChanges(c);
        setChoice({ defaultBase: c.defaultBase, branches: c.branches });
      })
      .catch((err: Error) => {
        if (ctl.signal.aborted) return;
        setChanges(null);
        setError(err.message);
      })
      .finally(() => !ctl.signal.aborted && setLoading(false));
  };
  useEffect(() => {
    load();
    return () => inFlight.current?.abort();
  }, [asked, picked]);

  // The branches to pick besides the one it started from; a picked one that is gone stays, selected.
  const others = (choice?.branches ?? []).filter((b) => `origin/${b}` !== choice?.defaultBase);
  if (picked && !others.includes(picked)) others.push(picked);
  /** What the list should compare with now: a list of another one is not shown as this one's. */
  const want = picked ? `origin/${picked}` : choice?.defaultBase;
  const stale = !!changes && (changes.mode !== mode || (mode === 'branch' && changes.base?.ref !== want));
  const subtitle = changes ? `${changes.branch}${changes.base && mode === 'branch' ? ` · desde ${changes.base.ref}` : ''} · ${changes.root}` : undefined;
  // Every word has to be in the path (or the old one of a rename), in any order: «comp dial» finds components/Dialogs.tsx.
  const words = fold(query).split(/\s+/).filter(Boolean);
  const files = (changes?.files ?? []).filter((f) => {
    const hay = fold(`${f.path} ${f.from ?? ''}`);
    return words.every((w) => hay.includes(w));
  });
  const tree = prefs.value.changesTree;
  const open = (f: GitChange) => changes && openTab(origin, { kind: 'diff', changes, file: f });
  const toggleFolder = (path: string) => setFolded((was) => (was.includes(path) ? was.filter((p) => p !== path) : [...was, path]));
  const actions = (
    <>
      <div class="seg" role="radiogroup" aria-label="Comparar con">
        {(
          [
            ['head', 'Sin commit'],
            ['branch', 'Toda la rama'],
          ] as const
        ).map(([k, label]) => (
          <button key={k} role="radio" aria-checked={mode === k} class={mode === k ? 'on' : ''} onClick={() => setAsked(k)}>
            {label}
          </button>
        ))}
      </div>
      <button class="icon-btn" aria-label="Volver a mirar" title="Volver a mirar" disabled={loading} onClick={load}>
        <IconReload />
      </button>
      <button
        class={`icon-btn ${tree ? 'on' : ''}`}
        aria-label="Ver como árbol"
        aria-pressed={tree}
        title={tree ? 'Ver como lista' : 'Ver como árbol'}
        onClick={() => setPref('changesTree', !tree)}
      >
        <IconFileTree />
      </button>
    </>
  );
  return (
    <TabPage title="Ficheros cambiados" subtitle={subtitle} actions={actions}>
      {mode === 'branch' && choice?.defaultBase && others.length > 0 && (
        <Select
          class="text-input changes-base"
          aria-label="Comparar con la rama"
          value={picked}
          options={[{ value: '', label: choice.defaultBase }, ...others.map((b) => ({ value: b, label: `origin/${b}` }))]}
          onChange={(v) => {
            // The tab too: «auto» is the whole branch here, and has to stay so when the list comes back.
            setAsked('branch');
            setPicked(v);
          }}
        />
      )}
      {!!changes?.files.length && (
        <input
          class="text-input changes-search"
          type="search"
          value={query}
          placeholder={`Buscar entre los ${changes.files.length} ficheros`}
          aria-label="Buscar un fichero"
          autocomplete="off"
          spellcheck={false}
          onInput={(e) => setQuery(e.currentTarget.value)}
        />
      )}
      {error ? (
        <p class="settings-state">{error}</p>
      ) : !changes || (loading && stale) ? (
        <p class="dim pad">Cargando…</p>
      ) : !changes.files.length ? (
        <p class="dim pad">{mode === 'head' ? 'Nada sin commit.' : `Esta rama no tiene cambios respecto a ${changes.base?.ref ?? 'la principal'}.`}</p>
      ) : !files.length ? (
        <p class="dim pad">Ningún fichero cambiado coincide.</p>
      ) : (
        <ul class="menu">
          {words.length > 0 && (
            <li class="dim small changes-found">
              {files.length} de {changes.files.length} ficheros
            </li>
          )}
          {tree ? (
            <ChangesNodes nodes={changesTree(files)} depth={0} open={open} folded={folded} toggle={toggleFolder} />
          ) : (
            files.map((f) => {
              const slash = f.path.lastIndexOf('/');
              return (
                <li key={f.path}>
                  <ChangeButton f={f} open={open} hint={`${slash > 0 ? f.path.slice(0, slash) : 'En la raíz del repo'}${f.from ? ` · antes ${f.from}` : ''}`} />
                </li>
              );
            })
          )}
        </ul>
      )}
    </TabPage>
  );
}

/**
 * A changed file, in a row of the project tree's height: its status, its type's icon, its name
 * and, dimmed on the same line, its folder or former path; it opens its diff.
 */
function ChangeButton({ f, open, hint, depth = 0 }: { f: GitChange; open: (f: GitChange) => void; hint?: string; depth?: number }) {
  return (
    <button class="ptree-row changes-row" style={{ '--depth': depth }} title={f.path} onClick={() => open(f)}>
      <span class={`git-badge git-${f.status === '?' ? 'u' : f.status.toLowerCase()}`} title={STATUS[f.status]}>
        {f.status === '?' ? 'N' : f.status}
      </span>
      <span class="ptree-icon" aria-hidden="true">
        <FileTypeIcon name={f.path} />
      </span>
      <span class="ptree-name">{f.path.slice(f.path.lastIndexOf('/') + 1)}</span>
      {hint && <span class="changes-hint">{hint}</span>}
    </button>
  );
}

/**
 * The tree of «Ficheros cambiados»: each folder a row with its path (joined with the folders it
 * alone holds) and how many changed files it holds, which folds and unfolds what is under it;
 * each file as in the list, with only its former path under its name.
 */
function ChangesNodes(props: { nodes: ChangesNode[]; depth: number; open: (f: GitChange) => void; folded: string[]; toggle: (path: string) => void }) {
  const { nodes, depth, open } = props;
  return (
    <>
      {nodes.map((n) => {
        if (n.kind === 'file') {
          return (
            <li key={`f:${n.change.path}`} class="tree-node" style={{ '--depth': depth }}>
              <ChangeButton f={n.change} open={open} depth={depth} hint={n.change.from ? `antes ${n.change.from}` : undefined} />
            </li>
          );
        }
        const folded = props.folded.includes(n.path);
        const toggle = () => props.toggle(n.path);
        return (
          <li key={`d:${n.path}`} class="tree-node" style={{ '--depth': depth }}>
            <button class="ptree-row changes-row" style={{ '--depth': depth }} aria-expanded={!folded} onClick={toggle}>
              <span class={`ptree-chevron ${folded ? '' : 'open'}`} aria-hidden="true">
                <IconChevronRight />
              </span>
              <span class="ptree-icon" aria-hidden="true">
                <IconFolder />
              </span>
              <span class="ptree-name">{n.name}</span>
              <span class="changes-count dim small" aria-hidden="true">
                {n.count}
              </span>
              <span class="visually-hidden">
                , {n.count} {n.count === 1 ? 'fichero' : 'ficheros'}
              </span>
            </button>
            {!folded && (
              <ul class="menu tree-branch" role="group" aria-label={n.name}>
                <ChangesNodes {...props} nodes={n.children} depth={depth + 1} />
              </ul>
            )}
          </li>
        );
      })}
    </>
  );
}

// ---------------------------------------------------------------- a diff

interface DiffRow {
  kind: 'hunk' | 'add' | 'del' | 'ctx' | 'meta';
  text: string;
  old?: number;
  new?: number;
}

function parseDiff(diff: string): DiffRow[] {
  const rows: DiffRow[] = [];
  let o = 0;
  let n = 0;
  let inHunk = false;
  for (const l of diff.split('\n')) {
    const h = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@(.*)$/.exec(l);
    if (h) {
      o = Number(h[1]);
      n = Number(h[2]);
      inHunk = true;
      rows.push({ kind: 'hunk', text: l });
    } else if (!inHunk) {
      if (/^(Binary files|similarity|rename|new file|deleted file)/.test(l)) rows.push({ kind: 'meta', text: l });
    } else if (l.startsWith('+')) rows.push({ kind: 'add', text: l.slice(1), new: n++ });
    else if (l.startsWith('-')) rows.push({ kind: 'del', text: l.slice(1), old: o++ });
    else if (l.startsWith(' ')) rows.push({ kind: 'ctx', text: l.slice(1), old: o++, new: n++ });
    else if (l.startsWith('\\')) rows.push({ kind: 'meta', text: l });
    else if (l.startsWith('diff --git')) inHunk = false;
  }
  return rows;
}

/** A changed file's diff, a tab of the window. */
export function DiffView({ origin, changes, file }: { origin: FileOrigin; changes: GitChanges; file: GitChange }) {
  const [rows, setRows] = useState<DiffRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    fetchText(`/api/git/diff?${qs({ host: origin.host, root: changes.root, file: file.path, mode: changes.mode, base: changes.base?.commit })}`).then(
      (r) => setRows(parseDiff(r.text)),
      (err: Error) => setError(err.message),
    );
  }, [file.path, changes.mode]);
  const adds = rows?.filter((r) => r.kind === 'add').length ?? 0;
  const dels = rows?.filter((r) => r.kind === 'del').length ?? 0;
  const full = `${changes.root}/${file.path}`;
  return (
    <TabPage
      title={file.path.split('/').pop() ?? file.path}
      subtitle={`${file.path} · ${STATUS[file.status]}${rows ? ` · +${adds} −${dels}` : ''}`}
      actions={
        <>
          {file.status !== 'D' && (
            <button class="btn" onClick={() => openTab(origin, { kind: 'file', path: full })}>
              Ver el fichero
            </button>
          )}
          <button
            class="btn"
            onClick={() =>
              navigator.clipboard.writeText(full).then(
                () => toast('Ruta copiada'),
                () => toast('No se pudo copiar', 'error'),
              )
            }
          >
            Copiar la ruta
          </button>
        </>
      }
    >
      {error ? (
        <p class="settings-state">{error}</p>
      ) : !rows ? (
        <p class="dim pad">Cargando…</p>
      ) : !rows.length ? (
        <p class="dim pad">Sin diferencias de texto.</p>
      ) : (
        <div class="code-view diff-view">
          {rows.map((r, i) =>
            r.kind === 'hunk' || r.kind === 'meta' ? (
              <div key={i} class={`diff-${r.kind}`}>
                {r.text}
              </div>
            ) : (
              <div key={i} class={`code-line diff-${r.kind}`}>
                <span class="code-num">{r.old ?? ''}</span>
                <span class="code-num">{r.new ?? ''}</span>
                <span class="diff-sign">{r.kind === 'add' ? '+' : r.kind === 'del' ? '−' : ' '}</span>
                <span class="code-text">{r.text || ' '}</span>
              </div>
            ),
          )}
        </div>
      )}
    </TabPage>
  );
}

// ---------------------------------------------------------------- the window's folder and ± buttons

/** «12», «1,2k». */
function count(n: number): string {
  return n < 1000 ? String(n) : `${(n / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 })}k`;
}

/**
 * Next to the window's ··· : the lines added and removed in its repo since HEAD, read
 * when the window opens, every 15 s while it is on screen and when its Claude changes
 * state. Opens «Ficheros cambiados». Not shown outside a repo.
 */
export function ChangesButton({ host, window, paneId }: { host: HostInfo; window: WindowInfo; paneId?: string }) {
  const [stat, setStat] = useState<GitStat | null>(null);
  const origin: FileOrigin = { host: host.id, window: window.id, pane: paneId };
  useEffect(() => {
    let alive = true;
    const ctl = new AbortController();
    const load = () => {
      if (document.hidden) return;
      fetch(`/api/git/stat?${qs({ host: origin.host, window: origin.window, pane: origin.pane })}`, { signal: ctl.signal })
        .then((res) => (res.ok ? res.json() : null))
        .then((s: GitStat | null) => alive && setStat(s), () => {});
    };
    load();
    const t = setInterval(load, 15_000);
    document.addEventListener('visibilitychange', load);
    return () => {
      alive = false;
      ctl.abort();
      clearInterval(t);
      document.removeEventListener('visibilitychange', load);
    };
  }, [host.id, window.id, paneId, window.state, host.status]);
  if (!stat) return null;
  const clean = !stat.added && !stat.removed && !stat.files;
  const since = stat.mode === 'branch' ? `desde ${stat.base ?? 'su rama base'}` : 'sin commit';
  const label = clean ? `Ficheros cambiados (${since}): ninguno` : `Ficheros cambiados (${since}): ${stat.files}, +${stat.added} −${stat.removed} líneas`;
  return (
    <button class={`changes-btn ${clean ? 'clean' : 'changes-lines'}`} aria-label={label} title={label} onClick={() => openChanges(origin, stat.mode)}>
      {clean ? (
        <IconFileDiff />
      ) : (
        <>
          <span class="changes-add">+{count(stat.added)}</span>
          <span class="changes-del">−{count(stat.removed)}</span>
        </>
      )}
    </button>
  );
}
