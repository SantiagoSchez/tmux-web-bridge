import { useEffect, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { type ActivityGroup, groupActivity } from '../../../shared/activity-groups';
import type { ActivityAccount, ActivityAgentLaunch, ActivityEvent, ActivityMessage, UsageLimit } from '../../../shared/types';
import { windowNoun } from '../../../shared/vocabulary';
import { worktreeActivityText } from '../../../shared/worktree-removal';
import { restartGeminiAgy, useGeminiAccount } from '../geminiAccounts';
import { openWindow } from '../router';
import { activity, findWindow, geminiInfo, hosts, multiHost, sheet } from '../state';
import { ago, clock, duration } from '../time';
import { hub } from '../ws';
import { IconChevronDown } from './icons';
import { Sheet } from './Sheet';

// «Actividad»: what happened on every machine in the last days, newest first. A row
// whose window is still open opens it, and equal events that follow each other share
// one, which also expands.

const ICON: Record<ActivityEvent['kind'], string> = { question: '🙋', attention: '💬', done: '✅', launch: '▶', skipped: '⏭', error: '⚠', account: '🔄', message: '📨', worktree: '🗑', agentLaunch: '🤖' };
const LIMIT: Record<UsageLimit, string> = { fiveHour: 'límite de 5 h', sevenDay: 'límite semanal' };
const GEMINI_LIMIT: Record<UsageLimit, string> = { fiveHour: 'límite de Gemini de 5 h', sevenDay: 'límite semanal de Gemini' };
const SOURCE: Record<NonNullable<ActivityEvent['source']>, string> = { trello: 'desde Trello', extension: 'desde la extensión de twb', automation: 'por una automatización', scheduled: 'por un mensaje programado', panel: 'desde el panel', board: 'desde el tablero «Agentes»' };

type Filter = 'all' | 'claude' | 'tasks';
const FILTERS: [Filter, string][] = [
  ['all', 'Todo'],
  ['claude', 'Claude'],
  ['tasks', 'Tareas'],
];

function what(e: ActivityEvent): string {
  switch (e.kind) {
    case 'question':
      return 'Preguntó';
    case 'attention':
      return 'Pidió permiso o atención';
    case 'done':
      return e.worked ? `Terminó tras ${duration(e.worked)}` : 'Terminó';
    case 'launch':
      if (e.source === 'automation') return e.text ? `Lanzada por «${e.text}»` : SOURCE.automation;
      if (e.source === 'scheduled') return e.text ? `Lanzado el mensaje programado «${e.text}»` : `Lanzada ${SOURCE.scheduled}`;
      return `Lanzada ${e.source ? SOURCE[e.source] : ''}${e.text ? ` · worktree ${e.text}` : ''}`;
    case 'skipped':
      return `Automatización saltada${e.text ? `: ${e.text.charAt(0).toLowerCase()}${e.text.slice(1)}` : ''}`;
    case 'error':
      return `${e.source === 'scheduled' ? 'Mensaje programado fallido' : 'Automatización fallida'}${e.text ? `: ${e.text}` : ''}`;
    case 'account':
      return e.account ? accountText(e.account) : 'Cambio automático de cuenta';
    case 'message':
      return e.message ? messageText(e.message) : 'Mensaje de otro agente';
    case 'worktree':
      return e.worktree ? worktreeActivityText(e.worktree, e.text) : 'Borrado de un worktree';
    case 'agentLaunch':
      return e.agentLaunch ? launchText(e.agentLaunch) : 'Lanzamiento pedido por un agente';
  }
}

const OUTCOME: Record<ActivityMessage['outcome'], string> = { delivered: 'entregado', rejected: 'rechazado', expired: 'caducado sin entregar', failed: 'sin entregar' };
const OPENED: Record<NonNullable<ActivityMessage['opened']>, string> = { new: ' en un agente nuevo', again: ' en su agente, que twb volvió a abrir' };

const LAUNCHED: Record<ActivityAgentLaunch['outcome'], string> = { launched: 'abierto', rejected: 'rechazado', expired: 'caducado sin decidir', failed: 'fallido' };
const ACCEPTED: Record<NonNullable<ActivityAgentLaunch['by']>, string> = { owner: ', aceptado por ti', team: ', por su permiso de equipo' };

/** A launch an agent asked for that reached its end: who asked for it, where and who accepted it. */
function launchText(l: ActivityAgentLaunch): string {
  // `by` is who decided it, a rejection too: only an accepted launch says who accepted it.
  const accepted = l.by && (l.outcome === 'launched' || l.outcome === 'failed') ? ACCEPTED[l.by] : '';
  const outcome = LAUNCHED[l.outcome];
  // Why it failed closes the line, so the outcome comes after who accepted it.
  const end = l.reason ? `${accepted}, ${outcome}: ${l.reason}` : `, ${outcome}${accepted}`;
  return `Lanzamiento en «${l.folder}» pedido por ${endPath(l.from)}${end}`;
}

/** One end of a message or a launch, always with its machine. */
const endPath = (r: ActivityMessage['from']) => `${r.hostName} › ${r.space} › ${r.windowName}`;

/** An agent's message that reached its end: who sent it to whom and what became of it. */
function messageText(m: ActivityMessage): string {
  const opened = m.opened ? OPENED[m.opened] : '';
  const by = m.outcome !== 'delivered' ? '' : m.by === 'rule' ? ' (permitido siempre)' : m.by === 'team' ? ' (por el permiso de equipo)' : '';
  return `Mensaje de ${endPath(m.from)} para ${endPath(m.to)}, ${OUTCOME[m.outcome]}${opened}${by}`;
}

/**
 * What happened to an account: Claude Code's automatic switch (switched, found no account with margin, or failed), or
 * Antigravity's: a machine's agy that can be restarted on the account the owner switched it to, or a warning that says
 * how far the account is and whom to go to.
 */
function accountText(a: ActivityAccount): string {
  if (a.restart) return `agy puede reiniciarse con ${a.to}${a.from && a.from !== a.to ? ` (el que corre sigue con ${a.from})` : ''}`;
  const pct = a.pct ?? 0;
  if (a.agent === 'agy') return `${a.from} va por el ${pct} % de su ${GEMINI_LIMIT[a.limit ?? 'fiveHour']}${a.suggest ? `: ${a.suggest.alias} tiene margen` : ': ninguna otra cuenta de Gemini tiene margen'}`;
  const why = `${LIMIT[a.limit ?? 'fiveHour']} al ${pct} %`;
  if (a.error) return `No se pudo cambiar de ${a.from} a ${a.to}: ${a.error}`;
  if (a.to) return `Cuenta cambiada de ${a.from} a ${a.to}: ${why}`;
  return `Ninguna cuenta con margen: sigue con ${a.from} (${why})`;
}

/** A worktree that could not be deleted. */
const notRemoved = (e: ActivityEvent) => e.kind === 'worktree' && !e.worktree?.removed;

/** The row's class: an automatic switch or a worktree's deletion that failed reads like an error, a switch with no target like a skip. */
function rowClass(e: ActivityEvent): string {
  if (notRemoved(e)) return 'act-error';
  if (e.kind !== 'account') return `act-${e.kind}`;
  if (e.account?.agent === 'agy') return 'act-skipped';
  return e.account?.error ? 'act-error' : e.account?.to ? 'act-account' : 'act-skipped';
}

/** «Hoy», «Ayer» or the date, for the headings. */
function dayLabel(t: number, now: number): string {
  const d = new Date(t);
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((today.getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86_400_000);
  if (diff === 0) return 'Hoy';
  if (diff === 1) return 'Ayer';
  return d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
}

/** «Cambiar a <alias>» on a Gemini warning: the same switch as «Usar aquí», of the machine that warned, to the account with margin. */
function SwitchButton({ event }: { event: ActivityEvent }) {
  const suggest = event.account?.suggest;
  if (!suggest) return null;
  // The machine already went there (this button, or by hand), or is not connected: nothing to offer.
  const target = geminiInfo.value?.accounts.find((a) => a.id === suggest.id);
  if (target?.activeOn.includes(event.host)) return null;
  const connected = hosts.value.find((h) => h.id === event.host)?.status === 'ok';
  return (
    <span class="row-btns activity-action">
      <button type="button" class="btn btn-small" disabled={!connected} title={connected ? undefined : `${event.hostName} no está conectada`} onClick={() => void useGeminiAccount(event.host, suggest)}>
        Cambiar a {suggest.alias}
      </button>
    </span>
  );
}

/** «Reiniciar agy» on the entry that says a machine's agy can be restarted: the same operation as the one in Ajustes › Antigravity, which asks first when a window works. The hub says so when the switch is no longer pending. */
function RestartButton({ event }: { event: ActivityEvent }) {
  const connected = hosts.value.find((h) => h.id === event.host)?.status === 'ok';
  return (
    <span class="row-btns activity-action">
      <button type="button" class="btn btn-small" disabled={!connected} title={connected ? undefined : `${event.hostName} no está conectada`} onClick={() => restartGeminiAgy(event.host)}>
        Reiniciar agy
      </button>
    </span>
  );
}

const timeOfDay = (t: number) => new Date(t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
const fullDate = (t: number) => new Date(t).toLocaleString('es-ES');
const titleOf = (e: ActivityEvent) => (e.kind === 'account' ? e.hostName : (e.windowName ?? e.agentLaunch?.title ?? e.text ?? ''));

/** The inside of a row, of one event or of a group's newest one with its count and the time it covers. */
function RowBody({ event: e, words, count, time, timeTitle }: { event: ActivityEvent; words: string; count?: number; time: string; timeTitle: string }) {
  return (
    <>
      <span class="activity-icon">{e.account?.restart ? ICON.account : e.account?.agent === 'agy' || notRemoved(e) ? ICON.error : ICON[e.kind]}</span>
      <span class="project-text">
        <span class="project-name">
          {titleOf(e)}
          {e.space && <span class="dim"> [{e.space}]</span>}
          {count !== undefined && (
            <>
              <span class="activity-count" aria-hidden="true">
                ×{count}
              </span>
              <span class="visually-hidden">, {count} veces</span>
            </>
          )}
        </span>
        <span class="project-hint">
          {words}
          {multiHost.value && e.kind !== 'account' && e.kind !== 'message' ? ` · ${e.hostName}` : ''}
        </span>
        {e.account?.suggest && <SwitchButton event={e} />}
        {e.account?.restart && <RestartButton event={e} />}
      </span>
      <span class="activity-time" title={timeTitle}>
        {time}
      </span>
    </>
  );
}

/** A row's button: it opens the event's window while that one is still open. */
function WindowButton({ event: e, class: extra, close, children }: { event: ActivityEvent; class: string; close: () => void; children: ComponentChildren }) {
  const target = e.window ? findWindow(e.host, e.window) : null;
  return (
    <button
      type="button"
      class={`menu-item activity-row ${extra}`}
      disabled={!target}
      title={target ? `Abrir el ${windowNoun(target.window.panes)}` : e.kind === 'account' ? 'Cambio automático de cuenta' : e.window ? 'Ese agente o terminal ya no está abierto' : 'Ese agente o terminal no está abierto'}
      onClick={() => {
        if (!target || !e.window) return;
        close();
        openWindow(e.host, e.window, e.pane);
      }}
    >
      {children}
    </button>
  );
}

/** Equal events in one row, which opens the newest one's window; a button apart shows each of them. */
function GroupRow({ group, expanded, toggle, close }: { group: ActivityGroup; expanded: boolean; toggle: () => void; close: () => void }) {
  const newest = group.events[0];
  const words = what(group.sameText ? newest : { ...newest, worked: undefined, text: undefined });
  const label = `Los ${group.count} eventos de «${titleOf(newest)}»`;
  return (
    <li>
      <div class="activity-group">
        <WindowButton event={newest} class={rowClass(newest)} close={close}>
          <RowBody event={newest} words={words} count={group.count} time={`${timeOfDay(group.from)}–${timeOfDay(group.to)}`} timeTitle={`${fullDate(group.from)} – ${fullDate(group.to)}`} />
        </WindowButton>
        <button type="button" class="icon-btn activity-more" aria-expanded={expanded} aria-label={label} title={label} onClick={toggle}>
          <IconChevronDown />
        </button>
      </div>
      {expanded && (
        <ul class="menu">
          {group.events.map((e) => (
            <li key={e.id}>
              <WindowButton event={e} class={`activity-event ${rowClass(e)}`} close={close}>
                <span class="activity-time" title={fullDate(e.at)}>
                  {timeOfDay(e.at)}
                </span>
                <span class="project-hint">{what(e)}</span>
              </WindowButton>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

export function ActivitySheet() {
  if (sheet.value !== 'activity') return null;
  return <ActivityList close={() => (sheet.value = null)} />;
}

function ActivityList({ close }: { close: () => void }) {
  const [filter, setFilter] = useState<Filter>('all');
  // The expanded groups, by their oldest event's id: a newer equal event leaves it as it is.
  const [expanded, setExpanded] = useState<ReadonlySet<number>>(new Set());
  useEffect(() => {
    hub.seeActivity();
    return () => hub.forgetActivity();
  }, []);
  const now = clock.value;
  const list = activity.value.filter((e) => filter === 'all' || (filter === 'tasks' ? ['launch', 'agentLaunch', 'skipped', 'error', 'worktree'].includes(e.kind) : ['question', 'attention', 'done', 'message'].includes(e.kind)));
  const days: { label: string; events: ActivityEvent[] }[] = [];
  for (const e of list.slice(0, 300)) {
    const label = dayLabel(e.at, now);
    if (days[days.length - 1]?.label !== label) days.push({ label, events: [] });
    days[days.length - 1].events.push(e);
  }
  const toggle = (id: number) => {
    const next = new Set(expanded);
    if (!next.delete(id)) next.add(id);
    setExpanded(next);
  };
  return (
    <Sheet title="Actividad" subtitle="Los últimos 7 días" class="activity-sheet" onClose={close}>
      <div class="seg activity-filter" role="radiogroup" aria-label="Qué enseñar">
        {FILTERS.map(([k, label]) => (
          <button key={k} role="radio" aria-checked={filter === k} class={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>
            {label}
          </button>
        ))}
      </div>
      {!days.length && <p class="dim pad">Nada todavía.</p>}
      {days.map((day) => (
        <section key={day.label} class="activity-day">
          <h3 class="section-title">{day.label}</h3>
          <ul class="menu">
            {groupActivity(day.events, what).map((group) => {
              const e = group.events[0];
              const oldest = group.events[group.count - 1].id;
              if (group.count > 1) return <GroupRow key={oldest} group={group} expanded={expanded.has(oldest)} toggle={() => toggle(oldest)} close={close} />;
              const body = <RowBody event={e} words={what(e)} time={now - e.at < 6 * 3600_000 ? ago(e.at, now) : timeOfDay(e.at)} timeTitle={fullDate(e.at)} />;
              return (
                <li key={oldest}>
                  {/* A Gemini warning and a restart entry hold a button of their own, which cannot sit inside the row's button; a worktree's deletion has no window left to open. */}
                  {e.account?.suggest || e.account?.restart || e.kind === 'worktree' ? (
                    <div class={`menu-item activity-row ${rowClass(e)}`}>{body}</div>
                  ) : (
                    <WindowButton event={e} class={rowClass(e)} close={close}>
                      {body}
                    </WindowButton>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </Sheet>
  );
}
