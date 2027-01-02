import { useMemo, useState } from 'preact/hooks';
import { checkAgentText } from '../../../shared/agent-messages';
import { agentOf, allowsLimitsSchedule } from '../../../shared/agents';
import { describeSchedule, EVERY_HOURS, LIMITS_DEFAULT, LIMITS_HOURS, LIMITS_LEFT, limitSuggestions, nextRun, scheduleProblem, whenText } from '../../../shared/schedule';
import type { AgentRef, Automation, AutomationInfo, AutomationSchedule, HostInfo } from '../../../shared/types';
import { runWorktreeName } from '../../../shared/worktree';
import { api } from '../api';
import { panelLaunchSource } from '../panelLaunchSource';
import { automations, dialog, hosts } from '../state';
import { DayPicker } from './DayPicker';
import { launchInit, LaunchOptionFields, LaunchPlaceFields, useLaunchFields } from './LaunchFields';
import { machineLimits } from './LimitsBar';
import { Select, type SelectOption } from './Select';
import { Sheet } from './Sheet';

// The form of an automation, the only one: it launches a new agent or writes to an open one, once
// or again and again.

type Mode = AutomationSchedule['kind'];

const MODES: { value: Mode; label: string }[] = [
  { value: 'once', label: 'Una vez' },
  { value: 'days', label: 'Días y hora' },
  { value: 'every', label: 'Cada N horas' },
  { value: 'limits', label: 'Antes del reinicio semanal' },
  { value: 'cron', label: 'Cron' },
];

/** A time as a `datetime-local` field holds it, in local time. */
function fieldTime(t: number): string {
  const d = new Date(t);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** The next three times of a schedule that repeats. */
function upcoming(s: AutomationSchedule): number[] {
  const out: number[] = [];
  let from = new Date();
  for (let i = 0; i < 3; i++) {
    const n = nextRun(s, from);
    if (!n) break;
    out.push(n.getTime());
    from = n;
  }
  return out;
}

/** An open agent a message can be written to, named as the hub names it. */
function openAgents(list: readonly HostInfo[]): AgentRef[] {
  return list
    .filter((host) => host.status === 'ok')
    .flatMap((host) =>
      host.sessions.flatMap((session) =>
        session.windows.flatMap((window) =>
          window.panes.flatMap((pane) => {
            const agent = agentOf(pane);
            return agent?.messages ? [{ host: host.id, hostName: host.name, space: session.name, window: window.id, windowName: window.name, pane: pane.id, agent: agent.id, serverPid: host.serverPid ?? null }] : [];
          }),
        ),
      ),
    );
}

const isClosed = (to: AgentRef) => to.window === null || !!to.closed;

/** Whether two references are the same open agent, whatever its window is called now. */
const sameAgent = (a: AgentRef, b: AgentRef) => !isClosed(a) && a.host === b.host && a.pane === b.pane && a.serverPid === b.serverPid;

const agentKey = (to: AgentRef) => `${to.host} ${to.pane}`;
/** The value of the agent of what is edited while it is not among the open ones. */
const KEPT = 'kept';

/** Why the agent kept from what is edited is not among the open ones. */
function notOpen(to: AgentRef, list: readonly HostInfo[]): string {
  if (isClosed(to)) return 'Está cerrado: al ejecutarse se volverá a abrir.';
  return list.find((h) => h.id === to.host)?.status === 'ok' ? 'En su ventana no hay ningún agente ahora.' : 'Su máquina no está conectada ahora.';
}

/** The agent a message goes to, chosen among the open ones of every machine, or kept from what is edited. */
function MessageTarget({ to, onChange }: { to: AgentRef | undefined; onChange: (to: AgentRef) => void }) {
  const open = openAgents(hosts.value);
  const match = to && open.find((agent) => sameAgent(to, agent));
  const kept = to && !match ? to : undefined;
  const option = (ref: AgentRef, value: string): SelectOption => ({ value, label: ref.windowName, detail: `${ref.space} · ${ref.hostName}` });
  const options: SelectOption[] = [
    { value: '', label: open.length ? 'Elige un agente…' : 'No hay ningún agente abierto', disabled: true },
    ...(kept ? [option(kept, KEPT)] : []),
    ...open.map((ref) => option(ref, agentKey(ref))),
  ];
  return (
    <div class="folder-name">
      <label class="folder-name">
        <span class="dim small">Agente</span>
        <Select
          class="text-input"
          name="Agente"
          value={match ? agentKey(match) : kept ? KEPT : ''}
          options={options}
          onChange={(key) => {
            const chosen = open.find((ref) => agentKey(ref) === key) ?? kept;
            if (chosen) onChange(chosen);
          }}
        />
      </label>
      {kept && <p class="settings-state small">{notOpen(kept, hosts.value)}</p>}
    </div>
  );
}

export function AutomationForm({ from, as, close }: { from?: AutomationInfo; as?: 'edit' | 'copy' | 'resume'; close: () => void }) {
  const launched = from && from.does !== 'message' ? from : undefined;
  const f = useLaunchFields(from ? launchInit(launched ?? { name: from.name, prompt: from.prompt }) : launchInit(), panelLaunchSource);
  const [does, setDoes] = useState<'launch' | 'message'>(from?.does ?? 'launch');
  const [to, setTo] = useState(from?.does === 'message' ? from.to : undefined);

  const s = from?.schedule;
  const [mode, setMode] = useState<Mode>(s?.kind ?? 'once');
  // A copy, or a resumed one, of a time that has passed asks for a new one.
  const [at, setAt] = useState(s?.kind === 'once' && (as === 'edit' || s.at > Date.now()) ? fieldTime(s.at) : '');
  const [days, setDays] = useState(s?.kind === 'days' ? s.days : [1, 2, 3, 4, 5]);
  const [time, setTime] = useState(s?.kind === 'days' ? s.time : '18:00');
  const [every, setEvery] = useState(s?.kind === 'every' ? s.hours : 6);
  const [minute, setMinute] = useState(s?.kind === 'every' ? s.minute : 0);
  const [expr, setExpr] = useState(s?.kind === 'cron' ? s.expr : '0 18 * * 1-5');
  const [hours, setHours] = useState(String(s?.kind === 'limits' ? s.hours : LIMITS_DEFAULT.hours));
  const [left, setLeft] = useState(String(s?.kind === 'limits' ? s.left : LIMITS_DEFAULT.left));
  // On in a new one; what is stored without it has it off.
  const [closeEarlier, setCloseEarlier] = useState(launched ? launched.closeEarlier === true : true);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);

  const launches = does === 'launch';
  const limitsAllowed = allowsLimitsSchedule(launches ? f.agent : (to?.agent ?? 'claude'));
  const shown: Mode = mode === 'limits' && !limitsAllowed ? 'days' : mode;
  const schedule: AutomationSchedule =
    shown === 'once'
      ? { kind: 'once', at: at ? new Date(at).getTime() : NaN }
      : shown === 'days'
        ? { kind: 'days', days, time }
        : shown === 'every'
          ? { kind: 'every', hours: every, minute }
          : shown === 'limits'
            ? { kind: 'limits', hours: Number(hours), left: Number(left) }
            : { kind: 'cron', expr };
  const problem = scheduleProblem(schedule, new Date());
  const next = useMemo(() => (problem || schedule.kind === 'once' || schedule.kind === 'limits' ? [] : upcoming(schedule)), [JSON.stringify(schedule)]);
  const repeats = shown !== 'once';

  const text = f.prompt.trim();
  const textProblem = !launches && text ? checkAgentText(text) : null;
  const ready = !problem && (launches ? !!f.value : !!f.name.trim() && !!to && !!text && !textProblem);

  const reset = machineLimits(launches ? f.hostId : (to?.host ?? ''));
  const resetMs = (seconds: number | undefined) => (seconds ? seconds * 1000 : null);
  const suggestions = shown === 'once' ? limitSuggestions(Date.now(), resetMs(reset?.five?.resetsAt), resetMs(reset?.seven?.resetsAt)) : [];

  const body = (): Automation => {
    // As the hub keeps it now: since the form opened it may have been paused, or its agent renamed.
    const stored = automations.peek()?.find((a) => a.id === from?.id) ?? from;
    const common = { id: as === 'edit' || as === 'resume' ? from!.id : undefined, enabled: as === 'edit' ? stored!.enabled : true, schedule };
    if (launches) {
      return { ...common, ...f.value!, does: 'launch', closeEarlier: repeats && closeEarlier ? true : undefined } as Automation;
    }
    const target = stored?.does === 'message' && from?.does === 'message' && to === from.to ? stored.to : to!;
    return { ...common, name: f.name.trim(), does: 'message', host: target.host, to: target, prompt: text } as Automation;
  };

  const submit = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setRefused(null);
    const mine = dialog.peek();
    try {
      await api('/api/automations', body());
      // Closed meanwhile, there may be another dialog open.
      if (dialog.peek() === mine) close();
    } catch (err) {
      setRefused((err as Error).message);
      setBusy(false);
    }
  };

  const number = (value: string, onChange: (v: string) => void, label: string, range: { min: number; max: number }) => (
    <input class="text-input auto-small" type="number" inputMode="numeric" min={range.min} max={range.max} value={value} aria-label={label} onInput={(e) => onChange(e.currentTarget.value)} />
  );

  return (
    <Sheet title={as === 'edit' || as === 'resume' ? 'Editar automatización' : 'Nueva automatización'} onClose={close}>
      <form
        class="folder-picker"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label class="folder-name">
          <span class="dim small">Nombre</span>
          <input class="text-input" maxLength={60} value={f.name} placeholder="p. ej. Dependencias nocturnas" onInput={(e) => f.setName(e.currentTarget.value)} />
        </label>
        <div class="folder-name">
          <span class="dim small">Qué hace</span>
          <div class="seg auto-does" role="radiogroup" aria-label="Qué hace">
            {(
              [
                ['launch', 'Lanzar un agente nuevo'],
                ['message', 'Escribir a un agente abierto'],
              ] as const
            ).map(([k, label]) => (
              <button key={k} type="button" role="radio" aria-checked={does === k} class={does === k ? 'on' : ''} onClick={() => setDoes(k)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        {launches ? <LaunchPlaceFields f={f} /> : <MessageTarget to={to} onChange={setTo} />}
        <label class="folder-name">
          <span class="dim small">{launches ? 'Prompt' : 'Mensaje'}</span>
          <textarea class="text-input" rows={4} value={f.prompt} onInput={(e) => f.setPrompt(e.currentTarget.value)} />
        </label>
        {textProblem && <p class="settings-state small">{textProblem}</p>}

        <label class="folder-name">
          <span class="dim small">Cuándo</span>
          <Select class="text-input" name="Cuándo" value={shown} options={MODES.filter((m) => limitsAllowed || m.value !== 'limits')} onChange={(v) => setMode(v as Mode)} />
        </label>
        {mode !== shown && <p class="settings-state small">La programación antes del reinicio semanal vale solo con Claude Code.</p>}
        {shown === 'once' && (
          <>
            <input class="text-input" type="datetime-local" aria-label="Fecha y hora" min={fieldTime(Date.now())} value={at} onInput={(e) => setAt(e.currentTarget.value)} />
            {suggestions.length > 0 && (
              <div class="auto-chips" role="group" aria-label="Horas sugeridas por los límites de la cuenta">
                {suggestions.map((chip) => (
                  <button key={chip.label} type="button" class={`auto-chip ${at === fieldTime(chip.at) ? 'on' : ''}`} aria-pressed={at === fieldTime(chip.at)} onClick={() => setAt(fieldTime(chip.at))}>
                    {chip.label}
                    <span class="dim">{whenText(chip.at)}</span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
        {shown === 'days' && (
          <div class="auto-days">
            <DayPicker days={days} label="Días" onChange={setDays} />
            <input class="text-input auto-time" type="time" value={time} aria-label="Hora" onInput={(e) => setTime(e.currentTarget.value)} />
          </div>
        )}
        {shown === 'every' && (
          <div class="auto-days">
            <span>Cada</span>
            <Select class="text-input auto-small" name="Horas" value={String(every)} options={EVERY_HOURS.map((h) => ({ value: String(h), label: `${h} h` }))} onChange={(v) => setEvery(Number(v))} />
            <span>en el minuto</span>
            <input class="text-input auto-small" type="number" inputMode="numeric" min={0} max={59} value={minute} aria-label="Minuto" onInput={(e) => setMinute(Number(e.currentTarget.value))} />
          </div>
        )}
        {shown === 'limits' && (
          <div class="auto-days">
            {number(hours, setHours, 'Horas antes del reinicio', LIMITS_HOURS)}
            <span>h antes, si queda más del</span>
            {number(left, setLeft, 'Porcentaje que debe quedar', LIMITS_LEFT)}
            <span>%</span>
          </div>
        )}
        {shown === 'cron' && (
          <label class="folder-name">
            <input class="text-input mono" value={expr} aria-label="Expresión cron" spellcheck={false} autocapitalize="off" onInput={(e) => setExpr(e.currentTarget.value)} />
            <span class="dim small">minuto · hora · día del mes · mes · día de la semana (0 o 7 es domingo)</span>
          </label>
        )}
        <p class="small" aria-live="polite">
          {shown === 'once' && !at ? (
            <span class="dim">Elige la fecha y la hora.</span>
          ) : problem ? (
            <span class="settings-state">{problem}</span>
          ) : schedule.kind === 'once' ? (
            `Se ejecutará el ${whenText(schedule.at)}.`
          ) : schedule.kind === 'limits' ? (
            `Se ejecutará ${describeSchedule(schedule)}.`
          ) : next.length ? (
            `Próximas: ${next.map(whenText).join(' · ')}`
          ) : (
            'Ese cron no se cumple nunca.'
          )}
        </p>

        {launches && (
          <LaunchOptionFields f={f} worktreeLabel={`${repeats ? 'Cada ejecución en un worktree nuevo' : 'En un worktree nuevo'}${f.name.trim() ? ` (${runWorktreeName(f.name.trim(), new Date())})` : ''}`} />
        )}
        {launches && repeats && (
          <div class="auto-close">
            <div>
              <span>Cerrar las ejecuciones anteriores</span>
              <p class="dim small">Al lanzar una nueva, cierra las ventanas de las anteriores que ya viste y no esperan nada de ti. Un worktree solo se borra si no se pierde nada.</p>
            </div>
            <button type="button" class={`switch ${closeEarlier ? 'on' : ''}`} role="switch" aria-checked={closeEarlier} aria-label="Cerrar las ejecuciones anteriores" onClick={() => setCloseEarlier(!closeEarlier)} />
          </div>
        )}
        {refused && (
          <p role="alert" class="settings-state small">
            {refused}
          </p>
        )}
        <div class="sheet-actions">
          <button type="button" class="btn" onClick={close}>
            Cancelar
          </button>
          <button type="submit" class="btn btn-primary" disabled={!ready || busy}>
            Guardar
          </button>
        </div>
      </form>
    </Sheet>
  );
}
