import { signal } from '@preact/signals';
import { useRef } from 'preact/hooks';
import { columnName } from '../../../shared/board';
import { trailInk } from '../../../shared/board-jump';
import { agentRows, gapReason, sameSpace, teamNodes, teamText, type TeamNode } from '../../../shared/board-teams';
import { changeParts } from '../../../shared/change-progress';
import type { BoardColumn, BoardTask } from '../../../shared/types';
import { prefs, setPref } from '../prefs';
import { useScrolledOut } from '../scrolledOut';
import { taskDetail, tasks } from '../state';
import { boardDrawn, openDetail, showFamily, showOnBoard, taskStates } from '../taskBoard';
import { otherLines } from '../taskLooks';
import { IconBranch, IconFamily, IconMachine } from './icons';
import { mailed } from '../boardMail';
import { AskedMessages, LastMessage } from './CardMessages';
import { isAway, TaskMascot, taskView } from './TaskCard';
import { ProgressBar } from './Tree';

// The agents that one agent opened through twb (`parent` of each card): the team its card holds, its
// detail's «Sus agentes» and who each one was opened by, by the rules of shared/board-teams.ts.

/** The teams showing their done agents, by their card: kept while the panel is open, not across a reload. */
const oldShown = signal<ReadonlySet<string>>(new Set());

function toggleOld(card: string): void {
  const next = new Set(oldShown.value);
  if (!next.delete(card)) next.add(card);
  oldShown.value = next;
}

/** Folds or unfolds a team on this device, apart from the side list's; it forgets those whose card is gone. */
function toggleTeam(card: string): void {
  const folded = prefs.value.foldedBoardTeams;
  const kept = folded.filter((id) => id !== card && tasks.peek().some((t) => t.id === id));
  setPref('foldedBoardTeams', folded.includes(card) ? kept : [...kept, card]);
}

/**
 * The team of a card: how many agents it has and what they do, which folds it, and a line for each
 * one. `covered`: while its card is out of sight however its column is scrolled.
 */
export function CardTeam({ t, covered }: { t: BoardTask; covered: boolean }) {
  const nodes = boardDrawn.value.teams.get(t.id) ?? [];
  const all = teamNodes(nodes);
  const rows = all.filter((node) => node.kind === 'row');
  const root = useRef<HTMLDivElement>(null);
  // Watched apart from the head of its card: either may be in view with the other scrolled away.
  const scrolledOut = useScrolledOut(root, !covered && rows.some(({ task }) => !taskView(task).still));
  const unseen = covered || scrolledOut;
  if (!nodes.length) return null;
  const [count, states] = teamText(nodes, taskStates.value).split(': ');
  const folded = prefs.value.foldedBoardTeams.includes(t.id);
  const old = rows.filter((node) => node.hidden).length;
  const showOld = oldShown.value.has(t.id);
  // Folded, only the way to those that left it stays.
  const gaps = all.filter((node) => node.kind === 'gap').map((node) => ({ ...node, agents: [] }));
  return (
    <div ref={root} class="tb-team">
      <div class="tb-team-head">
        <button type="button" class="tb-team-fold" aria-expanded={!folded} onClick={() => toggleTeam(t.id)}>
          <span class={`chevron ${folded ? '' : 'open'}`} aria-hidden="true">
            ›
          </span>
          <span class="tb-team-sum">
            <b>{count}</b>: {states}
          </span>
          {folded && prefs.value.mascots && (
            <span class="tb-team-mini" aria-hidden="true">
              {rows.map(({ task }) => (
                <MiniMascot key={task.id} t={task} unseen={unseen} />
              ))}
            </span>
          )}
        </button>
        <button type="button" class="icon-btn tb-team-only" aria-label="Ver solo este equipo" title="Ver solo este equipo" onClick={() => showFamily(t.id)}>
          <IconFamily />
        </button>
      </div>
      {folded ? gaps.length > 0 && <Lines nodes={gaps} unseen={unseen} flat /> : <Lines nodes={nodes} above={t} unseen={unseen} showOld={showOld} />}
      {!folded && old > 0 && (
        <button type="button" class="tb-team-old" aria-expanded={showOld} onClick={() => toggleOld(t.id)}>
          {showOld ? 'Ocultar los hechos' : old === 1 ? 'Ver 1 hecho' : `Ver ${old} hechos`}
        </button>
      )}
    </div>
  );
}

/** An agent's mascot among those of a folded team: what its jumps leave from and land on. */
function MiniMascot({ t, unseen }: { t: BoardTask; unseen: boolean }) {
  const view = taskView(t);
  const away = isAway(t, view);
  return (
    <span class={away ? 'away' : undefined} style={`--c:var(${view.color})`} data-mini={t.id} data-ink={trailInk(view.agent, view.palette).join(' ')} data-mailed={mailed.value.has(t.id) || undefined}>
      <TaskMascot view={view} unseen={unseen || away} />
    </span>
  );
}

/**
 * The lines of a team and, under each, those of the agents it opened; styles.css draws the lines that
 * join them, which a `flat` list has none of. Those done are left out unless `showOld`. `above`: the
 * card of the line these hang from, when that line says its machine or leaves it out as a row does; a
 * gap does neither.
 */
function Lines({ nodes, above, unseen, showOld = false, flat = false }: { nodes: readonly TeamNode[]; above?: BoardTask; unseen: boolean; showOld?: boolean; flat?: boolean }) {
  // A hidden row holds no line that shows (boardPlaces): it goes with those under it.
  const shown = nodes.filter((node) => showOld || node.kind === 'gap' || !node.hidden);
  if (!shown.length) return null;
  return (
    <ul class={`tb-team-tree ${flat ? 'flat' : ''}`}>
      {shown.map((node) => (
        <li key={node.task.id}>
          {node.kind === 'row' ? <AgentRow t={node.task} above={above} unseen={unseen} /> : <AgentGap t={node.task} column={node.column} />}
          {/* Done in its team, an agent has no card: its row shows what it left to be decided. */}
          {node.kind === 'row' && node.task.column === 'done' && <AskedMessages t={node.task} />}
          {node.kind === 'row' && <LastMessage t={node.task} inRow />}
          <Lines nodes={node.agents} above={node.kind === 'row' ? node.task : undefined} unseen={unseen} showOld={showOld} />
        </li>
      ))}
    </ul>
  );
}

/** How a line of a team names its agent: its window. */
const agentName = (t: BoardTask) => t.window?.windowName ?? t.origin.title;

/**
 * An agent in its team: what it does and since when, the progress of its change and where it runs,
 * and what the other agents of its window do, which have no card to say it (design D8). It leaves out
 * its machine in the space of `above`, the card of the line it hangs from, which already says it.
 */
function AgentRow({ t, above, unseen }: { t: BoardTask; above?: BoardTask; unseen: boolean }) {
  const view = taskView(t);
  const elsewhere = !above || !sameSpace(above, t, view.host);
  const away = isAway(t, view);
  const changes = t.column === 'doing' ? (view.found?.pane?.changes ?? []) : [];
  const others = otherLines(t, view, view.found?.pane?.id);
  return (
    <button type="button" class={`tb-team-row ${away ? 'away' : ''}`} style={`--c:var(${view.color})`} data-task={t.id} data-ink={trailInk(view.agent, view.palette).join(' ')} data-mailed={mailed.value.has(t.id) || undefined} aria-current={taskDetail.value === t.id || undefined} onClick={() => openDetail(t.id)}>
      <span class="tb-team-mascot">
        <TaskMascot view={view} unseen={unseen || away} />
      </span>
      <span class="tb-team-body">
        <span class="tb-team-name">{agentName(t)}</span>
        <span class="tb-team-state">
          <b>{away ? 'sin conexión' : view.label}</b>
          {view.elapsed && <span>{view.elapsed}</span>}
          {changes.map((c) => {
            const { progress } = changeParts(c);
            return progress && <ProgressBar key={c.name} {...progress} />;
          })}
        </span>
        {view.queue && <span class="tb-team-queue">{view.queue}</span>}
        {(elsewhere || view.branch) && (
          <span class="tb-team-where">
            {elsewhere && (
              <span>
                <IconMachine />
                <span>{view.machine}</span>
              </span>
            )}
            {view.branch && (
              <span>
                <IconBranch />
                <span>{view.branch}</span>
              </span>
            )}
          </span>
        )}
        {others.length > 0 && <span class="tb-team-also">En otros paneles: {others.map((l) => l.text).join('; ')}</span>}
      </span>
    </button>
  );
}

/** The place in its team of an agent that left it for a card of its own, in `column`. */
function AgentGap({ t, column }: { t: BoardTask; column: BoardColumn }) {
  const waits = column === 'needsOwner' ? gapReason(taskStates.value.get(t.id) ?? null) : undefined;
  // The gap outlives the wait, for a moment or while it is pressed, and goes on saying why it was
  // there: a gap that got shorter would leave the finger on nothing.
  const said = useRef(waits);
  if (waits || column !== 'needsOwner') said.current = waits;
  const why = said.current;
  const view = taskView(t);
  return (
    <button type="button" class="tb-team-gap" style={`--c:var(${view.mail ? '--blue' : view.color})`} data-gap={t.id} onClick={() => showOnBoard(t.id, 'card')}>
      <span class="tb-team-hole" aria-hidden="true" />
      <span class="tb-team-body">
        <span class="tb-team-name">{agentName(t)}</span>
        <span class="tb-team-state">
          Está en «{columnName(column)}»
          {why && (
            <>
              : <b>{why}</b>
            </>
          )}
        </span>
      </span>
      <span class="tb-team-go" aria-hidden="true">
        →
      </span>
    </button>
  );
}

/** «Sus agentes» of a detail: the rows of its team, every one of them, each opening its agent's detail. */
export function DetailFamily({ t }: { t: BoardTask }) {
  const rows = agentRows(tasks.value, t.id);
  if (!rows.length) return null;
  return (
    <section class="tb-family-detail">
      <h3>Sus agentes</h3>
      <p class="tb-card-meta">{teamText(rows, taskStates.value)}</p>
      <Lines nodes={rows} above={t} unseen={false} />
    </section>
  );
}

/**
 * Who opened a card's agent, on its card: while a team of the board keeps a gap for it, «Del equipo
 * de», which leads there; otherwise the same words its detail says.
 */
export function CardOrigin({ t }: { t: BoardTask }) {
  const place = boardDrawn.value.places.get(t.id);
  if (!t.parent || place?.in !== 'column' || place.gapIn === undefined) return <OpenedBy t={t} />;
  const { task, windowName } = t.parent;
  const orchestrator = tasks.value.find((x) => x.id === task);
  return (
    <p class="tb-parent tb-from">
      <button type="button" onClick={() => showOnBoard(t.id, 'gap')}>
        {prefs.value.mascots && orchestrator ? (
          <span aria-hidden="true">
            <TaskMascot view={taskView(orchestrator)} unseen />
          </span>
        ) : (
          <IconFamily />
        )}
        <span>
          Del equipo de <b>{windowName}</b>
        </span>
      </button>
    </p>
  );
}

/**
 * The window of the agent that opened a card's. Pressing it leaves their family alone on the board; once that
 * agent's card is gone, only its name is left. `onShow`: after it filters.
 */
export function OpenedBy({ t, onShow }: { t: BoardTask; onShow?: () => void }) {
  if (!t.parent) return null;
  const { task, windowName } = t.parent;
  const words = (
    <>
      <IconFamily />
      <span>Abierto por {windowName}</span>
    </>
  );
  return (
    <p class="tb-parent">
      {tasks.value.some((x) => x.id === task) ? (
        <button
          type="button"
          title="Ver solo su familia"
          onClick={() => {
            showFamily(t.id);
            onShow?.();
          }}
        >
          {words}
        </button>
      ) : (
        words
      )}
    </p>
  );
}