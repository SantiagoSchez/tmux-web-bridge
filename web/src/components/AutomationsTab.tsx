import { useId, useState } from 'preact/hooks';
import { cleanupText, isFinished, rowWords, runText, sortAutomations } from '../../../shared/automation-list';
import type { AutomationInfo, AutomationRun } from '../../../shared/types';
import { windowNoun } from '../../../shared/vocabulary';
import { confirmRun } from '../actions';
import { api } from '../api';
import { openWindow } from '../router';
import { automations, dialog, findWindow, hosts, openAutomation, scratchpadsOpen, toast, type MenuItem } from '../state';
import { IconChevronDown, IconChevronRight, IconDuplicate, IconMore, IconPencil, IconPlay, IconTrash } from './icons';

// «Automatizaciones», the third tab of the right column: every automation of the hub, what can be
// done with each one and what became of its runs. The words of a row are those of
// shared/automation-list.ts.

const failed = (err: Error) => toast(err.message, 'error');

const NewButton = () => (
  <button type="button" class="btn btn-primary autos-new" onClick={() => openAutomation()}>
    Nueva automatización
  </button>
);

export function AutomationsTab() {
  const list = automations.value;
  return (
    <section class="autos scroll" aria-label="Automatizaciones">
      {list === null ? (
        <p class="dim small autos-note">Cargando…</p>
      ) : list.length === 0 ? (
        <>
          <p class="dim small autos-note">Las automatizaciones lanzan un agente o escriben a uno abierto a la hora que elijas, una vez o cada cierto tiempo.</p>
          <NewButton />
        </>
      ) : (
        <>
          <NewButton />
          <ul class="autos-list">
            {sortAutomations(list).map((a) => (
              <Row key={a.id} a={a} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function remove(a: AutomationInfo): void {
  dialog.value = {
    kind: 'confirm',
    title: `¿Borrar «${a.name}»?`,
    message: 'Deja de ejecutarse y se pierde su historial. Los agentes y los worktrees que lanzó se quedan.',
    confirm: 'Borrar',
    danger: true,
    onSubmit: () => void api(`/api/automations/${a.id}/delete`, {}).catch(failed),
  };
}

function menu(a: AutomationInfo): void {
  // A one-off that has had its run is neither run nor edited again.
  const own: MenuItem[] = isFinished(a)
    ? []
    : [
        { label: 'Ejecutar ahora', icon: <IconPlay />, run: () => confirmRun(a) },
        { label: 'Editar', icon: <IconPencil />, run: () => openAutomation(a) },
      ];
  dialog.value = {
    kind: 'menu',
    title: a.name,
    items: [...own, { label: 'Duplicar', icon: <IconDuplicate />, run: () => openAutomation(a, 'copy') }, { label: 'Borrar', icon: <IconTrash />, danger: true, run: () => remove(a) }],
  };
}

/** Pauses or resumes it. A one-off whose time passed has none to be resumed on: its form asks for one. */
function toggle(a: AutomationInfo): void {
  if (!a.enabled && a.schedule.kind === 'once' && a.schedule.at <= Date.now()) return openAutomation(a, 'resume');
  void api(`/api/automations/${a.id}/enabled`, { enabled: !a.enabled }).catch(failed);
}

function Row({ a }: { a: AutomationInfo }) {
  const [open, setOpen] = useState(false);
  const history = useId();
  const words = rowWords(a, hosts.value.find((h) => h.id === a.host)?.name ?? a.host);
  return (
    <li class={`auto-row ${a.enabled && !isFinished(a) ? '' : 'off'}`}>
      <div class="auto-head">
        <h3 class="auto-name" title={a.name}>{a.name}</h3>
        {!isFinished(a) && <button type="button" class={`switch ${a.enabled ? 'on' : ''}`} role="switch" aria-checked={a.enabled} aria-label={`${a.name} activa`} onClick={() => toggle(a)} />}
        <button type="button" class="icon-btn" aria-label={`Acciones de ${a.name}`} aria-haspopup="menu" onClick={() => menu(a)}>
          <IconMore />
        </button>
      </div>
      <p>{words.when}</p>
      <p>{words.next}</p>
      <p class="dim">{words.action}</p>
      {words.last && <p class={`auto-last ${words.last.failed ? 'failed' : ''}`}>{words.last.text}</p>}
      {a.runs.length > 0 && (
        <button type="button" class="auto-history-btn" aria-expanded={open} aria-controls={open ? history : undefined} onClick={() => setOpen(!open)}>
          {open ? <IconChevronDown /> : <IconChevronRight />}
          Historial ({a.runs.length})
        </button>
      )}
      {open && (
        <ol class="auto-history" id={history} aria-label={`Historial de ${a.name}`}>
          {a.runs.map((run) => (
            <Run key={run.at} a={a} run={run} />
          ))}
        </ol>
      )}
    </li>
  );
}

/** The window a run opened, while it is there to go to. */
function windowOf(a: AutomationInfo, run: AutomationRun) {
  if (!run.window || run.closed) return null;
  const found = findWindow(run.host ?? a.host, run.window);
  if (!found) return null;
  // Another tmux server gives the same ids to other windows. A launched run kept without it is one
  // from before it was kept; a skipped one without it says nothing of where it saw its window.
  if (run.serverPid === undefined ? run.status === 'skipped' : run.serverPid !== found.host.serverPid) return null;
  return { host: found.host.id, window: found.window.id, noun: windowNoun(found.window.panes) };
}

function Run({ a, run }: { a: AutomationInfo; run: AutomationRun }) {
  const cleanup = cleanupText(run);
  const target = windowOf(a, run);
  return (
    <li class={run.status === 'error' ? 'failed' : ''}>
      <p>{runText(a, run)}</p>
      {cleanup && <p class="dim">{cleanup}</p>}
      {target && (
        <button
          type="button"
          class="btn auto-go"
          onClick={() => {
            // On a phone the tab is in a drawer, over the window it goes to.
            scratchpadsOpen.value = false;
            openWindow(target.host, target.window, run.pane);
          }}
        >
          Ir al {target.noun}
        </button>
      )}
    </li>
  );
}
