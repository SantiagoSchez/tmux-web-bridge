import { signal } from '@preact/signals';
import { Fragment } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { columnName, githubOrigin, openTaskOf } from '../../../shared/board';
import { isBoards, isIssues, isLists, isRepos } from '../../../shared/explorer-cache';
import { labelColumns, nameBreaks, placeKey as keyOf, splitHidden } from '../../../shared/task-explorer';
import type { GitHubInfo, GitHubIssueSummary, GitHubRepo, TrelloBoard, TrelloInfo, TrelloList, WorkItemDetail } from '../../../shared/types';
import { api } from '../api';
import { keep, keptAccount, keptValue } from '../explorerCache';
import { setPref } from '../prefs';
import { hubSettings, tasks, taskLayer, toast, wsStatus, type ExplorerItem as Item, type ExplorerPlace as Place } from '../state';
import { fold } from '../../../shared/text';
import { ago } from '../time';
import { hub } from '../ws';
import { Sheet } from './Sheet';
import { Markdown } from './Markdown';
import { originPlace, TaskForm } from './TaskForm';
import { IconChevronDown, IconExpand, IconEyeOff, IconReload } from './icons';
import { loadTrelloInfo, trelloInfo } from './TrelloSettings';

// The explorer of the «Tareas» board: the Trello boards and GitHub repositories the panel's
// accounts reach as a grid (the ones hidden on any device under «Ocultos»), a board's lists or
// a repository's labels as columns of cards or issues with their details, one of them whole
// (its description, checklists, attachments and comments), and the task form for the one
// chosen. What it reads is kept on the device and shown at once the next time,
// read again past an hour or with «Volver a leer» (explorerCache.ts).

const placeKey = (p: Place) => (p.kind === 'trello' ? keyOf('trello', p.board.id) : keyOf('github', p.repo.repo));
const boardKey = (b: TrelloBoard) => keyOf('trello', b.id);
const repoKey = (r: GitHubRepo) => keyOf('github', r.repo);

/**
 * For each step from the columns on, by its depth (0 the columns, 1 the item whole or a form,
 * 2 a form over the item whole), what had the focus when the step above it opened: it gets the
 * focus back when that step closes. Read as the step opens, since the one below turns inert
 * right after and the browser takes the focus away from it.
 */
const openers: (HTMLElement | null)[] = [];

function noteOpener(depth: number): void {
  const a = document.activeElement;
  openers[depth] = a instanceof HTMLElement && a !== document.body ? a : null;
}

/**
 * The explorer, as a sheet over the board: from the boards and repositories down to the form.
 * Its steps are in `taskLayer`, so the phone's back button goes back one at a time. From the
 * columns on, each step is a sheet over the one it was opened from, which stays mounted and
 * inert: going back finds it as it was left (its search, the column scrolled to).
 */
export function TaskExplorer() {
  const layer = taskLayer.value;
  const { place, viewing, picked } = layer?.kind === 'explorer' ? layer : {};
  const close = () => (taskLayer.value = null);
  const top = place ? Number(!!viewing) + Number(!!picked) : -1;
  const was = useRef(top);
  // Back one step: the focus goes back to what opened the one that closed. After the sheets'
  // own effects, so the one below is no longer inert and can take it.
  useEffect(() => {
    const opener = top >= 0 && top < was.current ? openers[top] : null;
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    was.current = top;
  }, [top]);

  const open = (p: Place) => {
    setPref('taskPlace', p);
    taskLayer.value = { kind: 'explorer', place: p };
  };

  if (!place) return <Places open={open} close={close} />;
  return (
    <>
      <PlaceItems
        place={place}
        inert={top > 0}
        pick={(i) => {
          noteOpener(0);
          taskLayer.value = { kind: 'explorer', place, picked: i };
        }}
        view={(i) => {
          noteOpener(0);
          taskLayer.value = { kind: 'explorer', place, viewing: i };
        }}
        back={() => (taskLayer.value = { kind: 'explorer' })}
        close={close}
      />
      {viewing && (
        <ItemDetail
          key={viewing.origin.url}
          place={place}
          item={viewing}
          inert={!!picked}
          pick={() => {
            noteOpener(1);
            taskLayer.value = { kind: 'explorer', place, viewing, picked: viewing };
          }}
          back={() => (taskLayer.value = { kind: 'explorer', place })}
        />
      )}
      {/* The form's «Volver», a tap outside and Escape go back to the step it came from: the item
          whole, or the columns. Adding the task closes the whole explorer. */}
      {picked && <TaskForm origin={picked.origin} labels={picked.labels} back={() => (taskLayer.value = { kind: 'explorer', place, viewing })} close={close} />}
    </>
  );
}

/**
 * Hides a board or a repository on every device, or shows it again: the hub keeps the whole
 * list and sends it to every panel. Shown here at once; without the socket, nothing changes.
 */
function setHidden(key: string, hide: boolean): void {
  const settings = hubSettings.value;
  if (wsStatus.value !== 'open' || !settings) return toast('Sin conexión con el servidor central: no se ha cambiado', 'error');
  const rest = settings.explorerHidden.filter((k) => k !== key);
  const explorerHidden = hide ? [...rest, key] : rest;
  hubSettings.value = { ...settings, explorerHidden };
  hub.send({ t: 'settings', settings: { explorerHidden } });
}

/** A tile's name, which may break only after «/», «-», «.» or «_», never inside a word. */
function TileName({ name }: { name: string }) {
  return (
    <span class="place-name">
      {nameBreaks(name).map((part, i) => (
        <Fragment key={i}>
          {i > 0 && <wbr />}
          {part}
        </Fragment>
      ))}
    </span>
  );
}

/**
 * A board or a repository: a tile that opens it, with a button in its corner to hide it or,
 * under «Ocultos», to show it again. Each part of its hint stays on one line.
 */
function PlaceTile({ name, hint, hidden, onOpen, onToggle }: { name: string; hint: string[]; hidden: boolean; onOpen: () => void; onToggle: () => void }) {
  return (
    <li class={`place-tile ${hidden ? 'is-hidden' : ''}`}>
      <button class="place-open" onClick={onOpen}>
        <TileName name={name} />
        <span class="project-hint place-hint">
          {hint.map((part, i) => (
            <Fragment key={i}>
              {i > 0 && ' · '}
              <span>{part}</span>
            </Fragment>
          ))}
        </span>
      </button>
      {hidden ? (
        <button class="btn btn-small place-toggle" aria-label={`Mostrar ${name}`} onClick={onToggle}>
          Mostrar
        </button>
      ) : (
        <button class="icon-btn place-toggle" aria-label={`Ocultar ${name}`} title="Ocultar" onClick={onToggle}>
          <IconEyeOff />
        </button>
      )}
    </li>
  );
}

/** The hub's GitHub account as last read: whose repositories and issues the device keeps. */
const githubInfo = signal<GitHubInfo | null>(null);

function loadGitHubInfo(): void {
  api<GitHubInfo>('/api/github').then(
    (i) => void (githubInfo.value = i),
    // The hub did not answer: as if GitHub had not, so what this device kept still shows.
    (err: Error) => void (githubInfo.value = { configured: true, error: err.message }),
  );
}

/** Whose kept boards and cards show (see explorerAccount): Trello's account as the hub said it. */
const trelloAccount = (i: TrelloInfo | null) => keptAccount('trello', i && { configured: i.configured, account: i.member });
/** Whose kept repositories and issues show: GitHub's account as the hub said it. */
const githubAccount = (i: GitHubInfo | null) => keptAccount('github', i && { configured: i.configured, account: i.user });

/** A list read from the hub through what this device kept of it. */
interface Kept<T> {
  /** What shows: what was kept, or what was just read; null until there is either. */
  value: T[] | null;
  /** When what shows was read. */
  at: number | null;
  /** Why the last reading failed. */
  error: string | null;
  loading: boolean;
  /** Reads it again whatever its age («Volver a leer»). */
  reload: () => void;
}

/**
 * What this device kept under `key`, shown at once, and read again from the hub when there is
 * none or it is more than an hour old. A null key reads nothing (the hub has not said whose
 * account it is yet); without an `account` (no account, or none this device knows) nothing
 * kept is shown or kept. `slim` is what is kept of a reading. A failed reading leaves what shows, with its error.
 */
function useKept<T>(key: string | null, account: string | undefined, load: () => Promise<T[]>, isValue: (v: unknown) => v is T[], slim: (v: T[]) => unknown[] = (v) => v): Kept<T> {
  const [state, setState] = useState<Omit<Kept<T>, 'reload'>>({ value: null, at: null, error: null, loading: false });
  // A reading answered after the key changed, or after a newer reading, is dropped.
  const latest = useRef(0);
  const read = (k: string) => {
    const n = ++latest.current;
    setState((s) => ({ ...s, loading: true }));
    load().then(
      (value) => {
        if (n !== latest.current) return;
        if (account) keep(k, account, slim(value));
        setState({ value, at: Date.now(), error: null, loading: false });
      },
      (err: Error) => {
        if (n !== latest.current) return;
        setState((s) => ({ ...s, error: err.message, loading: false }));
      },
    );
  };
  useEffect(() => {
    latest.current++;
    if (!key) return setState({ value: null, at: null, error: null, loading: false });
    const hit = account ? keptValue(key, account, isValue) : null;
    setState({ value: hit?.value ?? null, at: hit?.at ?? null, error: null, loading: false });
    if (!hit || hit.stale) read(key);
  }, [key, account]);
  return { ...state, reload: () => void (key && read(key)) };
}

/** How old what shows is, or that it is being read or could not be read again. */
function ReadAge({ at, loading, error }: { at: number | null; loading: boolean; error: string | null }) {
  if (at === null) return null;
  return (
    <p class={`small explorer-age ${error ? 'settings-state' : 'dim'}`} role="status">
      {error ? `No se ha podido volver a leer: ${error}` : `Leído ${ago(at)}${loading ? ' · leyendo de nuevo…' : ''}`}
    </p>
  );
}

const boardHint = (b: TrelloBoard) => [b.updatedAt ? `Actualizado ${ago(Date.parse(b.updatedAt))}` : 'Trello'];
const repoHint = (r: GitHubRepo) => [...(r.private ? ['Privado'] : []), `Actualizado ${ago(Date.parse(r.updatedAt))}`];

/** The boards and the repositories as tiles, the latest updated first, each under its origin; the hidden ones folded at the end. */
function Places({ open, close }: { open: (p: Place) => void; close: () => void }) {
  const trello = trelloInfo.value;
  const github = githubInfo.value;
  useEffect(() => {
    void loadTrelloInfo();
    loadGitHubInfo();
  }, []);
  const boardsKept = useKept(trello?.configured ? 'places:trello' : null, trelloAccount(trello), () => api<TrelloBoard[]>('/api/trello/boards'), isBoards);
  const reposKept = useKept(github?.configured ? 'places:github' : null, githubAccount(github), () => api<GitHubRepo[]>('/api/github/repos'), isRepos);
  // What shows of each origin: its list, the error of a first reading, or null while it loads.
  const boards = boardsKept.value ?? boardsKept.error;
  const repos = reposKept.value ?? reposKept.error;
  // The age of the oldest of the two, and the error of a reading that failed over what was kept.
  const ats = [boardsKept.at, reposKept.at].filter((t): t is number => t !== null);
  const againError = (boardsKept.value && boardsKept.error) || (reposKept.value && reposKept.error) || null;

  const hiddenKeys = hubSettings.value?.explorerHidden ?? [];
  const trelloSplit = splitHidden(Array.isArray(boards) ? boards : [], boardKey, hiddenKeys);
  const githubSplit = splitHidden(Array.isArray(repos) ? repos : [], repoKey, hiddenKeys);
  const hiddenCount = trelloSplit.hidden.length + githubSplit.hidden.length;

  const boardTile = (b: TrelloBoard, hidden: boolean) => (
    <PlaceTile key={b.id} name={b.name} hint={boardHint(b)} hidden={hidden} onOpen={() => open({ kind: 'trello', board: b })} onToggle={() => setHidden(boardKey(b), !hidden)} />
  );
  const repoTile = (r: GitHubRepo, hidden: boolean) => (
    <PlaceTile key={r.repo} name={r.repo} hint={repoHint(r)} hidden={hidden} onOpen={() => open({ kind: 'github', repo: r })} onToggle={() => setHidden(repoKey(r), !hidden)} />
  );

  return (
    <Sheet
      title="Añadir una tarea"
      subtitle="Elige un tablero o un repositorio"
      class="trello-sheet places-sheet"
      action={{
        label: 'Volver a leer',
        icon: <IconReload />,
        onClick: () => {
          boardsKept.reload();
          reposKept.reload();
        },
      }}
      onClose={close}
    >
      <ReadAge at={ats.length ? Math.min(...ats) : null} loading={boardsKept.loading || reposKept.loading} error={againError} />
      <h3 class="explorer-group">Trello</h3>
      {!trello ? (
        <p class="dim pad">Cargando…</p>
      ) : !trello.configured ? (
        <p class="settings-state small">El panel no tiene cuenta de Trello: añádela en Ajustes › Trello.</p>
      ) : typeof boards === 'string' ? (
        <p class="settings-state small">{boards}</p>
      ) : !boards ? (
        <p class="dim pad">Cargando tableros…</p>
      ) : !trelloSplit.shown.length ? (
        <p class="dim pad">{boards.length ? 'Todos los tableros están en «Ocultos».' : 'La cuenta no tiene tableros abiertos.'}</p>
      ) : (
        <ul class="place-grid">{trelloSplit.shown.map((b) => boardTile(b, false))}</ul>
      )}
      <h3 class="explorer-group">GitHub</h3>
      {!github ? (
        <p class="dim pad">Cargando…</p>
      ) : !github.configured ? (
        <p class="settings-state small">El panel no tiene cuenta de GitHub: añádela en Ajustes › GitHub.</p>
      ) : typeof repos === 'string' ? (
        <p class="settings-state small">{repos}</p>
      ) : !repos ? (
        <p class="dim pad">Cargando repositorios…</p>
      ) : !githubSplit.shown.length ? (
        <p class="dim pad">{repos.length ? 'Todos los repositorios están en «Ocultos».' : 'La cuenta no llega a ningún repositorio.'}</p>
      ) : (
        <ul class="place-grid">{githubSplit.shown.map((r) => repoTile(r, false))}</ul>
      )}
      {hiddenCount > 0 && (
        <details class="explorer-hidden">
          <summary>
            <IconChevronDown />
            Ocultos · {hiddenCount}
          </summary>
          <ul class="place-grid">
            {trelloSplit.hidden.map((b) => boardTile(b, true))}
            {githubSplit.hidden.map((r) => repoTile(r, true))}
          </ul>
        </details>
      )}
    </Sheet>
  );
}

/** A card's or an issue's description as a line of text: the first words, without Markdown marks. */
const summary = (md: string) =>
  md
    .replace(/[#>*_`[\]]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 240);

/** What is kept of a description: the columns show only its start, and the detail reads it whole. */
const KEPT_DESC = 300;
const slimLists = (lists: TrelloList[]) => lists.map((l) => ({ ...l, cards: l.cards.map((c) => ({ ...c, desc: c.desc.slice(0, KEPT_DESC) })) }));
const slimIssues = (issues: GitHubIssueSummary[]) => issues.map((i) => ({ ...i, body: i.body.slice(0, KEPT_DESC) }));

/** A column of the board: a Trello list, or a GitHub label (null: the issues without one). */
interface Column {
  key: string;
  name: string;
  items: Item[];
}

/** The cards of a board by list, or the issues of a repository by label, as columns; a search looks through all of them. */
function PlaceItems({ place, inert, pick, view, back, close }: { place: Place; inert: boolean; pick: (i: Item) => void; view: (i: Item) => void; back: () => void; close: () => void }) {
  const [query, setQuery] = useState('');
  const onTrello = place.kind === 'trello';
  // Opened straight on the last place, the account may not have been read yet.
  useEffect(() => {
    if (onTrello) void loadTrelloInfo();
    else loadGitHubInfo();
  }, [onTrello]);
  const info = onTrello ? trelloInfo.value : githubInfo.value;
  const key = info ? placeKey(place) : null;
  const account = onTrello ? trelloAccount(trelloInfo.value) : githubAccount(githubInfo.value);
  const listsKept = useKept(onTrello ? key : null, account, () => api<TrelloList[]>(`/api/trello/boards/${encodeURIComponent(place.kind === 'trello' ? place.board.id : '')}`), isLists, slimLists);
  const issuesKept = useKept(
    onTrello ? null : key,
    account,
    () => {
      const [owner, name] = place.kind === 'github' ? place.repo.repo.split('/') : [];
      return api<GitHubIssueSummary[]>(`/api/github/repos/${encodeURIComponent(owner ?? '')}/${encodeURIComponent(name ?? '')}/issues`);
    },
    isIssues,
    slimIssues,
  );
  const kept = onTrello ? listsKept : issuesKept;
  const lists = listsKept.value;
  const issues = issuesKept.value;
  // A failed first reading shows in place of the columns; one over what was kept, above them.
  const error = kept.value ? null : kept.error;

  // The columns with their items: a board's lists in order, or a repository's labels.
  const columns = useMemo<Column[] | null>(() => {
    if (place.kind === 'trello') {
      if (!lists) return null;
      const board = { id: place.board.id, name: place.board.name };
      return lists.map((l) => ({
        key: l.id,
        name: l.name,
        items: l.cards.map((c) => ({
          origin: { kind: 'trello', card: c.id, shortLink: c.url.replace(/\/+$/, '').split('/').pop() ?? '', idShort: c.idShort, board, title: c.name, url: c.url },
          number: c.idShort,
          labels: c.labels,
          people: c.members,
          desc: c.desc,
          updatedAt: c.updatedAt,
        })),
      }));
    }
    if (!issues) return null;
    const items: Item[] = issues.map((i) => ({
      origin: githubOrigin(i),
      number: i.number,
      labels: i.labels,
      people: i.assignees,
      desc: i.body,
      updatedAt: i.updatedAt,
    }));
    return labelColumns(items).map((c) => ({ key: c.label === null ? '' : `label:${c.label}`, name: c.label ?? 'Sin etiqueta', items: c.items }));
  }, [lists, issues]);

  // A search looks through every item: by number (#12, 12) or by title, accents aside. Each
  // column keeps its matches, and a column without any is left out.
  const q = fold(query.trim());
  const found = useMemo(() => {
    if (!q || !columns) return null;
    const num = /^#?\d+$/.test(q) ? Number(q.replace('#', '')) : null;
    const matches = (i: Item) => (num !== null ? i.number === num : fold(i.origin.title).includes(q));
    const shown = columns.map((c) => ({ ...c, items: c.items.filter(matches) })).filter((c) => c.items.length);
    // An issue under two labels is one match.
    const count = new Set(shown.flatMap((c) => c.items.map((i) => i.number))).size;
    return { shown, count };
  }, [q, columns]);
  const shown = found?.shown ?? columns ?? [];

  const trello = place.kind === 'trello';
  const title = trello ? place.board.name : place.repo.repo;
  return (
    <Sheet title={title} subtitle={trello ? 'Trello' : 'GitHub'} class="columns-sheet" back={{ label: 'Tableros y repositorios', onClick: back }} inert={inert} onClose={close}>
      <div class="trello-top">
        <input
          class="text-input"
          type="search"
          value={query}
          placeholder={trello ? 'Buscar una tarjeta (título o número)' : 'Buscar un issue (título o número)'}
          aria-label="Buscar"
          autocomplete="off"
          onInput={(e) => setQuery(e.currentTarget.value)}
        />
        <button class="icon-btn" aria-label="Volver a leer" title="Volver a leer" onClick={kept.reload}>
          <IconReload />
        </button>
      </div>
      <ReadAge at={kept.at} loading={kept.loading} error={kept.value ? kept.error : null} />
      {found && (
        <p class="dim small trello-found">
          {found.count} {trello ? `tarjeta${found.count === 1 ? '' : 's'} en todo el tablero` : `issue${found.count === 1 ? '' : 's'}`}
        </p>
      )}
      {error ? (
        <p class="settings-state">{error}</p>
      ) : !columns ? (
        <p class="dim pad">{trello ? 'Cargando tarjetas…' : 'Cargando issues…'}</p>
      ) : !shown.length ? (
        <p class="dim pad">{found ? 'Nada coincide.' : trello ? 'Este tablero no tiene listas abiertas.' : 'Este repositorio no tiene issues abiertos.'}</p>
      ) : (
        <div class="task-columns" role="list" aria-label={trello ? 'Listas' : 'Etiquetas'}>
          {shown.map((c) => (
            <section key={c.key} class="task-column" role="listitem" aria-label={c.name}>
              <h4 class="task-column-head">
                <span class="task-column-name">{c.name}</span> <span class="dim">{c.items.length}</span>
              </h4>
              {c.items.length ? (
                <ul class="task-column-items">
                  {c.items.map((i) => (
                    <ItemCard key={`${i.origin.kind}:${i.number}`} item={i} pick={pick} view={view} />
                  ))}
                </ul>
              ) : (
                <p class="dim small task-column-empty">{trello ? 'Sin tarjetas' : 'Sin issues'}</p>
              )}
            </section>
          ))}
        </div>
      )}
    </Sheet>
  );
}

/**
 * A card or an issue: labels, number and title, the start of its description, people and last
 * update; one already on the board says where. «Ver entera» sits beside the card's own button
 * (a button inside a button is invalid HTML), and works on one already on the board too.
 */
function ItemCard({ item, pick, view }: { item: Item; pick: (i: Item) => void; view: (i: Item) => void }) {
  const open = openTaskOf(tasks.value, item.origin);
  const desc = summary(item.desc);
  return (
    <li class="explorer-item">
      <button class="task-card" disabled={!!open} onClick={() => pick(item)}>
        {item.labels.length > 0 && (
          <span class="trello-labels">
            {item.labels.map((x, n) => (
              <span key={n} class={`trello-label tl-${x.color ?? 'none'}`}>
                {x.name || ' '}
              </span>
            ))}
          </span>
        )}
        <span class="task-card-title">
          <span class="trello-num">#{item.number}</span> {item.origin.title}
        </span>
        {desc && <span class="explorer-desc">{desc}</span>}
        <span class="project-hint">{[item.people.length ? item.people.join(', ') : null, `Actualizado ${ago(Date.parse(item.updatedAt))}`].filter(Boolean).join(' · ')}</span>
        {open && <span class="explorer-on-board">Ya en {columnName(open.column)}</span>}
      </button>
      <button class="icon-btn explorer-expand" aria-label={`Ver entera: #${item.number} ${item.origin.title}`} title="Ver entera" onClick={() => view(item)}>
        <IconExpand />
      </button>
    </li>
  );
}

/** Where the hub reads an item whole. */
function detailPath(o: Item['origin']): string {
  if (o.kind === 'trello') return `/api/trello/cards/${encodeURIComponent(o.card)}/detail`;
  const [owner, name] = o.repo.split('/');
  return `/api/github/repos/${encodeURIComponent(owner ?? '')}/${encodeURIComponent(name ?? '')}/issues/${o.number}/detail`;
}

/** A date as «hace 3 d», with the exact one on hover. */
function When({ at }: { at: string }) {
  const t = Date.parse(at);
  return <time dateTime={at} title={new Date(t).toLocaleString()}>{ago(t)}</time>;
}

/**
 * A card or an issue whole: its header from the columns, drawn at once, then its description,
 * checklists, attachments and comments when the hub has read them. Images become links, so the
 * panel never downloads them. From here it opens in Trello or GitHub, or becomes a task.
 */
function ItemDetail({ place, item, inert, pick, back }: { place: Place; item: Item; inert: boolean; pick: () => void; back: () => void }) {
  const [detail, setDetail] = useState<WorkItemDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    setDetail(null);
    setError(null);
    api<WorkItemDetail>(detailPath(item.origin)).then(
      (d) => current && setDetail(d),
      (err: Error) => current && setError(err.message),
    );
    return () => void (current = false);
  }, [item.origin.url]);

  const open = openTaskOf(tasks.value, item.origin);
  const trello = item.origin.kind === 'trello';
  return (
    <Sheet
      title={`#${item.number} ${item.origin.title}`}
      subtitle={originPlace(item.origin)}
      class="item-detail-sheet"
      inert={inert}
      back={{ label: place.kind === 'trello' ? place.board.name : place.repo.repo, onClick: back }}
      onClose={back}
    >
      <div class="item-detail-head">
        {item.labels.length > 0 && (
          <span class="trello-labels">
            {item.labels.map((x, n) => (
              <span key={n} class={`trello-label tl-${x.color ?? 'none'}`}>
                {x.name || ' '}
              </span>
            ))}
          </span>
        )}
        <span class="project-hint">
          {item.people.length > 0 && `${item.people.join(', ')} · `}Actualizado <When at={item.updatedAt} />
        </span>
        <div class="row-btns">
          <button class="btn btn-primary" disabled={!!open} onClick={pick}>
            Crear tarea
          </button>
          <a class="btn" href={item.origin.url} target="_blank" rel="noopener noreferrer">
            {trello ? 'Abrir en Trello' : 'Abrir en GitHub'}
          </a>
          {open && <span class="explorer-on-board">Ya en {columnName(open.column)}</span>}
        </div>
      </div>
      {error ? (
        <p class="settings-state">{error}</p>
      ) : !detail ? (
        <p class="dim pad">{trello ? 'Cargando la tarjeta…' : 'Cargando el issue…'}</p>
      ) : (
        <>
          <section class="item-detail-section" aria-label="Descripción">
            {detail.body.trim() ? <Markdown text={detail.body} imagesAsLinks /> : <p class="dim">Sin descripción.</p>}
          </section>
          {detail.checklists.map((c, n) => (
            <section key={n} class="item-detail-section">
              <h4>
                {c.name} <span class="dim">{c.items.filter((i) => i.done).length}/{c.items.length}</span>
              </h4>
              <ul class="item-checklist">
                {c.items.map((i, k) => (
                  <li key={k} class={i.done ? 'done' : undefined}>
                    <input type="checkbox" checked={i.done} disabled aria-label={i.name} /> <span>{i.name}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {detail.attachments.length > 0 && (
            <section class="item-detail-section">
              <h4>Adjuntos</h4>
              <ul class="item-attachments">
                {detail.attachments.map((a, n) => (
                  <li key={n}>
                    <a href={a.url} target="_blank" rel="noopener noreferrer">
                      {a.name || a.url}
                    </a>{' '}
                    <span class="dim small">
                      <When at={a.at} />
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section class="item-detail-section">
            <h4>
              Comentarios <span class="dim">{detail.comments.length}</span>
            </h4>
            {detail.comments.length ? (
              detail.comments.map((c, n) => (
                <article key={n} class="item-comment">
                  <header class="small">
                    <strong>{c.author}</strong> <span class="dim"><When at={c.at} /></span>
                  </header>
                  <Markdown text={c.body} imagesAsLinks />
                </article>
              ))
            ) : (
              <p class="dim">Sin comentarios.</p>
            )}
          </section>
        </>
      )}
    </Sheet>
  );
}
