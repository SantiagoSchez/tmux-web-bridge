import { Fragment } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { keptNames, listingRows, type ListingRow } from '../../../shared/file-tree';
import { prefs, setPref } from '../prefs';
import { baseName } from '../../../shared/folders';
import { absolutePath, backToProject, climbProject, enterFolder, isElsewhere, keepScroll, parentFromPath, projectKey, readFolder, rereadProject, shownFolder, takeReveal, toggleFolder, treeOf, type TreeProject } from '../projectTree';
import { revealEntry } from '../reveal';
import { route } from '../router';
import { findWindow, hosts, paneOf, toast } from '../state';
import { askNewFile, openFile } from './Files';
import { folderOf, folderTouched, sameFolder } from '../windowTabs';
import { useHoverTip } from './HoverTip';
import { FileTypeIcon, IconChevronRight, IconFolder, IconLocate, IconNewFile, IconReload, IconReveal } from './icons';

// The «Archivos» tab of the right column: the tree of the open window's project, the folder
// of its selected pane (Claude's folder while Claude runs there), or another folder the owner
// moved to with «..» or by tapping a folder's name. A folder's arrow and icon unfold it in
// place, read the first time; a file opens in the file viewer. What git ignores and the
// hidden entries show only with «Mostrar ocultos». What was unfolded, and the folder each
// project shows, live in projectTree.ts.

/** The open window's project, or a message when there is none. */
export function ProjectTree() {
  const r = route.value;
  const found = r.name === 'window' ? findWindow(r.host, r.window) : null;
  const pane = found && r.name === 'window' ? paneOf(found.window, r.pane) : undefined;
  if (!found || !pane?.path) return <p class="ptree-empty dim small">Abre un agente o un terminal para ver los archivos de su proyecto.</p>;
  const project: TreeProject = { origin: { host: found.host.id, window: found.window.id, pane: pane.id }, ...shownFolder(found.host.id, pane.path), project: pane.path };
  // One tree per folder shown: another folder mounts a new one, scrolled where it was left.
  return <Project key={projectKey(project)} project={project} />;
}

/** A project's header (the folder shown, the way back to the project's, «Nuevo fichero», «Volver a mirar», «Mostrar ocultos») and its tree. */
function Project({ project }: { project: TreeProject }) {
  const tree = treeOf(project);
  const top = tree.folders[''];
  const scroller = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void readFolder(project, '');
    // Unfolded with no read: carried up while its read was on its way.
    const { unfolded, folders } = treeOf(project);
    for (const rel of unfolded) if (!folders[rel]) void readFolder(project, rel);
  }, []);
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = treeOf(project).scroll;
  }, []);
  // Just gone up: the folder it came from shows, wherever the scroll it kept was, as soon as
  // its row is there (the folder shown may still be on its way).
  const [revealRel] = useState(() => takeReveal(project));
  const reveal = useRef(revealRel);
  useLayoutEffect(() => {
    if (reveal.current === null) return;
    const row = scroller.current?.querySelector<HTMLElement>(`[data-rel="${CSS.escape(reveal.current)}"]`);
    if (!row) return;
    row.scrollIntoView({ block: 'nearest' });
    reveal.current = null;
  }, [top]);
  const again = async () => {
    setBusy(true);
    await rereadProject(project);
    setBusy(false);
  };
  const listing = top && 'listing' in top ? top.listing : null;
  const shown = listing ? listing.path : project.root;
  const host = hosts.value.find((h) => h.id === project.origin.host);
  // «..»: the folder above, from the listing, or from the path while the folder loads or
  // failed. The folder it leaves is named in the one above by its last part; the home folder,
  // which the hub writes `~`, by its real name, when the machine gave it.
  const parent = listing ? listing.parent : parentFromPath(project.root, host?.home);
  const up = () => {
    if (!parent) return;
    const name = shown === '~' ? (host?.home ? baseName(host.home) : null) : baseName(shown);
    climbProject(project, parent, name);
  };
  // A file created or moved to the trash from the panel inside the project: its folders read again.
  const touched = folderTouched.value;
  useEffect(() => {
    if (!touched || touched.host !== project.origin.host) return;
    // The folder or any above it is the project's (a folded folder's kept contents go stale too).
    const inside = (d: string) => {
      for (let at = d; ; at = folderOf(at)) {
        if (sameFolder(at, shown) || sameFolder(at, project.root)) return true;
        if (at === '/' || at === '~' || !at.includes('/')) return false;
      }
    };
    if (touched.dirs.some(inside)) void again();
  }, [touched?.at]);
  return (
    <section class="ptree" aria-label="Archivos del proyecto">
      <div class="ptree-head">
        <span class="ptree-path">
          <BreakablePath path={shown} />
        </span>
        {isElsewhere(project) && (
          <button class="icon-btn" aria-label="Volver a la carpeta del proyecto" title="Volver a la carpeta del proyecto" onClick={() => backToProject(project)}>
            <IconLocate />
          </button>
        )}
        <button class="icon-btn" aria-label="Nuevo fichero" title="Nuevo fichero aquí" onClick={() => askNewFile(project.origin, project.root, shown)}>
          <IconNewFile />
        </button>
        <button class="icon-btn" aria-label="Volver a mirar" title="Volver a mirar" disabled={busy} onClick={() => void again()}>
          <IconReload />
        </button>
      </div>
      <label class="kb-check ptree-hidden small">
        <input type="checkbox" checked={prefs.value.treeHidden} onChange={(e) => setPref('treeHidden', e.currentTarget.checked)} />
        Mostrar ocultos
      </label>
      <div class="ptree-scroll scroll" ref={scroller} onScroll={(e) => keepScroll(project, e.currentTarget.scrollTop)} aria-busy={busy}>
        <ul class="ptree-list">
          {parent && (
            <li class="tree-node" style={{ '--depth': 0 }}>
              <button class="ptree-row ptree-up" style={{ '--depth': 0 }} aria-label={`Subir a ${parent}`} onClick={up}>
                <span class="ptree-chevron" aria-hidden="true" />
                <span class="ptree-icon" aria-hidden="true">
                  <IconFolder />
                </span>
                <span class="ptree-name">..</span>
              </button>
            </li>
          )}
          <FolderBody project={project} rel="" depth={0} />
        </ul>
      </div>
    </section>
  );
}

/** What a folder holds, as rows of its list: its entries, or «Cargando…», its error, «Vacía». */
function FolderBody({ project, rel, depth }: { project: TreeProject; rel: string; depth: number }) {
  const read = treeOf(project).folders[rel];
  const note = (text: string, cls = 'dim') => (
    <li class={`ptree-note tree-node small ${cls}`} style={{ '--depth': depth }}>
      {text}
    </li>
  );
  if (!read || 'loading' in read) return note('Cargando…');
  if ('error' in read) return note(read.error, 'ptree-error');
  const { listing } = read;
  const rows = listingRows(listing, prefs.value.treeHidden, keptNames(project.toPane, rel));
  return (
    <>
      {rows.map((row) => (row.dir ? <FolderRow key={`d:${row.name}`} project={project} rel={rel ? `${rel}/${row.name}` : row.name} row={row} depth={depth} /> : <FileRow key={`f:${row.name}`} project={project} rel={rel ? `${rel}/${row.name}` : row.name} row={row} depth={depth} />))}
      {!rows.length && note(listing.dirs.length || listing.files.length ? 'Solo hay entradas ocultas.' : 'Vacía.')}
      {!!listing.left && note(`${listing.left.toLocaleString('es')} ${listing.left === 1 ? 'entrada más sin mostrar' : 'entradas más sin mostrar'}: solo salen las 2000 primeras carpetas y los 2000 primeros ficheros.`)}
    </>
  );
}

type RowProps = { project: TreeProject; rel: string; row: ListingRow; depth: number };

/** The tip of a row: its path in the project, whole. */
const useRowTip = ({ project, rel }: RowProps) => useHoverTip(`ptree:${projectKey(project)}:${rel}`, () => <span class="ptree-tip">{rel}</span>);

/**
 * A folder, as the list view of the macOS Finder: its arrow and icon, a button that unfolds it
 * under itself and folds it again; its name, a button that shows the tree from it.
 */
function FolderRow(props: RowProps) {
  const { project, rel, row, depth } = props;
  const open = treeOf(project).unfolded.includes(rel);
  const tip = useRowTip(props);
  const dim = row.hidden || row.ignored ? 'dim' : '';
  return (
    <li class="tree-node" style={{ '--depth': depth }} data-rel={rel}>
      {/* The buttons are siblings, never one inside another: a button holds no button. */}
      <div class="ptree-folder">
        <button class={`ptree-toggle ${dim}`} style={{ '--depth': depth }} aria-expanded={open} aria-label={`${open ? 'Plegar' : 'Desplegar'} ${row.name}`} onClick={() => toggleFolder(project, rel)}>
          <span class={`ptree-chevron ${open ? 'open' : ''}`} aria-hidden="true">
            <IconChevronRight />
          </span>
          <span class="ptree-icon" aria-hidden="true">
            <IconFolder />
          </span>
        </button>
        <button class={`ptree-row ptree-enter ${dim}`} {...tip} onClick={() => enterFolder(project, rel)}>
          <span class="ptree-name">{row.name}</span>
        </button>
        <button
          class="icon-btn ptree-new"
          aria-label={`Nuevo fichero en ${rel}`}
          title={`Nuevo fichero en ${rel}`}
          onClick={() => {
            const dir = absolutePath(project, rel);
            askNewFile(project.origin, dir, dir);
          }}
        >
          <IconNewFile />
        </button>
        <RevealRow project={project} rel={rel} name={row.name} />
      </div>
      {open && (
        <ul class="ptree-list tree-branch" role="group" aria-label={row.name}>
          <FolderBody project={project} rel={rel} depth={depth + 1} />
        </ul>
      )}
    </li>
  );
}

/** A file: a button that opens it in the file viewer, and beside it the one that shows it in its folder. */
function FileRow(props: RowProps) {
  const { project, rel, row, depth } = props;
  const tip = useRowTip(props);
  return (
    <li class="tree-node" style={{ '--depth': depth }}>
      <div class="ptree-file">
        <button class={`ptree-row ${row.hidden || row.ignored ? 'dim' : ''}`} style={{ '--depth': depth }} {...tip} onClick={() => openFile(project.origin, absolutePath(project, rel))}>
          <span class="ptree-chevron" aria-hidden="true" />
          <span class="ptree-icon" aria-hidden="true">
            <FileTypeIcon name={row.name} />
          </span>
          <span class="ptree-name">{row.name}</span>
        </button>
        <RevealRow project={project} rel={rel} name={row.name} />
      </div>
    </li>
  );
}

/**
 * «Abrir carpeta» of a row, file or folder: the entry shown in the folder that holds it, where
 * the viewer's button would open it. Only under a mouse, on the row's hover or focus: the
 * stylesheet leaves it out on touch screens, where every row would carry one more button.
 */
function RevealRow({ project, rel, name }: { project: TreeProject; rel: string; name: string }) {
  const [busy, setBusy] = useState(false);
  const label = `Mostrar ${name} en su carpeta`;
  const reveal = () => {
    setBusy(true);
    revealEntry(project.origin, absolutePath(project, rel))
      .then((text) => toast(text), (err: Error) => toast(err.message, 'error'))
      .finally(() => setBusy(false));
  };
  return (
    <button class="icon-btn ptree-reveal" aria-label={label} title={label} disabled={busy} onClick={reveal}>
      <IconReveal />
    </button>
  );
}

/** A path that may wrap: a line break offered after each / and -, where a reader expects it. */
function BreakablePath({ path }: { path: string }) {
  const parts = path.split(/(?<=[/-])/);
  return (
    <>
      {parts.map((part, i) => (
        <Fragment key={i}>
          {part}
          {i < parts.length - 1 && <wbr />}
        </Fragment>
      ))}
    </>
  );
}
