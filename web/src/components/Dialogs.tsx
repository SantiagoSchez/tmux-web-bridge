import type { ComponentChildren } from 'preact';
import { useEffect, useId, useMemo, useRef, useState } from 'preact/hooks';
import { AGENTS, type AgentId } from '../../../shared/agents';
import { folderNameProblem, homePath, sameFolder } from '../../../shared/folders';
import type { LaunchPlace } from '../../../shared/launch-agents';
import { MASCOT_PALETTES, paletteName } from '../../../shared/mascot-palettes';
import type { ActionOp, AddedFolderTarget, ExtLaunchResult, ProjectList, WindowWorktree, WorktreeList, WorktreeRemoval } from '../../../shared/types';
import { worktreeNameProblem } from '../../../shared/worktree';
import { blockedReason, worktreeRemoval, worktreeWarnings } from '../../../shared/worktree-removal';
import { agentProposal, choosesAgent, rememberAction, rememberLaunch } from '../launchAgent';
import { newSession, newWindow, openNewWindow, openSessionWhenReady, openWindowWhenReady } from '../menus';
import { isDesktop, prefs, setPref } from '../prefs';
import { accountsInfo, dialog, dialogStep, dismissToast, hosts, hubSettings, multiHost, openFolderSettings, spacePaletteOf, toast, toasts, type Dialog, wsStatus } from '../state';
import { AgentMessageDialog } from './AgentMessage';
import { AgentPicker } from './AgentPicker';
import { Mascot } from './Mascot';
import { BaseBranchSelect } from './BaseBranch';
import { GeminiLoginDialog } from './GeminiAccounts';
import { nameProblem, removeFolder, SubfoldersCheck } from './Folders';
import { Explorer, useExplorer } from './Explorer';
import { IconBranch, IconClose, IconGear, IconMore, IconTrash, IconWorktree } from './icons';
import { hub } from '../ws';
import { ScheduledDialog } from './Scheduled';
import { QuickNoteDialog } from './Scratchpads';
import { Sheet } from './Sheet';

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
  if (d.kind === 'agentMessage') return <AgentMessageDialog key={d.id} id={d.id} close={close} />;
  return <PromptDialog d={d} close={close} />;
}

/**
 * «Colores de las mascotas»: the 20 palettes of a space's mascots, each with its number, its name and every agent's
 * mascot standing in it (with «Mascotas de los agentes» off on this device, the number and the name alone). The
 * current one is pressed; a tap sends the choice to the hub, which keeps it for every device, and closes the dialog.
 */
function MascotPaletteDialog({ d, close }: { d: Extract<Dialog, { kind: 'mascotPalette' }>; close: () => void }) {
  const current = spacePaletteOf(d.host, d.session);
  const hostName = hosts.value.find((h) => h.id === d.host)?.name;
  const choose = (palette: number) => {
    if (wsStatus.value !== 'open') return toast('Sin conexión con el servidor central: no se ha cambiado la paleta', 'error');
    hub.send({ t: 'spacePalette', host: d.host, session: d.session, palette });
    close();
  };
  return (
    <Sheet title="Colores de las mascotas" subtitle={[d.session, (multiHost.value ? hostName : '')].filter(Boolean).join(' · ')} class="palette-sheet" onClose={close}>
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
  useEffect(() => {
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

/** A folder of «Nuevo espacio» to open: an added one, or one inside an added folder with subfolders. */
interface FolderItem {
  key: string;
  name: string;
  folder: string;
  sub?: string;
  /** Its whole path, for an added folder; those inside one go under it without. */
  hint?: string;
  missing?: boolean;
}

/**
 * A small heading with folders under it: an added folder with subfolders (its `path`)
 * and the folders inside, or «Sueltas», the added folders without subfolders.
 */
interface FolderGroup {
  key: string;
  name: string;
  path?: string;
  missing?: boolean;
  children: FolderItem[];
}

/** A folder's repo, with its worktrees. */
type Repo = Extract<WorktreeList, { repo: true }>;

/** An added folder of the machine's list, as the hub keeps it apart from the others. */
interface AddedFolder {
  name: string;
  path: string;
  subfolders: boolean;
}

/**
 * What «Nuevo espacio» shows: the folders, «Otra carpeta» (browsing from `at`), the name of
 * a new folder (asked from the list or from «Otra carpeta»), where claude starts in a repo,
 * or what to do with an added folder.
 */
type ProjectStep =
  | { kind: 'list' }
  | { kind: 'folder'; folder: AddedFolder }
  | { kind: 'where'; at?: string }
  | { kind: 'name'; parent: string; from: 'list' | 'where' }
  | { kind: 'repo'; item: FolderItem; repo: Repo }
  | { kind: 'worktree'; item: FolderItem; repo: Repo };

/**
 * "Nuevo espacio" on a host with folders, like the `c` shell function: pick a folder and
 * the space opens there with the host's command (claude) running; an open space of
 * that name is reused. «Otra carpeta» browses the machine: the folder shown is added to the
 * host's folders and opened as one of the list, or a new folder is made inside it, as inside
 * a folder with subfolders (its ＋). An added folder
 * can be taken out of the list (its ⋯), the disk untouched. From «Nueva ventana» (with
 * `d.session`), the same, but in a new window of that space.
 */
function ProjectDialog({ d, close }: { d: Extract<Dialog, { kind: 'project' }>; close: () => void }) {
  const [list, setList] = useState<ProjectList | null>(null);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<ProjectStep>({ kind: 'list' });
  const load = () => hub.action<ProjectList>(d.host.id, { op: 'listProjects' }).then(setList, close);
  // No focus on the search: on a phone the keyboard would cover the list, which is what
  // you pick from most of the time.
  useEffect(() => void load(), []);

  const q = query.trim();
  const abs = (path: string) => homePath(path, list?.home ?? '');
  const rows = useMemo(() => {
    const lq = q.toLowerCase();
    const hit = (name: string) => !lq || name.toLowerCase().includes(lq);
    const out: FolderGroup[] = [];
    const loose: FolderItem[] = [];
    for (const f of list?.folders ?? []) {
      const gone = f.missing ? ' · no está' : '';
      if (f.subfolders) {
        // Found by its own name, it comes with everything inside.
        const all = f.children.map((c) => ({ key: `${f.path}\t${c}`, name: c, folder: f.path, sub: c }));
        const children = hit(f.name) ? all : all.filter((c) => hit(c.name));
        if (!lq || children.length) out.push({ key: `${f.path}\t*`, name: f.name, path: f.path, missing: f.missing, children });
      } else if (hit(f.name)) {
        loose.push({ key: `${f.path}\t`, name: f.name, hint: `${abs(f.path)}${gone}`, folder: f.path, missing: f.missing });
      }
    }
    // After the folders with subfolders: on their own they would read as one of the group above.
    if (loose.length) out.push({ key: '\tsueltas', name: 'Sueltas', children: loose });
    return out;
  }, [list, q]);
  const usable = rows.flatMap((r) => r.children.filter((i) => !i.missing));
  const exact = usable.filter((i) => i.name === q);

  const win = d.session;
  // The agent the selector shows: the one picked by hand, else the proposal for the folder (the machine's while none is chosen).
  const [picked, setPicked] = useState<AgentId | null>(null);
  const offered = choosesAgent(d.host.id);
  const agentFor = (place?: LaunchPlace): AgentId => picked ?? agentProposal(d.host.id, place);
  /** What a launch sends: the selector's agent; none where the machine's command starts no agent, and the hub types that command as it is. */
  const sent = (place?: LaunchPlace): AgentId | undefined => (offered ? agentFor(place) : undefined);
  const run = async (op: ActionOp) => {
    setBusy(true);
    try {
      const res = await hub.action<{ session: string } | { window: string; pane: string }>(d.host.id, op);
      rememberAction(d.host.id, op);
      close();
      if ('window' in res) openNewWindow(d.host.id, res);
      else openSessionWhenReady(d.host.id, res.session);
    } catch {
      setBusy(false); // the error is already a toast
    }
  };
  /** In the folder itself. */
  const openHere = (i: FolderItem, agent: AgentId | undefined) =>
    win
      ? run({ op: 'newWindow', session: win.id, folder: i.folder, sub: i.sub, skipPermissions: prefs.value.skipPermissions, agent })
      : run({ op: 'openProject', folder: i.folder, sub: i.sub, skipPermissions: prefs.value.skipPermissions, agent });
  /** A repo asks first where the agent starts: in it, in one of its worktrees or in a new one. */
  const open = async (i: FolderItem) => {
    setBusy(true);
    let repo: WorktreeList;
    try {
      repo = await hub.action<WorktreeList>(d.host.id, { op: 'listWorktrees', folder: i.folder, sub: i.sub });
    } catch {
      setBusy(false); // the error is already a toast
      return;
    }
    if (!repo.repo) return openHere(i, sent());
    setBusy(false);
    setStep({ kind: 'repo', item: i, repo });
  };
  /** A new folder with subfolders opens no space: back to the list, where it is a group now, empty. */
  const addGroup = async (parent: string, name: string) => {
    setBusy(true);
    try {
      await hub.action(d.host.id, { op: 'createFolder', parent, name, subfolders: true });
      setQuery('');
      await load();
      setStep({ kind: 'list' });
    } catch {
      // the error is already a toast
    } finally {
      setBusy(false);
    }
  };

  /**
   * «Abrir esta»: the folder goes into the host's folders (unless it is one, or inside one with
   * subfolders) and opens as if picked from the list; a folder with subfolders, the list shows it.
   */
  const addExisting = async (path: string, subfolders: boolean) => {
    setBusy(true);
    let target: AddedFolderTarget;
    try {
      target = await hub.action<AddedFolderTarget>(d.host.id, { op: 'addFolder', path, subfolders });
    } catch {
      setBusy(false); // the error is already a toast
      return;
    }
    await load();
    // A folder with subfolders, added now or there already, opens nothing: the list shows it.
    if (target.group) {
      setQuery('');
      setStep({ kind: 'list' });
      setBusy(false);
      return;
    }
    void open({ key: `${target.folder}\t${target.sub ?? ''}`, name: target.name, folder: target.folder, sub: target.sub });
  };

  const make = (parent: string, name: string, subfolders: boolean) =>
    subfolders ? addGroup(parent, name) : run({ op: 'createFolder', parent, name, skipPermissions: prefs.value.skipPermissions, session: win?.id, agent: sent() });
  const back = () => setStep({ kind: 'list' });
  /** Out of the machine's list for every device; here at once, since the hub sends no reply to wait for. */
  const remove = (f: AddedFolder) => {
    if (!removeFolder(d.host.id, f.path, f.subfolders)) return;
    setList((l) => l && { ...l, folders: l.folders.filter((o) => !sameFolder(o, f.path, f.subfolders)) });
    back();
  };
  const openWorktree = async (i: FolderItem, path: string) => {
    const agent = sent(i);
    setBusy(true);
    try {
      const res = await hub.action<{ session: string; window: string }>(d.host.id, {
        op: 'openWorktree',
        folder: i.folder,
        sub: i.sub,
        path,
        session: win?.id,
        skipPermissions: prefs.value.skipPermissions,
        agent,
      });
      if (agent) rememberLaunch(d.host.id, { folder: i.folder, sub: i.sub }, agent);
      close();
      openWindowWhenReady(d.host.id, res.session, res.window);
    } catch {
      setBusy(false); // the error is already a toast
    }
  };
  if (step.kind === 'repo') {
    const { item, repo } = step;
    return (
      <RepoStep
        d={d}
        item={item}
        repo={repo}
        home={list?.home ?? ''}
        busy={busy}
        close={close}
        back={back}
        agent={offered ? agentFor(item) : undefined}
        onAgent={setPicked}
        here={() => void openHere(item, sent(item))}
        worktree={(path) => void openWorktree(item, path)}
        fresh={() => setStep({ kind: 'worktree', item, repo })}
      />
    );
  }
  if (step.kind === 'worktree') {
    const { item, repo } = step;
    return <WorktreeStep d={d} item={item} agent={agentFor(item)} onAgent={setPicked} close={close} back={() => setStep({ kind: 'repo', item, repo })} />;
  }
  if (step.kind === 'folder') return <FolderStep d={d} folder={step.folder} path={abs(step.folder.path)} back={back} remove={remove} />;
  if (step.kind === 'where') {
    return (
      <OtherFolderStep
        d={d}
        at={step.at}
        busy={busy}
        close={close}
        back={back}
        agent={offered ? agentFor() : undefined}
        onAgent={setPicked}
        open={(path, subfolders) => void addExisting(path, subfolders)}
        create={(parent) => setStep({ kind: 'name', parent, from: 'where' })}
      />
    );
  }
  if (step.kind === 'name') {
    const parent = step.parent;
    // From «Otra carpeta», back to it on the same folder.
    const toWhere = step.from === 'where' ? () => setStep({ kind: 'where', at: parent }) : back;
    return (
      <Sheet title="Nueva carpeta" subtitle={`en ${abs(parent)} · ${d.host.name}`} onClose={close}>
        <NewFolderForm hostId={d.host.id} space={win?.name} parent={parent} value={q} busy={busy} focus agent={offered ? agentFor() : undefined} onAgent={setPicked} back={toWhere} create={(name, sub) => make(parent, name, sub)} />
      </Sheet>
    );
  }

  /** The ⋯ of an added folder: what to do with it (take it out of the list). */
  const more = (f: AddedFolder) => (
    <button class="icon-btn small-btn" disabled={busy} aria-label={`Opciones de ${f.name}`} title="Opciones" onClick={() => setStep({ kind: 'folder', folder: f })}>
      <IconMore />
    </button>
  );
  // A loose folder (no `sub`) is an added one, with its ⋯; one inside a folder with subfolders is not.
  const item = (i: FolderItem) => (
    <li key={i.key} class={i.sub === undefined ? 'project-row' : undefined}>
      <button class={`menu-item ${i.missing ? 'missing' : ''}`} disabled={busy || i.missing} onClick={() => void open(i)}>
        <span class="menu-icon">▸</span>
        <span class="project-text">
          <span class="project-name">{i.name}</span>
          {i.hint && <span class="project-hint">{i.hint}</span>}
        </span>
      </button>
      {i.sub === undefined && more({ name: i.name, path: i.folder, subfolders: false })}
    </li>
  );

  return (
    <Sheet
      title={win ? 'Nueva ventana' : 'Nuevo espacio'}
      subtitle={win ? `En ${win.name} · ${d.host.name}` : d.host.name}
      action={{
        label: 'Gestionar carpetas',
        icon: <IconGear />,
        onClick: () => {
          close();
          openFolderSettings(d.host.id);
        },
      }}
      onClose={close}
    >
      <LaunchChoices agent={offered ? agentFor() : undefined} onAgent={setPicked} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (busy || !q) return;
          if (exact.length) void open(exact[0]);
          else if (usable.length === 1) void open(usable[0]);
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
        <button class="btn" disabled={busy} title={`Una carpeta de ${d.host.name} que no está en la lista, o una nueva`} onClick={() => setStep({ kind: 'where' })}>
          <span aria-hidden="true">＋</span> Otra carpeta
        </button>
        <button
          class="btn"
          disabled={busy}
          aria-label="Carpeta temporal"
          title={`Para usar y tirar: se borra al cerrar ${win ? 'la ventana' : 'el espacio'}`}
          onClick={() => void run({ op: 'tempSpace', session: win?.id, skipPermissions: prefs.value.skipPermissions, agent: sent() })}
        >
          <span aria-hidden="true">⌛</span> Temporal
        </button>
        <button
          class="btn"
          disabled={busy}
          aria-label={win ? 'Ventana vacía' : 'Espacio vacío'}
          title={win ? 'Una ventana sin carpeta ni agente' : 'Un espacio sin carpeta ni agente'}
          onClick={() => {
            close();
            if (win) newWindow(d.host, win, true, true);
            else newSession(d.host, true);
          }}
        >
          {win ? 'Vacía' : 'Vacío'}
        </button>
      </div>
      <ul class="menu project-list">
        {!list && <li class="dim pad">Cargando…</li>}
        {rows.map((r) => {
          const path = r.path;
          return (
            <li key={r.key} class="project-group">
              <div class={`project-parent ${r.missing ? 'missing' : ''}`}>
                <span class="project-parent-text">
                  <span class="project-parent-name">{r.name}</span>
                  {path && <span class="project-parent-path"> {abs(path)}</span>}
                  {r.missing && ' · no está'}
                </span>
                {path && !r.missing && (
                  <button
                    class="icon-btn small-btn"
                    disabled={busy}
                    aria-label={`Nueva carpeta en ${r.name}`}
                    title={`Nueva carpeta en ${abs(path)}`}
                    onClick={() => setStep({ kind: 'name', parent: path, from: 'list' })}
                  >
                    ＋
                  </button>
                )}
                {path && more({ name: r.name, path, subfolders: true })}
              </div>
              {r.children.length ? (
                <ul class="menu">{r.children.map(item)}</ul>
              ) : (
                !r.missing && <div class="project-empty dim small">Vacía</div>
              )}
            </li>
          );
        })}
        {list && q && !rows.length && <li class="dim pad">Ninguna carpeta con ese nombre.</li>}
        {list && !q && !rows.length && <li class="dim pad">Esta máquina no tiene carpetas.</li>}
      </ul>
    </Sheet>
  );
}

/**
 * The ⋯ of an added folder in «Nuevo espacio» or «Nueva ventana»: take it out of the
 * machine's list, as Ajustes › Carpetas does, without touching the disk. Escape, a tap
 * outside, dragging it down or the phone's back button go back to the list, as «Atrás»
 * does, keeping the search.
 */
function FolderStep(props: {
  d: Extract<Dialog, { kind: 'project' }>;
  folder: AddedFolder;
  /** Its path, under ~ when it is in the home folder. */
  path: string;
  back: () => void;
  remove: (f: AddedFolder) => void;
}) {
  const { d, folder } = props;
  // The phone's back button goes back to the list too, not out of the dialog.
  useEffect(() => {
    dialogStep.value = props.back;
    return () => void (dialogStep.value = null);
  }, []);
  return (
    <Sheet title={folder.name} subtitle={`${props.path} · ${d.host.name}`} onClose={props.back}>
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
 * A folder that is a git repo, picked in «Nuevo espacio» or «Nueva ventana»: the agent starts
 * in the folder, in a new worktree, or in one of the repo's worktrees (in its folder, in a
 * window named after it).
 */
function RepoStep(props: {
  d: Extract<Dialog, { kind: 'project' }>;
  item: FolderItem;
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
  const { d, item, repo, busy } = props;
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
    <Sheet title="¿Dónde arranca el agente?" subtitle={`${item.name}${d.session ? ` · en ${d.session.name}` : ''} · ${d.host.name}`} onClose={props.close}>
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
 * folder's space (opened first if it is not), or, from «Nueva ventana», in that space. It always
 * offers the agent: it launches with a prompt, which a machine's own command never takes.
 */
function WorktreeStep(props: { d: Extract<Dialog, { kind: 'project' }>; item: FolderItem; agent: AgentId; onAgent: (a: AgentId) => void; close: () => void; back: () => void }) {
  const { d, item, agent, close, back } = props;
  const [name, setName] = useState('');
  const [prompt, setPrompt] = useState('');
  const [base, setBase] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);
  const target = useMemo(() => ({ folder: item.folder, sub: item.sub }), [item.folder, item.sub]);
  const baseKey = `${d.host.id}\t${item.folder}\t${item.sub ?? ''}`;
  const problem = name.trim() ? worktreeNameProblem(name.trim()) : null;
  const launch = async () => {
    if (busy || !name.trim() || problem || base === undefined) return;
    setBusy(true);
    try {
      const res = await hub.action<ExtLaunchResult>(d.host.id, {
        op: 'launchTask',
        target: d.session ? { session: d.session.id, ...target } : target,
        worktree: name.trim(),
        base: base || undefined,
        prompt: prompt.trim(),
        skipPermissions: prefs.value.skipPermissions,
        agent,
      });
      rememberLaunch(d.host.id, target, agent);
      if (base) setPref('worktreeBases', { ...prefs.value.worktreeBases, [baseKey]: base });
      close();
      if (res.notice) toast(res.notice);
      openWindowWhenReady(d.host.id, res.session, res.window);
    } catch {
      setBusy(false); // the error is already a toast
    }
  };
  return (
    <Sheet title="Nuevo worktree" subtitle={`${item.name}${d.session ? ` · en ${d.session.name}` : ''} · ${d.host.name}`} onClose={close}>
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
        <BaseBranchSelect hostId={d.host.id} target={target} remembered={prefs.value.worktreeBases[baseKey]} value={base} onChange={setBase} />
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
 * «Otra carpeta» of «Nuevo espacio» or «Nueva ventana»: browsing the machine from `at`, the
 * folder shown is opened as it is («Abrir esta»: `open`, with whether it goes in with its
 * subfolders) or gets a new folder inside («Nueva aquí…»: `create`). A path typed and not
 * opened yet is opened first, so both use the folder it names.
 */
function OtherFolderStep(props: {
  d: Extract<Dialog, { kind: 'project' }>;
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
  const { d } = props;
  const b = useExplorer({ host: d.host.id }, d, props.at);
  const [subfolders, setSubfolders] = useState(false);
  const saved = hubSettings.value?.folders[d.host.id] ?? [];
  /** Inside a folder with subfolders: it is one of them already, and opens as one. */
  const inGroup = (path: string) => saved.some((f) => f.subfolders && f.path === path.slice(0, path.lastIndexOf('/')));
  const shown = b.at?.path;
  const group = subfolders && !(shown && inGroup(shown));
  const busy = props.busy || b.busy;
  const here = async (then: (path: string) => void) => {
    const l = await b.here();
    if (l) then(l.path);
  };
  const space = d.session ? 'una ventana' : 'un espacio';
  return (
    <Sheet title="Otra carpeta" subtitle={`${d.session ? `En ${d.session.name} · ` : ''}${d.host.name}`} onClose={props.close}>
      <div class="folder-picker">
        <Explorer x={b} />
        {!(shown && inGroup(shown)) && <SubfoldersCheck checked={subfolders} onChange={setSubfolders} />}
        <p class="dim small">
          {group
            ? `«Abrir esta» la deja entre las carpetas de esta máquina, con sus subcarpetas, sin abrir ${d.session ? 'ninguna ventana' : 'ningún espacio'}.`
            : `«Abrir esta» abre ${space} en la carpeta que ves y, si no está ya, la añade a las carpetas de esta máquina. «Nueva aquí…» crea una dentro.`}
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
  /** From «Nueva ventana»: the space the window goes in. */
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
  useEffect(() => {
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
          ? `Queda entre las carpetas de esta máquina, con sus subcarpetas: no se abre ${props.space ? 'ninguna ventana' : 'ningún espacio'}, crea dentro las que quieras con su ＋.`
          : `${props.space ? `Se abre una ventana de ${props.space} en ella` : 'Se abre un espacio en ella'}${inGroup ? '.' : ' y queda entre las carpetas de esta máquina.'}`}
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
