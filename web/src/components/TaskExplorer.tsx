import { useEffect, useMemo, useState } from 'preact/hooks';
import { columnName, openTaskOf } from '../../../shared/board';
import type { GitHubInfo, GitHubIssueSummary, GitHubRepo, TaskOrigin, TrelloBoard, TrelloList } from '../../../shared/types';
import { api } from '../api';
import { prefs, setPref } from '../prefs';
import { tasks } from '../state';
import { ago } from '../time';
import { Sheet } from './Sheet';
import { TaskForm } from './TaskForm';
import { IconReload } from './icons';
import { loadTrelloInfo, trelloInfo } from './TrelloSettings';

// The explorer of the «Tareas» board: the Trello boards and GitHub repositories the panel's
// accounts reach, a board's cards or a repository's issues with their details, and the task
// form for the one chosen.

/** Lower case and without accents, to search. */
const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/** A board or a repository opened in the explorer. */
type Place = { kind: 'trello'; board: TrelloBoard } | { kind: 'github'; repo: GitHubRepo };

const placeKey = (p: Place) => (p.kind === 'trello' ? `trello:${p.board.id}` : `github:${p.repo.repo}`);

/** A card or an issue as the explorer lists it. */
interface Item {
  origin: TaskOrigin;
  number: number;
  labels: { name: string; color?: string | null }[];
  /** Its members (a card) or assignees (an issue). */
  people: string[];
  desc: string;
  updatedAt: string;
  /** Its list, when a search shows the whole board. */
  list?: string;
}

/** The explorer, as a sheet over the board: from the boards and repositories down to the form. */
export function TaskExplorer({ close }: { close: () => void }) {
  const [place, setPlace] = useState<Place | null>(null);
  const [picked, setPicked] = useState<Item | null>(null);
  // The last board or repository opens by itself once, when the explorer opens.
  const [auto, setAuto] = useState(prefs.value.taskOrigin);

  const open = (p: Place) => {
    setAuto('');
    setPref('taskOrigin', placeKey(p));
    setPlace(p);
  };

  if (picked) return <TaskForm origin={picked.origin} labels={picked.labels} back={() => setPicked(null)} close={close} />;
  if (place) {
    return (
      <PlaceItems
        place={place}
        pick={setPicked}
        back={() => {
          setPlace(null);
          setAuto('');
        }}
        close={close}
      />
    );
  }
  return <Places auto={auto} open={open} close={close} />;
}

/** The boards and the repositories, the latest updated first, each under its origin. */
function Places({ auto, open, close }: { auto: string; open: (p: Place) => void; close: () => void }) {
  const trello = trelloInfo.value;
  const [github, setGithub] = useState<GitHubInfo | null>(null);
  const [boards, setBoards] = useState<TrelloBoard[] | string | null>(null);
  const [repos, setRepos] = useState<GitHubRepo[] | string | null>(null);

  useEffect(() => {
    void loadTrelloInfo();
    api<GitHubInfo>('/api/github').then(setGithub, () => setGithub({ configured: false }));
  }, []);
  useEffect(() => {
    if (trello?.configured) api<TrelloBoard[]>('/api/trello/boards').then(setBoards, (err: Error) => setBoards(err.message));
  }, [trello?.configured]);
  useEffect(() => {
    if (github?.configured) api<GitHubRepo[]>('/api/github/repos').then(setRepos, (err: Error) => setRepos(err.message));
  }, [github?.configured]);

  useEffect(() => {
    if (!auto) return;
    const board = Array.isArray(boards) && boards.find((b) => `trello:${b.id}` === auto);
    if (board) return open({ kind: 'trello', board });
    const repo = Array.isArray(repos) && repos.find((r) => `github:${r.repo}` === auto);
    if (repo) open({ kind: 'github', repo });
  }, [auto, boards, repos]);

  return (
    <Sheet title="Añadir una tarea" subtitle="Elige un tablero o un repositorio" class="trello-sheet" onClose={close}>
      <h3 class="explorer-group">Trello</h3>
      {!trello ? (
        <p class="dim pad">Cargando…</p>
      ) : !trello.configured ? (
        <p class="settings-state small">El panel no tiene cuenta de Trello: añádela en Ajustes › Trello.</p>
      ) : typeof boards === 'string' ? (
        <p class="settings-state small">{boards}</p>
      ) : !boards ? (
        <p class="dim pad">Cargando tableros…</p>
      ) : (
        <ul class="menu">
          {boards.map((b) => (
            <li key={b.id}>
              <button class="menu-item" onClick={() => open({ kind: 'trello', board: b })}>
                <span class="project-text">
                  <span class="project-name">{b.name}</span>
                  {b.updatedAt && <span class="project-hint">Actualizado {ago(Date.parse(b.updatedAt))}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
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
      ) : (
        <ul class="menu">
          {repos.map((r) => (
            <li key={r.repo}>
              <button class="menu-item" onClick={() => open({ kind: 'github', repo: r })}>
                <span class="project-text">
                  <span class="project-name">{r.repo}</span>
                  <span class="project-hint">
                    {r.private ? 'Privado · ' : ''}Actualizado {ago(Date.parse(r.updatedAt))}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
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

/** The cards of a board (by list) or the issues of a repository, with a search over all of them. */
function PlaceItems({ place, pick, back, close }: { place: Place; pick: (i: Item) => void; back: () => void; close: () => void }) {
  const [lists, setLists] = useState<TrelloList[] | null>(null);
  const [issues, setIssues] = useState<GitHubIssueSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const load = () => {
    setError(null);
    if (place.kind === 'trello') {
      setLists(null);
      api<TrelloList[]>(`/api/trello/boards/${encodeURIComponent(place.board.id)}`).then(setLists, (err: Error) => setError(err.message));
    } else {
      setIssues(null);
      const [owner, name] = place.repo.repo.split('/');
      api<GitHubIssueSummary[]>(`/api/github/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/issues`).then(setIssues, (err: Error) => setError(err.message));
    }
  };
  useEffect(load, [placeKey(place)]);

  // Every card of the board, or every issue, as items.
  const all = useMemo<Item[] | null>(() => {
    if (place.kind === 'trello') {
      if (!lists) return null;
      const board = { id: place.board.id, name: place.board.name };
      return lists.flatMap((l) =>
        l.cards.map((c) => ({
          origin: { kind: 'trello', card: c.id, shortLink: c.url.replace(/\/+$/, '').split('/').pop() ?? '', idShort: c.idShort, board, title: c.name, url: c.url },
          number: c.idShort,
          labels: c.labels,
          people: c.members,
          desc: c.desc,
          updatedAt: c.updatedAt,
          list: l.name,
        })),
      );
    }
    if (!issues) return null;
    return issues.map((i) => ({
      origin: { kind: 'github', repo: i.repo, number: i.number, title: i.title, url: i.url },
      number: i.number,
      labels: i.labels,
      people: i.assignees,
      desc: i.body,
      updatedAt: i.updatedAt,
    }));
  }, [lists, issues]);

  // A search looks through every item: by number (#12, 12) or by title, accents aside.
  const q = fold(query.trim());
  const found = useMemo(() => {
    if (!q || !all) return null;
    const num = /^#?\d+$/.test(q) ? Number(q.replace('#', '')) : null;
    return all.filter((i) => (num !== null ? i.number === num : fold(i.origin.title).includes(q)));
  }, [q, all]);

  // A board shows one list at a time (remembered per board) unless searching.
  const boardId = place.kind === 'trello' ? place.board.id : '';
  const listId = (boardId && prefs.value.trelloLists[boardId]) || '';
  const list = lists?.find((l) => l.id === listId) ?? lists?.find((l) => l.cards.length) ?? lists?.[0] ?? null;
  const shown = found ?? (place.kind === 'trello' ? (all ?? []).filter((i) => i.list === list?.name) : (all ?? []));

  const title = place.kind === 'trello' ? place.board.name : place.repo.repo;
  return (
    <Sheet title={title} subtitle={place.kind === 'trello' ? 'Trello' : 'GitHub'} class="trello-sheet" back={{ label: 'Tableros y repositorios', onClick: back }} onClose={close}>
      <div class="trello-top">
        <input
          class="text-input"
          type="search"
          value={query}
          placeholder={place.kind === 'trello' ? 'Buscar una tarjeta (título o número)' : 'Buscar un issue (título o número)'}
          aria-label="Buscar"
          autocomplete="off"
          onInput={(e) => setQuery(e.currentTarget.value)}
        />
        <button class="icon-btn" aria-label="Volver a leer" title="Volver a leer" onClick={load}>
          <IconReload />
        </button>
      </div>
      {place.kind === 'trello' && lists && !found && (
        <div class="trello-lists" role="tablist" aria-label="Listas">
          {lists.map((l) => (
            <button
              key={l.id}
              role="tab"
              aria-selected={l.id === list?.id}
              class={`pchip ${l.id === list?.id ? 'on' : ''}`}
              onClick={() => setPref('trelloLists', { ...prefs.value.trelloLists, [boardId]: l.id })}
            >
              {l.name} <span class="dim">{l.cards.length}</span>
            </button>
          ))}
        </div>
      )}
      {error ? (
        <p class="settings-state">{error}</p>
      ) : !all ? (
        <p class="dim pad">{place.kind === 'trello' ? 'Cargando tarjetas…' : 'Cargando issues…'}</p>
      ) : !shown.length ? (
        <p class="dim pad">{found ? 'Nada coincide.' : place.kind === 'trello' ? 'Esta lista no tiene tarjetas.' : 'Este repositorio no tiene issues abiertos.'}</p>
      ) : (
        <ul class="menu trello-cards">
          {found && (
            <li class="dim small trello-found">
              {found.length} {place.kind === 'trello' ? `tarjeta${found.length === 1 ? '' : 's'} en todo el tablero` : `issue${found.length === 1 ? '' : 's'}`}
            </li>
          )}
          {shown.map((i) => (
            <ItemRow key={`${i.origin.kind}:${i.number}`} item={i} showList={!!found} pick={pick} />
          ))}
        </ul>
      )}
    </Sheet>
  );
}

/** A card or an issue: number, title, labels, people, the start of its description and its last update; one already on the board says where. */
function ItemRow({ item, showList, pick }: { item: Item; showList: boolean; pick: (i: Item) => void }) {
  const open = openTaskOf(tasks.value, item.origin);
  const desc = summary(item.desc);
  return (
    <li>
      <button class="menu-item explorer-item" disabled={!!open} onClick={() => pick(item)}>
        <span class="trello-num">#{item.number}</span>
        <span class="project-text">
          <span class="project-name">{item.origin.title}</span>
          {item.labels.length > 0 && (
            <span class="trello-labels">
              {item.labels.map((x, n) => (
                <span key={n} class={`trello-label tl-${x.color ?? 'none'}`}>
                  {x.name || ' '}
                </span>
              ))}
            </span>
          )}
          {desc && <span class="explorer-desc">{desc}</span>}
          <span class="project-hint">
            {[showList && item.list, item.people.length ? item.people.join(', ') : null, `Actualizado ${ago(Date.parse(item.updatedAt))}`].filter(Boolean).join(' · ')}
          </span>
          {open && <span class="explorer-on-board">Ya en {columnName(open.column)}</span>}
        </span>
      </button>
    </li>
  );
}
