import { familySummary, type FamilyState } from '../../../shared/board';
import type { BoardTask } from '../../../shared/types';
import { hosts, tasks } from '../state';
import { openDetail, showFamily, taskStates } from '../taskBoard';
import { IconFamily } from './icons';

// The agents that one agent opened through twb, as its card and its detail show them (`parent` of
// each card), by the rules of shared/board.ts.

/** What a line says its agent does. */
const WORDS: Record<FamilyState, string> = {
  working: 'trabajando',
  waiting: 'te espera',
  finished: 'ha terminado',
  resting: 'en reposo',
  queued: 'en cola',
  done: 'hecho',
  offline: 'sin conexión',
};

/** «Sus agentes» of a card: how many in each state and one line per agent; null when it opened none. */
function family(t: BoardTask) {
  const summary = familySummary(tasks.value, t.id, taskStates.value);
  if (!summary) return null;
  return {
    text: summary.text,
    lines: summary.agents.map(({ task, state }) => {
      const machine = hosts.value.find((h) => h.id === task.host)?.name ?? task.host;
      return { id: task.id, offline: state === 'offline', text: `${task.window?.windowName ?? task.origin.title} · ${machine} · ${WORDS[state]}` };
    }),
  };
}

/** The section of a card: its lines are text, and «Sus agentes» leaves the family alone on the board. */
export function CardFamily({ t }: { t: BoardTask }) {
  const own = family(t);
  if (!own) return null;
  return (
    <div class="tb-also tb-family">
      <h4>
        <button type="button" aria-label="Sus agentes: ver solo su familia" title="Ver solo su familia" onClick={() => showFamily(t.id)}>
          <IconFamily />
          Sus agentes
        </button>
      </h4>
      <p>{own.text}</p>
      <ul>
        {own.lines.map((l) => (
          <li key={l.id} class={l.offline ? 'off' : ''}>
            {l.text}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The section of a detail: each line opens its agent's detail. */
export function DetailFamily({ t }: { t: BoardTask }) {
  const own = family(t);
  if (!own) return null;
  return (
    <section class="tb-family-detail">
      <h3>Sus agentes</h3>
      <p class="tb-card-meta">{own.text}</p>
      <ul>
        {own.lines.map((l) => (
          <li key={l.id}>
            <button type="button" class={`btn ${l.offline ? 'off' : ''}`} onClick={() => openDetail(l.id)}>
              {l.text}
            </button>
          </li>
        ))}
      </ul>
    </section>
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
