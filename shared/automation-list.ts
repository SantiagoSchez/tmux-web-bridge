// What the list of the automations says: its order, the words of a row and those of each run.
// Pure, so the panel draws them and they are tested on their own. The words are the panel's, in
// Spanish; the machine's name is given by the caller, which knows what it is called now.

import { agentById } from './agents.js';
import { describeSchedule, whenText } from './schedule.js';
import type { AutomationInfo, AutomationRun } from './types.js';

const HOUR = 3_600_000;

/**
 * A one-off that has had its run since it was set to run once, whatever became of it: it is neither
 * edited nor run again.
 */
export function isFinished(a: Pick<AutomationInfo, 'schedule' | 'runs' | 'onceSince'>): boolean {
  return a.schedule.kind === 'once' && a.runs.some((run) => run.at >= (a.onceSince ?? 0));
}

/** Where an automation goes in the list: with a next run, waiting for a limit, with none, or finished. */
function group(a: AutomationInfo): number {
  if (isFinished(a)) return 3;
  if (a.nextRun !== null) return 0;
  return a.enabled && a.schedule.kind === 'limits' ? 1 : 2;
}

/**
 * The list in its order: those with a next run, the soonest on top; then those waiting for a
 * limit; then the paused ones (and those with no time to come); last the finished ones, the newest
 * on top. The rest keep the order they come in.
 */
export function sortAutomations(list: readonly AutomationInfo[]): AutomationInfo[] {
  return [...list].sort((a, b) => {
    const g = group(a);
    if (g !== group(b)) return g - group(b);
    if (g === 0) return a.nextRun! - b.nextRun!;
    return g === 3 ? b.runs[0].at - a.runs[0].at : 0;
  });
}

// ---------------------------------------------------------------- the words

const STATE: Record<AutomationRun['status'], string> = {
  launching: 'Lanzándose',
  launched: 'Lanzada',
  skipped: 'Saltada',
  error: 'Falló',
  sending: 'Mensaje en espera',
  sent: 'Mensaje entregado',
};

const said = (run: AutomationRun) => {
  const why = run.message ?? run.notice;
  return why ? `: ${why}` : '';
};

/** What became of a run, without when it was: what is said of one made just now. */
export const outcomeText = (run: AutomationRun): string => `${STATE[run.status]}${said(run)}`;

/** How a run of `a` went, in one line: its state and when, if it was by hand or late, and its reason or warning. */
export function runText(a: Pick<AutomationInfo, 'schedule'>, run: AutomationRun): string {
  const manual = run.manual ? ' (a mano)' : '';
  // Only a one-off runs late, and its schedule is when it was due.
  const late = run.late && a.schedule.kind === 'once' ? ` (tarde: tocaba el ${whenText(a.schedule.at)})` : '';
  return `${STATE[run.status]} ${whenText(run.at)}${manual}${late}${said(run)}`;
}

/** What a later run did with the window of `run`; null when it did nothing to tell. */
export function cleanupText(run: AutomationRun): string | null {
  if (run.closed) return 'Cerrada por una ejecución posterior';
  return run.kept ? `Se ha dejado abierta: ${run.kept}` : null;
}

/** Why an automation of the limits, with more than `threshold` % to be left, has not run. */
function waitText({ does, schedule, limits }: Pick<AutomationInfo, 'does' | 'schedule' | 'limits'>): string {
  if (schedule.kind !== 'limits' || !limits) return 'Espera al límite semanal';
  const { waiting, reset, left } = limits;
  if (waiting === 'away') return 'Espera a que la máquina se conecte';
  if (waiting === 'working') return does === 'message' ? 'Espera a que se entregue el mensaje anterior' : 'Espera a que termine el agente de la ejecución anterior';
  if (waiting === 'unknown') return 'No se conoce el límite de la cuenta';
  if (waiting === 'early') return `Queda un ${left} %. Podrá ejecutarse desde el ${whenText(reset! - schedule.hours * HOUR)}`;
  if (waiting === 'spent') return `Queda un ${left} %: hace falta más del ${schedule.left} %`;
  if (waiting === 'ran') return `Ya se ejecutó esta semana. El límite se reinicia el ${whenText(reset!)}`;
  return 'A punto de ejecutarse';
}

/** When it runs next, or why it has no time to. */
function nextText(a: AutomationInfo): string {
  if (isFinished(a)) return 'Terminada';
  if (!a.enabled) return 'Pausada';
  if (a.nextRun !== null) return `Próxima: ${whenText(a.nextRun)}`;
  return a.schedule.kind === 'limits' ? waitText(a) : 'No volverá a ejecutarse';
}

/** What it does and where. */
function actionText(a: AutomationInfo, hostName: string): string {
  if (a.does === 'message') return `Escribe a «${a.to.windowName}» de «${a.to.space}» en ${hostName}`;
  const worktree = a.worktree ? ` · worktree${a.base ? ` desde ${a.base}` : ''}` : '';
  return `${hostName} › ${a.target.sub ?? a.target.folder}${worktree} · ${agentById(a.agent)?.name ?? a.agent}`;
}

/** The words of a row of the list, besides the name. */
export interface AutomationRow {
  /** Its schedule. */
  when: string;
  /** Its next run, or why there is none. */
  next: string;
  /** What it does and where. */
  action: string;
  /** How its last run ended; null when it never ran. `failed` marks it apart, its text says it too. */
  last: { text: string; failed: boolean } | null;
}

/** The row of `a`, on the machine called `hostName`. */
export function rowWords(a: AutomationInfo, hostName: string): AutomationRow {
  const run = a.runs[0];
  return {
    when: describeSchedule(a.schedule),
    next: nextText(a),
    action: actionText(a, hostName),
    last: run ? { text: runText(a, run), failed: run.status === 'error' } : null,
  };
}
