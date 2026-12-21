import { useState } from 'preact/hooks';
import type { ActivityAccount, ActivityEvent, ActivityMessage, UsageLimit } from '../../../shared/types';
import { restartGeminiAgy, useGeminiAccount } from '../geminiAccounts';
import { openWindow } from '../router';
import { activity, findWindow, geminiInfo, hosts, multiHost, sheet } from '../state';
import { ago, clock, duration } from '../time';
import { Sheet } from './Sheet';

// «Actividad»: what happened on every machine in the last days, newest first. A row
// whose window is still open opens it.

const ICON: Record<ActivityEvent['kind'], string> = { question: '🙋', attention: '💬', done: '✅', launch: '▶', skipped: '⏭', error: '⚠', account: '🔄', message: '📨' };
const LIMIT: Record<UsageLimit, string> = { fiveHour: 'límite de 5 h', sevenDay: 'límite semanal' };
const GEMINI_LIMIT: Record<UsageLimit, string> = { fiveHour: 'límite de Gemini de 5 h', sevenDay: 'límite semanal de Gemini' };
const SOURCE: Record<NonNullable<ActivityEvent['source']>, string> = { trello: 'desde Trello', extension: 'desde la extensión de twb', automation: 'por una automatización', scheduled: 'por un mensaje programado', panel: 'desde el panel', board: 'desde el tablero de tareas' };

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
  }
}

const OUTCOME: Record<ActivityMessage['outcome'], string> = { delivered: 'entregado', rejected: 'rechazado', expired: 'caducado sin entregar', failed: 'sin entregar: el destino ya no estaba' };

/** An agent's message that reached its end: who sent it and what became of it. */
function messageText(m: ActivityMessage): string {
  const from = `«${m.from.windowName}» [${m.from.space}]${multiHost.value ? ` de ${m.from.hostName}` : ''}`;
  const by = m.outcome === 'delivered' && m.by === 'rule' ? ' (permitido siempre)' : '';
  return `Mensaje de ${from} ${OUTCOME[m.outcome]}${by}`;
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

/** The row's class: an automatic switch that failed reads like an error, one with no target like a skip. */
function rowClass(e: ActivityEvent): string {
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

export function ActivitySheet() {
  if (sheet.value !== 'activity') return null;
  return <ActivityList close={() => (sheet.value = null)} />;
}

function ActivityList({ close }: { close: () => void }) {
  const [filter, setFilter] = useState<Filter>('all');
  const now = clock.value;
  const list = activity.value.filter((e) => filter === 'all' || (filter === 'tasks' ? ['launch', 'skipped', 'error'].includes(e.kind) : ['question', 'attention', 'done', 'message'].includes(e.kind)));
  const groups: { label: string; events: ActivityEvent[] }[] = [];
  for (const e of list.slice(0, 300)) {
    const label = dayLabel(e.at, now);
    if (groups[groups.length - 1]?.label !== label) groups.push({ label, events: [] });
    groups[groups.length - 1].events.push(e);
  }
  return (
    <Sheet title="Actividad" subtitle="Los últimos 7 días" class="activity-sheet" onClose={close}>
      <div class="seg activity-filter" role="radiogroup" aria-label="Qué enseñar">
        {FILTERS.map(([k, label]) => (
          <button key={k} role="radio" aria-checked={filter === k} class={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>
            {label}
          </button>
        ))}
      </div>
      {!groups.length && <p class="dim pad">Nada todavía.</p>}
      {groups.map((g) => (
        <section key={g.label} class="activity-day">
          <h3 class="section-title">{g.label}</h3>
          <ul class="menu">
            {g.events.map((e) => {
              const target = e.window ? findWindow(e.host, e.window) : null;
              const title = e.kind === 'account' ? e.hostName : (e.windowName ?? e.text ?? '');
              const content = (
                <>
                  <span class="activity-icon">{e.account?.restart ? ICON.account : e.account?.agent === 'agy' ? '⚠' : ICON[e.kind]}</span>
                  <span class="project-text">
                    <span class="project-name">
                      {title}
                      {e.space && <span class="dim"> [{e.space}]</span>}
                    </span>
                    <span class="project-hint">
                      {what(e)}
                      {multiHost.value && e.kind !== 'account' ? ` · ${e.hostName}` : ''}
                    </span>
                    {e.account?.suggest && <SwitchButton event={e} />}
                    {e.account?.restart && <RestartButton event={e} />}
                  </span>
                  <span class="activity-time" title={new Date(e.at).toLocaleString('es-ES')}>
                    {now - e.at < 6 * 3600_000 ? ago(e.at, now) : new Date(e.at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </>
              );
              // A Gemini warning and a restart entry hold a button of their own, which cannot sit inside the row's button.
              if (e.account?.suggest || e.account?.restart)
                return (
                  <li key={e.id}>
                    <div class={`menu-item activity-row ${rowClass(e)}`}>{content}</div>
                  </li>
                );
              return (
                <li key={e.id}>
                  <button
                    class={`menu-item activity-row ${rowClass(e)}`}
                    disabled={!target}
                    title={target ? 'Abrir la ventana' : e.kind === 'account' ? 'Cambio automático de cuenta' : 'Esa ventana ya no está abierta'}
                    onClick={() => {
                      if (!target || !e.window) return;
                      close();
                      openWindow(e.host, e.window, e.pane);
                    }}
                  >
                    {content}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </Sheet>
  );
}
