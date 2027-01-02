import type { ComponentChildren } from 'preact';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { AGENTS, type AgentId } from '../../../shared/agents';
import { folderNameProblem, homePath, sameFolder } from '../../../shared/folders';
import { MASCOT_PALETTES, paletteName } from '../../../shared/mascot-palettes';
import { worktreeBaseKey } from '../../../shared/launch-choices';
import { enterTarget, folderGroups, openablePlaces, shownPlaces, type FolderItem, type FolderPlace } from '../../../shared/new-space';
import type { ActionOp, AddedFolderTarget, ExtLaunchResult, HostInfo, ProjectList, WindowWorktree, WorktreeList, WorktreeRemoval } from '../../../shared/types';
import { worktreeNameProblem } from '../../../shared/worktree';
import { blockedReason, worktreeRemoval, worktreeWarnings } from '../../../shared/worktree-removal';
import { agentProposal, choosesAgent, proposingMachine, rememberAction, rememberLaunch } from '../launchAgent';
import { newSession, newWindow, openNewWindow, openSessionWhenReady, openWindowWhenReady, startingHost } from '../menus';
import { panelLaunchSource } from '../panelLaunchSource';
import { isDesktop, prefs, setPref } from '../prefs';
import { accountsInfo, dialog, dialogStep, dismissToast, hosts, hubSettings, multiHost, openFolderSettings, spacePaletteOf, toast, toasts, type Dialog, wsStatus } from '../state';
import { AgentAskDialog } from './AgentAsks';
import { AgentPicker } from './AgentPicker';
import { MachineLoad } from './MachineLoad';
import { Mascot } from './Mascot';
import { BaseBranchSelect } from './BaseBranch';
import { GeminiLoginDialog } from './GeminiAccounts';
import { useHoverTip } from './HoverTip';
import { nameProblem, removeFolder, SubfoldersCheck } from './Folders';
import { Explorer, useExplorer } from './Explorer';
import { IconBranch, IconClose, IconGear, IconMore, IconTrash, IconWorktree } from './icons';
import { hub } from '../ws';
import { ScheduledDialog } from './Scheduled';
import { QuickNoteDialog } from './Scratchpads';
import { Sheet } from './Sheet';

/** What a launch in a space opens on a machine: an agent, or a terminal where its command starts none. */
const opened = (host: string) => (choosesAgent(host) ? 'agente' : 'terminal');

export function Dialogs() {
  const d = dialog.value;
  if (!d) return null;
  const close = () => (dialog.value = null);
  if (d.kind === 'menu') {
    return (
      <Sheet title={d.title} subtitle={d.subtitle} onClose={close}>
        {d.top}
        {d.items.length > 0 && (
          <ul class="menu">
            {d.items.map((it) => (
              <li key={it.label}>
                <button
                  class={`menu-item ${it.danger ? 'danger' : ''}`}
                  disabled={it.disabled}
                  onClick={() => {
                    close();
                    it.run();
                  }}
                >
                  <span class="menu-icon">{it.icon}</span>
                  {it.label}
                  {it.end}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Sheet>
    );
  }
  // Keyed by the window it closes: what was ticked for one never reaches another's dialog.
  if (d.kind === 'confirm') return <ConfirmDialog key={d.worktreesOf && `${d.worktreesOf.host} ${d.worktreesOf.window}`} d={d} close={close} />;
  if (d.kind === 'project') return <ProjectDialog d={d} close={close} />;
  if (d.kind === 'claudeLogin') return <ClaudeLoginDialog d={d} close={close} />;
  if (d.kind === 'geminiLogin') return <GeminiLoginDialog d={d} close={close} />;
  if (d.kind === 'quickNote') return <QuickNoteDialog close={close} />;
  if (d.kind === 'scheduled') return <ScheduledDialog d={d} close={close} />;
  if (d.kind === 'mascotPalette') return <MascotPaletteDialog d={d} close={close} />;
  if (d.kind === 'agentAsk') return <AgentAskDialog key={d.id} id={d.id} close={close} />;
  return <PromptDialog d={d} close={close} />;
}

/**
 * «Colores de las mascotas»: the 20 palettes of a space's mascots, each with its number, its name and every agent's
 * mascot standing in it (with «Mascotas de los agentes» off on this device, the number and the name alone). The
 * current one is pressed; a tap sends the choice to the hub, which keeps it under the space's name for every
 * machine and device, and closes the dialog. With several machines the subtitle says it changes them all.
 */
function MascotPaletteDialog({ d, close }: { d: Extract<Dialog, { kind: 'mascotPalette' }>; close: () => void }) {
  const current = spacePaletteOf(d.session);
  const choose = (palette: number) => {
    if (wsStatus.value !== 'open') return toast('Sin conexión con el servidor central: no se ha cambiado la paleta', 'error');
    hub.send({ t: 'spacePalette', session: d.session, palette });
    close();
  };
  return (
    <Sheet title="Colores de las mascotas" subtitle={multiHost.value ? `${d.session} · en todas las máquinas` : d.session} class="palette-sheet" onClose={close}>
      <div class="palette-grid" role="group" aria-label="Paletas">
        {MASCOT_PALETTES.map((_, i) => {
          const n = i + 1;
          return (
            <button key={n} type="button" class={`palette-opt ${n === current ? 'on' : ''}`} aria-pressed={n === current} aria-label={`Paleta ${n}: ${paletteName(n)}`} onClick={() => choose(n)}>
              {prefs.value.mascots && (
                <span class="palette-mascots" aria-hidden="true">
                  {AGENTS.map((a) => (
                    <Mascot key={a.id} agent={a.id} state="rest" palette={n} />
                  ))}
                </span>
              )}
              <span class="palette-label" aria-hidden="true">
                <span class="palette-num">{n}</span>
                <span class="palette-name">{paletteName(n)}</span>
              </span>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}

/**
 * A Claude login made from the panel, as `/login` does it without a browser on the
 * machine: Claude's page opens in another tab and shows a code to paste here. The hub
 * keeps the login; with a machine, it switches it to the account right after.
 */
function ClaudeLoginDialog({ d, close }: { d: Extract<Dialog, { kind: 'claudeLogin' }>; close: () => void }) {
  const [start, setStart] = useState<{ url: string; state: string } | null>(null);
  const [code, setCode] = useState('');
  const [alias, setAlias] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const meant = d.account ? accountsInfo.value?.list.find((a) => a.id === d.account) : undefined;
  const hostName = d.host ? (hosts.value.find((h) => h.id === d.host)?.name ?? d.host) : undefined;

  useEffect(() => {
    hub.account<{ url: string; state: string }>({ op: 'loginStart' }).then(setStart, (e: Error) => setError(e.message));
  }, []);

  const submit = async (e: Event) => {
    e.preventDefault();
    if (!start || !code.trim() || busy) return;
    setBusy(true);
    setError(null);
    // Read before the hub answers: its broadcast may list the new account by then.
    const known = new Set((accountsInfo.value?.list ?? []).map((a) => a.id));
    try {
      const r = await hub.account<{ account: string; alias: string; switched: boolean; other?: boolean }>({
        op: 'loginFinish',
        state: start.state,
        code: code.trim(),
        alias: alias.trim() || undefined,
        host: d.host,
        account: d.account,
      });
      close();
      if (r.other) toast(`Has iniciado sesión con ${r.alias}, no con ${meant?.alias ?? 'la cuenta que tocaba'}: se queda guardada, sin cambiar nada`, 'error');
      else if (r.switched) toast(`${hostName} usa ahora ${r.alias}`);
      else toast(known.has(r.account) ? `Sesión de ${r.alias} guardada` : `Cuenta ${r.alias} añadida`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  const title = meant ? `Iniciar sesión con ${meant.alias}` : 'Añadir una cuenta de Claude';
  return (
    <Sheet title={title} subtitle={meant ? meant.email : hostName ? `Para usarla en ${hostName}` : undefined} onClose={close}>
      <form class="claude-login" onSubmit={submit}>
        <ol class="claude-login-steps">
          <li>
            Abre la página de Claude e inicia sesión con {meant ? <b>{meant.email}</b> : 'la cuenta que quieras añadir'}. Si el navegador ya tiene abierta otra cuenta en
            claude.ai, cámbiala antes o usa una ventana privada.
            <div>
              <a class={`btn btn-primary ${start ? '' : 'disabled'}`} href={start?.url} target="_blank" rel="noopener noreferrer" aria-disabled={!start}>
                Abrir el login de Claude
              </a>
            </div>
          </li>
          <li>
            Pega aquí el código que te muestra al terminar:
            <input
              class="text-input"
              value={code}
              placeholder="Código"
              autocapitalize="off"
              autocomplete="off"
              spellcheck={false}
              onInput={(e) => setCode(e.currentTarget.value)}
            />
          </li>
          {!meant && (
            <li>
              Un nombre corto para la barra (opcional):
              <input class="text-input" value={alias} placeholder="max, team…" autocapitalize="off" autocomplete="off" spellcheck={false} onInput={(e) => setAlias(e.currentTarget.value)} />
            </li>
          )}
        </ol>
        {error && <p class="claude-login-error">{error}</p>}
        <div class="sheet-actions">
          <button type="button" class="btn" onClick={close}>
            Cancelar
          </button>
          <button type="submit" class="btn btn-primary" disabled={!start || !code.trim() || busy}>
            {busy ? 'Comprobando…' : hostName ? `Usar en ${hostName}` : 'Guardar'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

/** Copies the commands that resume the Claude about to close (the click is the gesture the clipboard needs). */
function copyResume(commands: string[], closing: boolean): void {
  const many = commands.length > 1;
  navigator.clipboard.writeText(commands.join('\n')).then(
    () => toast(closing ? (many ? 'Comandos para reanudar copiados' : 'Comando para reanudar copiado') : 'Copiado'),
    () => toast('El navegador no ha dejado copiar al portapapeles', 'error'),
  );
}

/** How the agent a dialog starts runs: auto mode, or skipping the permissions. Remembered. */
export function SkipPermissions() {
  return (
    <label class="kb-check skip-permissions" title="Sin marcar, el agente arranca en auto mode">
      <input type="checkbox" checked={prefs.value.skipPermissions} onChange={(e) => setPref('skipPermissions', e.currentTarget.checked)} />
      Saltarse los permisos
    </label>
  );
}

/**
 * The agent a dialog starts (`agent`, with `onAgent` to change it) and how it runs. Where a row launches with one
 * tap (the first screen of «Nuevo espacio» and the repo step) it goes first, under the title; where a button
 * launches, in the footer, before it.
 * `agent` is missing where the machine's command starts no agent and the dialog offers none.
 */
function LaunchChoices({ agent, onAgent }: { agent?: AgentId; onAgent: (a: AgentId) => void }) {
  return (
    <div class="launch-choices">
      {agent && <AgentPicker value={agent} onChange={onAgent} />}
      <SkipPermissions />
    </div>
  );
}

/**
 * The worktrees of a window about to close, each with a checkbox to delete it and what that would
 * lose, or why it cannot be. The box is in the dialog from the start, empty, so a screen reader
 * announces what arrives; a machine that cannot read them leaves it so, and the window closes as
 * any other.
 */
function ClosingWorktrees({ of, ticked, onTick }: { of: { host: string; window: string }; ticked: ReadonlyMap<string, WorktreeRemoval>; onTick: (w: WindowWorktree, on: boolean) => void }) {
  const [list, setList] = useState<WindowWorktree[]>([]);
  const id = useId();
  useEffect(() => {
    hub.action<WindowWorktree[]>(of.host, { op: 'windowWorktrees', window: of.window }, { quiet: true }).then(setList, () => {});
  }, []);
  return (
    <div class="wt-removals" aria-live="polite">
      {list.map((w, i) => {
        const branch = <span class="wt-branch">{w.branch ? `Rama ${w.branch}` : 'Sin rama'}</span>;
        if (w.blocked) {
          return (
            <div key={w.path} class="wt-removal wt-blocked">
              <span class="wt-text">
                <span>
                  Worktree <strong>{w.name}</strong>
                </span>
                {branch}
                <span>{blockedReason(w.blocked)}</span>
              </span>
            </div>
          );
        }
        const warnings = worktreeWarnings(w);
        return (
          <div key={w.path} class="wt-removal">
            <label class="kb-check wt-check">
              <input type="checkbox" checked={ticked.has(w.path)} aria-describedby={warnings.length ? `${id}-${i}` : undefined} onChange={(e) => onTick(w, e.currentTarget.checked)} />
              <span class="wt-text">
                <span>
                  Borrar también el worktree <strong>{w.name}</strong>
                </span>
                {branch}
              </span>
            </label>
            {warnings.length > 0 && (
              <ul class="wt-warnings" id={`${id}-${i}`}>
                {warnings.map((text) => (
                  <li key={text}>{text}</li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

function ConfirmDialog({ d, close }: { d: Extract<Dialog, { kind: 'confirm' }>; close: () => void }) {
  const [ticked, setTicked] = useState<ReadonlyMap<string, WorktreeRemoval>>(new Map());
  // What the hub may lose is fixed by what the dialog showed when the box was ticked.
  const tick = (w: WindowWorktree, on: boolean) => {
    const next = new Map(ticked);
    if (on) next.set(w.path, worktreeRemoval(w));
    else next.delete(w.path);
    setTicked(next);
  };
  return (
    <Sheet title={d.title} onClose={close}>
      <p class="sheet-text">{d.message}</p>
      {d.points && d.points.length > 0 && (
        <ul class="confirm-points">
          {d.points.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}
      {d.resume && d.resume.length > 0 && (
        <ul class="resume-list">
          {d.resume.map((r) => (
            <li key={r.command}>
              <div class="resume-label">{r.label}</div>
              <div class="resume-row">
                <code class="resume-cmd">{r.command}</code>
                <button class="btn resume-copy" aria-label="Copiar el comando" title="Copiar" onClick={() => copyResume([r.command], false)}>
                  Copiar
                </button>
              </div>
              {!r.session && <div class="dim small">Sin id de sesión guardado: se reanuda la última conversación de esa carpeta.</div>}
            </li>
          ))}
        </ul>
      )}
      {d.worktreesOf && <ClosingWorktrees of={d.worktreesOf} ticked={ticked} onTick={tick} />}
      <div class="sheet-actions">
        {d.permissions && <SkipPermissions />}
        <button class="btn" onClick={close}>
          {d.cancel ?? 'Cancelar'}
        </button>
        <button
          class={`btn ${d.danger ? 'btn-danger' : 'btn-primary'}`}
          onClick={() => {
            close();
            if (d.resume?.length) copyResume(d.resume.map((r) => r.command), true);
            d.onSubmit(ticked.size ? [...ticked.values()] : undefined);
          }}
        >
          {d.confirm}
        </button>
      </div>
    </Sheet>
  );
}

function PromptDialog({ d, close }: { d: Extract<Dialog, { kind: 'prompt' }>; close: () => void }) {
  const [value, setValue] = useState(d.value);
  const input = useRef<HTMLInputElement>(null);
  // A layout effect, here and in the other fields of a dialog: what is typed as it shows goes in it.
  useLayoutEffect(() => {
    if (d.noFocus) return;
    input.current?.focus();
    input.current?.select();
  }, []);
  return (
    <Sheet title={d.title} subtitle={d.label} onClose={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          close();
          d.onSubmit(value.trim());
        }}
      >
        <input
          ref={input}
          class="text-input"
          value={value}
          placeholder={d.placeholder}
          autocapitalize="off"
          autocomplete="off"
          spellcheck={false}
          onInput={(e) => setValue(e.currentTarget.value)}
        />
        <div class="sheet-actions">
          {d.extra && (
            <button
              type="button"
              class="btn"
              title={d.extra.title}
              onClick={() => {
                close();
                d.extra!.run();
              }}
            >
              {d.extra.label}
            </button>
          )}
          <button type="button" class="btn" onClick={close}>
            Cancelar
          </button>
          <button type="submit" class="btn btn-primary">
            {d.confirm}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

/** A folder's repo, with its worktrees. */
type Repo = Extract<WorktreeList, { repo: true }>;

/** An added folder of the machine's list, as the hub keeps it apart from the others. */
interface AddedFolder {
  name: string;
  path: string;
  subfolders: boolean;
}

/** The ways to open that take no folder of the list: «Otra carpeta», «Temporal» and «Vacío». */
type Way = 'where' | 'temp' | 'empty';
const WAY_NAMES: Record<Way, string> = { where: 'Otra carpeta', temp: 'Carpeta temporal', empty: 'Espacio vacío' };

/**
 * What a row, a «＋» or a «⋯» does with the folder of one of its machines: open it, make a folder
 * inside it, or show what to do with it. `places` are the machines it can be asked of.
 */
type Deed =
  | { for: 'open' | 'new'; name: string; places: FolderPlace[] }
  | { for: 'more'; name: string; places: FolderPlace[]; subfolders: boolean };

/** What «¿En qué máquina?» is asked for: one of the ways without a folder, or a folder that several have. */
type Ask = { for: 'way'; way: Way } | Deed;

/**
 * What «Nuevo espacio» shows: the folders, «Otra carpeta» (browsing from `at`), the name of
 * a new folder (asked from the list or from «Otra carpeta»), where claude starts in a repo,
 * what to do with an added folder, or which machine a way or a folder is for. A step that goes
 * back to where the owner came from keeps it in `from`.
 */
type ProjectStep =
  | { kind: 'list' }
  | { kind: 'machine'; ask: Ask }
  | { kind: 'folder'; host: HostInfo; folder: AddedFolder; from: ProjectStep }
  | { kind: 'where'; host: HostInfo; at?: string }
  | { kind: 'name'; host: HostInfo; parent: string; from: ProjectStep }
  | { kind: 'repo'; item: FolderPlace; repo: Repo; from: ProjectStep }
  | { kind: 'worktree'; item: FolderPlace; repo: Repo; from: ProjectStep };

const LIST: ProjectStep = { kind: 'list' };

/**
 * "Nuevo espacio" on machines with folders, like the `c` shell function: pick a folder and the
 * space opens there, on the folder's machine, with that machine's command (claude) running; an
 * open space of that name is reused. «Otra carpeta» browses a machine: the folder shown is added
 * to its folders and opened as one of the list, or a new folder is made inside it, as inside a
 * folder with subfolders (its ＋). An added folder can be taken out of the list (its ⋯), the disk
 * untouched. With several machines in `d.hosts`, their folders make one list, each folder once
 * whatever the machines that have it, and what does not give one machine asks which. From «Nuevo agente» (with `d.session`), the same on its
 * machine, but in a new window of that space.
 */
function ProjectDialog({ d, close: closeDialog }: { d: Extract<Dialog, { kind: 'project' }>; close: () => void }) {
  /** Each machine's answer: missing while it has not come, null when its folders cannot be read. */
  const [lists, setLists] = useState<Record<string, ProjectList | null>>({});
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<ProjectStep>(LIST);
  /** The folder whose repo is being asked for, until it answers or the step that asked is left. */
  const asking = useRef<object | null>(null);
  const several = d.hosts.length > 1;
  // Once this dialog is closed, what a machine answers late opens nothing and closes nothing else.
  const shown = () => dialog.value === d;
  const close = () => {
    if (shown()) closeDialog();
  };
  const load = (host: HostInfo) =>
    hub.action<ProjectList>(host.id, { op: 'listProjects' }, { quiet: true }).then(
      (list) => {
        if (shown()) setLists((all) => ({ ...all, [host.id]: list }));
      },
      (err: Error) => {
        if (!shown()) return;
        toast(err.message, 'error');
        // Alone, there is nothing to show; with others, the dialog says whose folders are missing.
        if (several) setLists((all) => ({ ...all, [host.id]: null }));
        else close();
      },
    );
  // No focus on the search: on a phone the keyboard would cover the list, which is what
  // you pick from most of the time.
  useEffect(() => void d.hosts.forEach(load), []);

  const q = query.trim();
  const waiting = d.hosts.some((h) => lists[h.id] === undefined);
  const failed = d.hosts.filter((h) => lists[h.id] === null);
  const answered = d.hosts.flatMap((h) => {
    const list = lists[h.id];
    return list ? [{ host: h.id, list }] : [];
  });
  const rows = useMemo(() => folderGroups(answered, q), [lists, q]);
  const hostOf = (id: string) => d.hosts.find((h) => h.id === id)!;
  const names = (places: FolderPlace[]) => places.map((p) => hostOf(p.host).name);
  const abs = (host: HostInfo, path: string) => homePath(path, lists[host.id]?.home ?? '');

  const win = d.session;
  const [picked, setPicked] = useState<AgentId | null>(null);
  const reference = proposingMachine(d.hosts.map((h) => h.id));
  /** The agent the selector shows: the one picked by hand, else the reference machine's proposal; none where no command starts one. */
  const offered = reference === undefined ? undefined : (picked ?? agentProposal(reference));
  /** What a launch on a machine sends: the agent shown; none where its command starts none, and the hub types that command as it is. */
  const sent = (host: HostInfo) => (choosesAgent(host.id) ? offered : undefined);
  /** A repo's steps know the folder: there the proposal is the folder's own. */
  const agentFor = (i: FolderPlace): AgentId => picked ?? agentProposal(i.host, i);
  const repoAgent = (i: FolderPlace) => (choosesAgent(i.host) ? agentFor(i) : undefined);
  const run = async (host: HostInfo, op: ActionOp) => {
    setBusy(true);
    try {
      const res = await hub.action<{ session: string } | { window: string; pane: string }>(host.id, op);
      rememberAction(host.id, op);
      close();
      if ('window' in res) openNewWindow(host.id, res);
      else openSessionWhenReady(host.id, res.session);
    } catch {
      setBusy(false); // the error is already a toast
    }
  };
  /** In the folder itself. */
  const openHere = (i: FolderPlace, agent: AgentId | undefined) =>
    run(
      hostOf(i.host),
      win
        ? { op: 'newWindow', session: win.id, folder: i.folder, sub: i.sub, skipPermissions: prefs.value.skipPermissions, agent }
        : { op: 'openProject', folder: i.folder, sub: i.sub, skipPermissions: prefs.value.skipPermissions, agent },
    );
  /** A repo asks first where the agent starts: in it, in one of its worktrees or in a new one. */
  const open = async (i: FolderPlace, from: ProjectStep) => {
    const mine = (asking.current = {});
    setBusy(true);
    let repo: WorktreeList;
    try {
      repo = await hub.action<WorktreeList>(i.host, { op: 'listWorktrees', folder: i.folder, sub: i.sub });
    } catch {
      if (asking.current === mine) setBusy(false); // the error is already a toast
      return;
    }
    if (!shown() || asking.current !== mine) return;
    asking.current = null;
    if (!repo.repo) return openHere(i, sent(hostOf(i.host)));
    setBusy(false);
    setStep({ kind: 'repo', item: i, repo, from });
  };
  /** A new folder with subfolders opens no space: back to the list, where it is a group now, empty. */
  const addGroup = async (host: HostInfo, parent: string, name: string) => {
    setBusy(true);
    try {
      await hub.action(host.id, { op: 'createFolder', parent, name, subfolders: true });
      setQuery('');
      await load(host);
      setStep(LIST);
    } catch {
      // the error is already a toast
    } finally {
      setBusy(false);
    }
  };

  /**
   * «Abrir esta»: the folder goes into the machine's folders (unless it is one, or inside one with
   * subfolders) and opens as if picked from the list; a folder with subfolders, the list shows it.
   */
  const addExisting = async (host: HostInfo, path: string, subfolders: boolean) => {
    // The path typed is opened first, and the dialog may be closed by then.
    if (!shown()) return;
    setBusy(true);
    let target: AddedFolderTarget;
    try {
      target = await hub.action<AddedFolderTarget>(host.id, { op: 'addFolder', path, subfolders });
    } catch {
      setBusy(false); // the error is already a toast
      return;
    }
    await load(host);
    if (!shown()) return;
    // A folder with subfolders, added now or there already, opens nothing: the list shows it.
    if (target.group) {
      setQuery('');
      setStep(LIST);
      setBusy(false);
      return;
    }
    const at = homePath(target.sub === undefined ? target.folder : `${target.folder}/${target.sub}`, lists[host.id]?.home ?? '');
    void open({ host: host.id, name: target.name, folder: target.folder, sub: target.sub, path: at, missing: false }, LIST);
  };

  const make = (host: HostInfo, parent: string, name: string, subfolders: boolean) =>
    subfolders
      ? addGroup(host, parent, name)
      : run(host, { op: 'createFolder', parent, name, skipPermissions: prefs.value.skipPermissions, session: win?.id, agent: sent(host) });
  const back = () => setStep(LIST);
  /** Out of the machine's list for every device; here at once, since the hub sends no reply to wait for. */
  const remove = (host: HostInfo, f: AddedFolder) => {
    if (!removeFolder(host.id, f.path, f.subfolders)) return;
    setLists((all) => {
      const list = all[host.id];
      return list ? { ...all, [host.id]: { ...list, folders: list.folders.filter((o) => !sameFolder(o, f.path, f.subfolders)) } } : all;
    });
    back();
  };
  const openWorktree = async (i: FolderPlace, path: string) => {
    const agent = repoAgent(i);
    setBusy(true);
    try {
      const res = await hub.action<{ session: string; window: string }>(i.host, {
        op: 'openWorktree',
        folder: i.folder,
        sub: i.sub,
        path,
        session: win?.id,
        skipPermissions: prefs.value.skipPermissions,
        agent,
      });
      if (agent) rememberLaunch(i.host, { folder: i.folder, sub: i.sub }, agent);
      close();
      openWindowWhenReady(i.host, res.session, res.window);
    } catch {
      setBusy(false); // the error is already a toast
    }
  };
  /** «Otra carpeta», «Temporal» and «Vacío» on a machine. */
  const go = (way: Way, host: HostInfo) => {
    if (way === 'where') setStep({ kind: 'where', host });
    else if (way === 'temp') void run(host, { op: 'tempSpace', session: win?.id, skipPermissions: prefs.value.skipPermissions, agent: sent(host) });
    else {
      close();
      if (win) newWindow(host, win, true, true);
      else newSession(host, true);
    }
  };
  /** None of them says which machine: with several, it is asked first. */
  const choose = (way: Way) => (several ? setStep({ kind: 'machine', ask: { for: 'way', way } }) : go(way, d.hosts[0]));
  const act = (deed: Deed, place: FolderPlace, from: ProjectStep) => {
    const host = hostOf(place.host);
    if (deed.for === 'more') setStep({ kind: 'folder', host, folder: { name: place.name, path: place.folder, subfolders: deed.subfolders }, from });
    else if (deed.for === 'new') setStep({ kind: 'name', host, parent: place.folder, from });
    else void open(place, from);
  };
  /** A folder that one machine has is acted on at once; one that several have asks which first. */
  const ask = (deed: Deed) => (deed.places.length === 1 ? act(deed, deed.places[0], LIST) : setStep({ kind: 'machine', ask: deed }));
  const pick = (row: FolderItem) => ask({ for: 'open', name: row.name, places: openablePlaces(row) });

  if (step.kind === 'repo') {
    const { item, repo, from } = step;
    return (
      <RepoStep
        d={d}
        host={hostOf(item.host)}
        item={item}
        repo={repo}
        home={lists[item.host]?.home ?? ''}
        busy={busy}
        close={close}
        back={() => setStep(from)}
        agent={repoAgent(item)}
        onAgent={setPicked}
        here={() => void openHere(item, repoAgent(item))}
        worktree={(path) => void openWorktree(item, path)}
        fresh={() => setStep({ kind: 'worktree', item, repo, from })}
      />
    );
  }
  if (step.kind === 'worktree') {
    const { item, repo, from } = step;
    return <WorktreeStep d={d} host={hostOf(item.host)} item={item} agent={agentFor(item)} onAgent={setPicked} close={close} back={() => setStep({ kind: 'repo', item, repo, from })} />;
  }
  if (step.kind === 'machine') {
    const asked = step.ask;
    const leave = () => {
      // A repo still being asked for would otherwise show over the list just gone back to.
      if (asking.current) {
        asking.current = null;
        setBusy(false);
      }
      back();
    };
    if (asked.for === 'way') {
      // «Temporal» launches with the tap on a machine.
      const launch = asked.way === 'temp' ? { agent: offered, onAgent: setPicked } : undefined;
      return <MachineStep subtitle={WAY_NAMES[asked.way]} machines={d.hosts.map((host) => ({ host }))} busy={busy} launch={launch} pick={(host) => go(asked.way, host)} back={leave} />;
    }
    const machines = asked.places.map((p) => ({ host: hostOf(p.host), hint: `${p.path}${p.missing ? ' · no está' : ''}` }));
    const launch = asked.for === 'open' ? { agent: asked.places.some((p) => choosesAgent(p.host)) ? offered : undefined, onAgent: setPicked } : undefined;
    const subtitle = asked.for === 'open' ? asked.name : asked.for === 'new' ? `Nueva carpeta en ${asked.name}` : `Opciones de ${asked.name}`;
    return <MachineStep subtitle={subtitle} machines={machines} busy={busy} launch={launch} pick={(host) => act(asked, asked.places.find((p) => p.host === host.id)!, step)} back={leave} />;
  }
  if (step.kind === 'folder') {
    const { host, folder, from } = step;
    return <FolderStep host={host} folder={folder} path={abs(host, folder.path)} back={() => setStep(from)} depth={from.kind === 'machine' ? 2 : 1} remove={(f) => remove(host, f)} />;
  }
  if (step.kind === 'where') {
    const { host } = step;
    return (
      <OtherFolderStep
        d={d}
        host={host}
        at={step.at}
        busy={busy}
        close={close}
        back={back}
        agent={sent(host)}
        onAgent={setPicked}
        open={(path, subfolders) => void addExisting(host, path, subfolders)}
        create={(parent) => setStep({ kind: 'name', host, parent, from: { kind: 'where', host, at: parent } })}
      />
    );
  }
  if (step.kind === 'name') {
    const { host, parent, from } = step;
    return (
      <Sheet title="Nueva carpeta" subtitle={`en ${abs(host, parent)} · ${host.name}`} onClose={close}>
        <NewFolderForm hostId={host.id} space={win?.name} parent={parent} value={q} busy={busy} focus agent={sent(host)} onAgent={setPicked} back={() => setStep(from)} create={(name, sub) => make(host, parent, name, sub)} />
      </Sheet>
    );
  }

  /** The ⋯ of an added folder: what to do with it (take it out of the list), on the machines that have it, gone from their disk or not. */
  const more = (name: string, places: FolderPlace[], subfolders: boolean) => (
    <button
      class="icon-btn small-btn"
      disabled={busy}
      aria-label={`Opciones de ${name}${several ? ` en ${names(places).join(', ')}` : ''}`}
      title="Opciones"
      onClick={() => ask({ for: 'more', name, places, subfolders })}
    >
      <IconMore />
    </button>
  );
  const item = (i: FolderItem) => {
    // A place with no `sub` is an added folder, with its ⋯; one inside a folder with subfolders is not.
    const added = i.places.filter((p) => p.sub === undefined);
    const gone = !openablePlaces(i).length;
    return (
      <li key={i.key} class={added.length ? 'project-row' : undefined}>
        <button class={`menu-item ${gone ? 'missing' : ''}`} disabled={busy || gone} onClick={() => pick(i)}>
          <span class="menu-icon">▸</span>
          <span class="project-text">
            <span class="project-name">{i.name}</span>
            {i.hint && <span class="project-hint">{i.hint}</span>}
          </span>
          {several && <FolderBadge row={i.key} names={names(shownPlaces(i))} />}
        </button>
        {added.length > 0 && more(i.name, added, false)}
      </li>
    );
  };
  const folders = (
    <ul class="menu project-list">
      {waiting && !answered.length && <li class="dim pad">Cargando…</li>}
      {rows.map((r) => {
        const there = openablePlaces(r);
        // «Sueltas» is no folder: it has no place.
        const added = r.places.length > 0;
        const gone = added && !there.length;
        const named = shownPlaces(r);
        // One path for the heading only when every machine it names keeps it there; the step says each one.
        const path = added && named.every((p) => p.path === named[0].path) ? named[0].path : undefined;
        return (
          <li key={r.key} class="project-group">
            <div class={`project-parent ${gone ? 'missing' : ''}`}>
              <span class="project-parent-text">
                <span class="project-parent-name">{r.name}</span>
                {path && <span class="project-parent-path"> {path}</span>}
                {gone && ' · no está'}
              </span>
              {several && added && <FolderBadge row={r.key} names={names(named)} />}
              {there.length > 0 && (
                <button
                  class="icon-btn small-btn"
                  disabled={busy}
                  aria-label={`Nueva carpeta en ${r.name}${several ? ` en ${names(there).join(', ')}` : ''}`}
                  title={`Nueva carpeta en ${there.length === 1 ? there[0].path : r.name}`}
                  onClick={() => ask({ for: 'new', name: r.name, places: there })}
                >
                  ＋
                </button>
              )}
              {added && more(r.name, r.places, true)}
            </div>
            {r.children.length ? (
              <ul class="menu">{r.children.map(item)}</ul>
            ) : (
              added && !gone && <div class="project-empty dim small">Vacía</div>
            )}
          </li>
        );
      })}
      {!waiting && q && answered.length > 0 && !rows.length && <li class="dim pad">Ninguna carpeta con ese nombre.</li>}
      {!waiting && !q && !failed.length && !rows.length && <li class="dim pad">{several ? 'Ninguna máquina conectada tiene carpetas.' : 'Esta máquina no tiene carpetas.'}</li>}
    </ul>
  );

  return (
    <Sheet
      title={win ? 'Nuevo agente' : 'Nuevo espacio'}
      subtitle={win ? `En ${win.name} · ${d.hosts[0].name}` : several ? undefined : d.hosts[0].name}
      action={{
        label: 'Gestionar carpetas',
        icon: <IconGear />,
        onClick: () => {
          const host = (several && startingHost()) || d.hosts[0];
          close();
          openFolderSettings(host.id);
        },
      }}
      onClose={close}
    >
      <LaunchChoices agent={offered} onAgent={setPicked} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const found = busy ? undefined : enterTarget(rows, q, waiting);
          if (found === 'waiting') toast('Faltan carpetas por cargar: elige una de la lista o espera');
          else if (found) pick(found);
        }}
      >
        <input
          class="text-input"
          value={query}
          placeholder="Buscar una carpeta"
          autocapitalize="off"
          autocomplete="off"
          spellcheck={false}
          onInput={(e) => setQuery(e.currentTarget.value)}
        />
      </form>
      <div class="project-ways">
        <button
          class="btn"
          disabled={busy}
          title={several ? 'Una carpeta que no está en la lista, o una nueva' : `Una carpeta de ${d.hosts[0].name} que no está en la lista, o una nueva`}
          onClick={() => choose('where')}
        >
          <span aria-hidden="true">＋</span> Otra carpeta
        </button>
        <button class="btn" disabled={busy} aria-label="Carpeta temporal" title={`Para usar y tirar: se borra al cerrar ${win ? `el ${opened(d.hosts[0].id)}` : 'el espacio'}`} onClick={() => choose('temp')}>
          <span aria-hidden="true">⌛</span> Temporal
        </button>
        <button
          class="btn"
          disabled={busy}
          aria-label={win ? 'Terminal' : 'Espacio vacío'}
          title={win ? 'Un terminal sin carpeta ni agente' : 'Un espacio sin carpeta ni agente'}
          onClick={() => choose('empty')}
        >
          {win ? 'Terminal' : 'Vacío'}
        </button>
      </div>
      {several ? (
        // One height however many have answered, so a late answer does not resize the dialog under
        // the finger; what is missing or still coming goes under the list, and moves no row.
        <div class="project-several">
          {folders}
          <div aria-live="polite">
            {failed.map((h) => (
              <p key={h.id} class="project-unread small">
                No se han podido leer las carpetas de {h.name}.
              </p>
            ))}
            {waiting && answered.length > 0 && <p class="dim small">Cargando más carpetas…</p>}
          </div>
        </div>
      ) : (
        folders
      )}
    </Sheet>
  );
}

/**
 * The machine of a row or a heading, or how many have it, in a dialog of several. Hovering shows
 * them all, a name cut there included; a screen reader reads them too.
 */
function FolderBadge({ row, names }: { row: string; names: string[] }) {
  const all = names.join(', ');
  const tip = useHoverTip(`folder:${row}`, () => <div class="tip-name">{all}</div>);
  const count = `${names.length} máquinas`;
  return (
    <span class="machine-badge" {...tip}>
      {names.length === 1 ? (
        all
      ) : (
        <>
          <span aria-hidden="true">{count}</span>
          <span class="visually-hidden">
            {count}: {all}
          </span>
        </>
      )}
    </span>
  );
}

/**
 * While a step shows, the phone's back button leaves it as its «Atrás» does, not the dialog.
 * `depth` as in `dialogStep`: a step reached through another keeps that one's history entry, so
 * going back to it needs no entry put back without a tap (see backButton.ts).
 */
function useDialogStep(back: () => void, depth = 1): void {
  useEffect(() => {
    const step = { back, depth };
    dialogStep.value = step;
    // Going from one such step to another with the back button, the new one may set its own before this one is gone.
    return () => {
      if (dialogStep.peek() === step) dialogStep.value = null;
    };
  }, []);
}

/**
 * «¿En qué máquina?», which a dialog of several asks for «Otra carpeta», «Temporal» and «Vacío»,
 * and for a row, a «＋» or a «⋯» that several machines share, with each one's path and its tasks
 * in course. Escape, a tap outside, dragging it down or the phone's back button go back to the
 * list, as «Atrás» does, keeping the search.
 */
function MachineStep(props: {
  subtitle: string;
  machines: { host: HostInfo; hint?: string }[];
  busy: boolean;
  /** The launch choices, where the tap on a machine may launch; no `agent` where no command there starts one. */
  launch?: { agent?: AgentId; onAgent: (a: AgentId) => void };
  pick: (host: HostInfo) => void;
  back: () => void;
}) {
  useDialogStep(props.back);
  return (
    <Sheet title="¿En qué máquina?" subtitle={props.subtitle} onClose={props.back}>
      <ul class="menu project-list">
        {props.machines.map(({ host, hint }) => (
          <li key={host.id}>
            <button class="menu-item" disabled={props.busy} onClick={() => props.pick(host)}>
              <span class="menu-icon">▸</span>
              <span class="project-text">
                <span class="project-name">{host.name}</span>
                {hint && <span class="project-hint">{hint}</span>}
                <span class="project-hint">
                  <MachineLoad source={panelLaunchSource} host={host.id} />
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div class="sheet-actions">
        {props.launch && <LaunchChoices {...props.launch} />}
        <button class="btn" onClick={props.back}>
          Atrás
        </button>
      </div>
    </Sheet>
  );
}

/**
 * The ⋯ of an added folder in «Nuevo espacio» or «Nuevo agente»: take it out of the
 * machine's list, as Ajustes › Carpetas does, without touching the disk. Escape, a tap
 * outside, dragging it down or the phone's back button go back to the list, as «Atrás»
 * does, keeping the search.
 */
function FolderStep(props: {
  host: HostInfo;
  folder: AddedFolder;
  /** Its path, under ~ when it is in the home folder. */
  path: string;
  back: () => void;
  /** 2 when «¿En qué máquina?» led here (see useDialogStep). */
  depth: number;
  remove: (f: AddedFolder) => void;
}) {
  const { host, folder } = props;
  useDialogStep(props.back, props.depth);
  return (
    <Sheet title={folder.name} subtitle={`${props.path} · ${host.name}`} onClose={props.back}>
      <ul class="menu project-list">
        <li>
          <button class="menu-item danger" onClick={() => props.remove(folder)}>
            <span class="menu-icon">
              <IconTrash />
            </span>
            <span class="project-text">
              <span class="project-name">Quitar de la lista</span>
              <span class="project-hint">
                {folder.subfolders
                  ? 'No sale más aquí ni en Ajustes › Carpetas, y sus subcarpetas tampoco salen aquí. Todas siguen en el disco.'
                  : 'No sale más aquí ni en Ajustes › Carpetas. Sigue en el disco.'}
              </span>
            </span>
          </button>
        </li>
      </ul>
      <div class="sheet-actions">
        <button class="btn" onClick={props.back}>
          Atrás
        </button>
      </div>
    </Sheet>
  );
}

/**
 * A folder that is a git repo, picked in «Nuevo espacio» or «Nuevo agente»: the agent starts
 * in the folder, in a new worktree, or in one of the repo's worktrees (in its folder, in a
 * window named after it).
 */
function RepoStep(props: {
  d: Extract<Dialog, { kind: 'project' }>;
  host: HostInfo;
  item: FolderPlace;
  repo: Repo;
  home: string;
  busy: boolean;
  /** The agent the selector shows; missing where the machine's command starts none. */
  agent?: AgentId;
  onAgent: (a: AgentId) => void;
  close: () => void;
  back: () => void;
  here: () => void;
  worktree: (path: string) => void;
  fresh: () => void;
}) {
  const { d, host, item, repo, busy } = props;
  const row = (key: string, icon: ComponentChildren, name: string, hint: string, onClick: () => void) => (
    <li key={key}>
      <button class="menu-item" disabled={busy} onClick={onClick}>
        <span class="menu-icon">{icon}</span>
        <span class="project-text">
          <span class="project-name">{name}</span>
          <span class="project-hint">{hint}</span>
        </span>
      </button>
    </li>
  );
  return (
    <Sheet title="¿Dónde arranca el agente?" subtitle={`${item.name}${d.session ? ` · en ${d.session.name}` : ''} · ${host.name}`} onClose={props.close}>
      <LaunchChoices agent={props.agent} onAgent={props.onAgent} />
      <ul class="menu project-list">
        {row('\there', <IconBranch />, 'Sin worktree', `En la carpeta del proyecto${repo.branch ? ` · ${repo.branch}` : ''}`, props.here)}
        {row('\tnew', '＋', 'Nuevo worktree…', 'Con una rama nueva, desde la de origin que elijas', props.fresh)}
        {repo.worktrees.map((w) =>
          row(w.path, <IconWorktree />, w.name, `${w.branch ?? 'HEAD separado'} · ${homePath(w.path, props.home)}`, () => props.worktree(w.path)),
        )}
      </ul>
      <div class="sheet-actions">
        <button class="btn" disabled={busy} onClick={props.back}>
          Atrás
        </button>
      </div>
    </Sheet>
  );
}

/**
 * «Nuevo worktree» of a repo picked in «Nuevo espacio»: the worktree's name, the branch of
 * origin it starts from (the last one used for the folder on this device, else the project's
 * base) and, if wanted, a prompt. The agent starts there in a new window named after it, in the
 * folder's space (opened first if it is not), or, from «Nuevo agente», in that space. It always
 * offers the agent: it launches with a prompt, which a machine's own command never takes.
 */
function WorktreeStep(props: { d: Extract<Dialog, { kind: 'project' }>; host: HostInfo; item: FolderPlace; agent: AgentId; onAgent: (a: AgentId) => void; close: () => void; back: () => void }) {
  const { d, host, item, agent, close, back } = props;
  const [name, setName] = useState('');
  const [prompt, setPrompt] = useState('');
  const [base, setBase] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => input.current?.focus(), []);
  const target = useMemo(() => ({ folder: item.folder, sub: item.sub }), [item.folder, item.sub]);
  const baseKey = worktreeBaseKey(host.id, item);
  const problem = name.trim() ? worktreeNameProblem(name.trim()) : null;
  const launch = async () => {
    if (busy || !name.trim() || problem || base === undefined) return;
    setBusy(true);
    try {
      const res = await hub.action<ExtLaunchResult>(host.id, {
        op: 'launchTask',
        target: d.session ? { session: d.session.id, ...target } : target,
        worktree: name.trim(),
        base: base || undefined,
        prompt: prompt.trim(),
        skipPermissions: prefs.value.skipPermissions,
        agent,
      });
      rememberLaunch(host.id, target, agent);
      if (base) setPref('worktreeBases', { ...prefs.value.worktreeBases, [baseKey]: base });
      close();
      if (res.notice) toast(res.notice);
      openWindowWhenReady(host.id, res.session, res.window);
    } catch {
      setBusy(false); // the error is already a toast
    }
  };
  return (
    <Sheet title="Nuevo worktree" subtitle={`${item.name}${d.session ? ` · en ${d.session.name}` : ''} · ${host.name}`} onClose={close}>
      <form
        class="folder-picker"
        onSubmit={(e) => {
          e.preventDefault();
          void launch();
        }}
      >
        <label class="folder-name">
          <span class="dim small">Nombre (también el de la rama)</span>
          <input
            class="text-input"
            value={name}
            placeholder="p. ej. 142-arreglar-login"
            autocapitalize="off"
            autocomplete="off"
            spellcheck={false}
            ref={input}
            onInput={(e) => setName(e.currentTarget.value)}
          />
        </label>
        {problem && <p class="settings-state small">{problem}</p>}
        <BaseBranchSelect source={panelLaunchSource} hostId={host.id} target={target} remembered={prefs.value.worktreeBases[baseKey]} value={base} onChange={setBase} />
        <label class="folder-name">
          <span class="dim small">Prompt (opcional)</span>
          <textarea class="text-input" rows={3} value={prompt} onInput={(e) => setPrompt(e.currentTarget.value)} />
        </label>
        <div class="sheet-actions">
          <LaunchChoices agent={agent} onAgent={props.onAgent} />
          <button type="button" class="btn" onClick={back}>
            Atrás
          </button>
          <button type="submit" class="btn btn-primary" disabled={busy || !name.trim() || !!problem || base === undefined}>
            {busy ? 'Lanzando…' : 'Lanzar'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

/**
 * «Otra carpeta» of «Nuevo espacio» or «Nuevo agente»: browsing the machine from `at`, the
 * folder shown is opened as it is («Abrir esta»: `open`, with whether it goes in with its
 * subfolders) or gets a new folder inside («Nueva aquí…»: `create`). A path typed and not
 * opened yet is opened first, so both use the folder it names.
 */
function OtherFolderStep(props: {
  d: Extract<Dialog, { kind: 'project' }>;
  host: HostInfo;
  at?: string;
  busy: boolean;
  /** The agent the selector shows; missing where the machine's command starts none. */
  agent?: AgentId;
  onAgent: (a: AgentId) => void;
  close: () => void;
  back: () => void;
  open: (path: string, subfolders: boolean) => void;
  create: (parent: string) => void;
}) {
  const { d, host } = props;
  const b = useExplorer({ host: host.id }, d, props.at);
  const [subfolders, setSubfolders] = useState(false);
  const saved = hubSettings.value?.folders[host.id] ?? [];
  /** Inside a folder with subfolders: it is one of them already, and opens as one. */
  const inGroup = (path: string) => saved.some((f) => f.subfolders && f.path === path.slice(0, path.lastIndexOf('/')));
  const shown = b.at?.path;
  const group = subfolders && !(shown && inGroup(shown));
  const busy = props.busy || b.busy;
  const here = async (then: (path: string) => void) => {
    const l = await b.here();
    if (l) then(l.path);
  };
  const made = d.session ? `un ${opened(host.id)}` : 'un espacio';
  return (
    <Sheet title="Otra carpeta" subtitle={`${d.session ? `En ${d.session.name} · ` : ''}${host.name}`} onClose={props.close}>
      <div class="folder-picker">
        <Explorer x={b} />
        {!(shown && inGroup(shown)) && <SubfoldersCheck checked={subfolders} onChange={setSubfolders} />}
        <p class="dim small">
          {group
            ? `«Abrir esta» la deja entre las carpetas de esta máquina, con sus subcarpetas, sin abrir ningún ${d.session ? opened(host.id) : 'espacio'}.`
            : `«Abrir esta» abre ${made} en la carpeta que ves y, si no está ya, la añade a las carpetas de esta máquina. «Nueva aquí…» crea una dentro.`}
        </p>
        <div class="sheet-actions">
          {!group && <LaunchChoices agent={props.agent} onAgent={props.onAgent} />}
          <button type="button" class="btn" onClick={props.back}>
            Atrás
          </button>
          <button type="button" class="btn" disabled={busy || !b.at} onClick={() => void here(props.create)}>
            Nueva aquí…
          </button>
          <button
            type="button"
            class="btn btn-primary"
            disabled={busy || !b.at}
            onClick={() => void here((path) => props.open(path, subfolders && !inGroup(path)))}
          >
            Abrir esta
          </button>
        </div>
      </div>
    </Sheet>
  );
}

/**
 * The name of a new folder inside `parent` and how it goes in: made, and a space opened
 * in it (or, with `space`, a new window of that space). Anywhere but inside a folder with
 * subfolders it becomes one of the host's folders, and may be one with subfolders: then
 * nothing opens.
 */
function NewFolderForm(props: {
  hostId: string;
  /** From «Nuevo agente»: the space the window goes in. */
  space?: string;
  parent: string;
  value: string;
  busy: boolean;
  /** Straight to the name (no folders to browse above): the keyboard is wanted. */
  focus?: boolean;
  /** The agent the selector shows; missing where the machine's command starts none. */
  agent?: AgentId;
  onAgent: (a: AgentId) => void;
  back: () => void;
  create: (name: string, subfolders: boolean) => void;
}) {
  const [name, setName] = useState(props.value);
  const [subfolders, setSubfolders] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    if (!props.focus) return;
    input.current?.focus();
    input.current?.select();
  }, []);
  const saved = hubSettings.value?.folders[props.hostId] ?? [];
  const inGroup = saved.some((f) => f.subfolders && f.path === props.parent);
  const group = subfolders && !inGroup;
  const n = name.trim();
  const problem = !n ? null : inGroup ? folderNameProblem(n) : nameProblem(saved, n);
  return (
    <form
      class="folder-picker"
      onSubmit={(e) => {
        e.preventDefault();
        if (!props.busy && n && !problem) props.create(n, group);
      }}
    >
      {!inGroup && <SubfoldersCheck checked={subfolders} onChange={setSubfolders} />}
      <input
        ref={input}
        class="text-input"
        value={name}
        placeholder="Nombre de la carpeta"
        aria-label="Nombre de la carpeta"
        autocapitalize="off"
        autocomplete="off"
        spellcheck={false}
        onInput={(e) => setName(e.currentTarget.value)}
      />
      {problem && <p class="settings-state small">{problem}</p>}
      <p class="dim small">
        {group
          ? `Queda entre las carpetas de esta máquina, con sus subcarpetas: no se abre ningún ${props.space ? opened(props.hostId) : 'espacio'}, crea dentro las que quieras con su ＋.`
          : `${props.space ? `Se abre un ${opened(props.hostId)} de ${props.space} en ella` : 'Se abre un espacio en ella'}${inGroup ? '.' : ' y queda entre las carpetas de esta máquina.'}`}
      </p>
      <div class="sheet-actions">
        {!group && <LaunchChoices agent={props.agent} onAgent={props.onAgent} />}
        <button type="button" class="btn" onClick={props.back}>
          Atrás
        </button>
        <button type="submit" class="btn btn-primary" disabled={props.busy || !n || !!problem}>
          {group ? 'Crear' : 'Crear y abrir'}
        </button>
      </div>
    </form>
  );
}

export function Toasts() {
  const list = toasts.value;
  if (!list.length) return null;
  return (
    <div class="toasts" role="status" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} class={`toast toast-${t.kind}`}>
          <span class="toast-text">{t.text}</span>
          {t.action && (
            <button
              class="toast-action"
              onClick={() => {
                dismissToast(t.id);
                t.action!.run();
              }}
            >
              {t.action.label}
            </button>
          )}
          <button class="toast-close" aria-label="Cerrar aviso" onClick={() => dismissToast(t.id)}>
            <IconClose />
          </button>
        </div>
      ))}
    </div>
  );
}
