import { signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { AgentId } from '../../../shared/agents';
import type { ClaudeAccount, CopilotAccount, PaneState, UsageSample, UsageWindow } from '../../../shared/types';
import { copilotMeters, copilotPlanName } from '../../../shared/copilot';
import { accountReadings, claudeAccountPane, currentGeminiAccount, geminiBucketRunsOutAt, geminiMeters, geminiReadings, limitLevel, runsOutAt, shownUse, statuslineLimits, type GeminiReading } from '../../../shared/limits';
import { accountMenu, addAccount, mislabelledWarning, spareLabel, useAccount } from '../accounts';
import { geminiAccountMenu, pendingTexts, useGeminiAccount } from '../geminiAccounts';
import { openWindow, route } from '../router';
import { accountsInfo, copilotInfo, dialog, findWindow, geminiInfo, hosts, STATE_LABEL, usageSamples, type PaneRef } from '../state';
import { Mascot } from './Mascot';

/** "2d23h", "3h37m", "45m": time left until a reset, like the Claude Code statusline. */
function left(seconds: number): string {
  if (seconds <= 0) return '—';
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d${h}h`;
  if (h > 0) return `${h}h${m}m`;
  return `${m}m`;
}

function when(epoch: number): string {
  const d = new Date(epoch * 1000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** The percentage a meter shows: 0 once its window restarted; with `over`, it may go past 100. */
function meterValue(pct: number, resetsAt: number, now: number, over: boolean): number {
  if (!over) return shownUse({ pct, resetsAt }, now);
  return resetsAt > 0 && resetsAt <= now ? 0 : Math.max(0, Math.round(pct));
}

type Tip = { key: string; anchor: DOMRect };

/** The meter whose forecast is open, if any: one at a time, for every row. */
const tip = signal<Tip | null>(null);

/**
 * One limit: its label, its bar, the time left until its reset and, if it would
 * run out before then, a ⚠. Only then is it a button: a tap opens the forecast
 * in a tooltip, so its text does not take room from the reset on a phone.
 */
function Meter({ id, label, name, pct, resetsAt, now, runsOut, over = false }: { id: string; label: ComponentChildren; name?: string; pct: number; resetsAt: number; now: number; runsOut: number | null; over?: boolean }) {
  // A named meter (a Gemini bucket, a Copilot account's month) is compact, its date only in its tooltip (see .limit-gemini).
  const named = name !== undefined;
  const reset = resetsAt > 0 && resetsAt <= now; // the window already restarted since it was read
  const value = meterValue(pct, resetsAt, now, over);
  const level = limitLevel(value);
  const open = tip.value?.key === id;
  const content = (
    <>
      <span class="limit-label">{label}</span>
      <span class={`limit-bar ${level}`} role="meter" aria-valuemin={0} aria-valuemax={Math.max(100, value)} aria-valuenow={value} aria-label={`Uso ${name ?? id.split('|').pop()}`}>
        <span class="limit-fill" style={{ width: `${Math.min(value, 100)}%` }} />
        <span class="limit-pct">{value}%</span>
      </span>
      <span class="limit-left">
        {reset ? named ? (
          <>
            <span class="limit-reset-long">reiniciado</span>
            <span class="limit-reset-short" aria-hidden="true">
              ↺
            </span>
            <span class="visually-hidden limit-reset-hidden">reiniciado</span>
          </>
        ) : (
          'reiniciado'
        ) : (
          left(resetsAt - now)
        )}
        {!reset && resetsAt > 0 && <span class="limit-when"> ({when(resetsAt)})</span>}
      </span>
    </>
  );
  // A named meter says its whole name and when it starts over on hover.
  const title = name ? `${name}${resetsAt > 0 ? (reset ? ' · reiniciado' : ` · se reinicia en ${left(resetsAt - now)} (${when(resetsAt)})`) : ''}` : undefined;
  if (!runsOut)
    return (
      <div class={`limit ${named ? 'limit-gemini' : ''} ${reset ? 'reset' : ''}`} title={title}>
        {content}
      </div>
    );
  const toggle = (e: MouseEvent) => {
    tip.value = open ? null : { key: id, anchor: (e.currentTarget as HTMLElement).getBoundingClientRect() };
  };
  return (
    <>
      <button type="button" class={`limit ${named ? 'limit-gemini' : ''} warn ${open ? 'open' : ''}`} title={title} aria-expanded={open} onClick={toggle}>
        {content}
        <span class="limit-eta" aria-label="Llegarás al 100% antes del reinicio">
          ⚠
        </span>
      </button>
      {open && (
        <LimitTip anchor={tip.value!.anchor}>
          ⚠ Al ritmo actual llegas al 100% en {left(runsOut - now)} <span class="limit-when">({when(runsOut)})</span>, antes del reinicio
        </LimitTip>
      )}
    </>
  );
}

/**
 * A meter's forecast, under it and inside the screen. Fixed rather than
 * absolute: the strip cuts (or, on phones, scrolls) what overflows it. It closes
 * with a tap elsewhere, Escape, or when anything scrolls or resizes.
 */
function LimitTip({ anchor, children }: { anchor: DOMRect; children: ComponentChildren }) {
  const ref = useRef<HTMLDivElement>(null);
  const [x, setX] = useState<number | null>(null);
  useLayoutEffect(() => {
    const w = ref.current!.offsetWidth;
    const center = anchor.left + anchor.width / 2;
    setX(Math.max(8, Math.min(innerWidth - 8 - w, center - w / 2)));
  }, [anchor]);
  useEffect(() => {
    const close = () => (tip.value = null);
    const down = (e: PointerEvent) => {
      const t = e.target as Element;
      if (!ref.current?.contains(t) && !t.closest?.('.limit')) close();
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    addEventListener('pointerdown', down, true);
    addEventListener('keydown', key);
    addEventListener('scroll', close, true);
    addEventListener('resize', close);
    return () => {
      removeEventListener('pointerdown', down, true);
      removeEventListener('keydown', key);
      removeEventListener('scroll', close, true);
      removeEventListener('resize', close);
    };
  }, []);
  return (
    <div ref={ref} class="limit-tip" role="tooltip" style={{ top: `${anchor.bottom + 6}px`, left: `${x ?? anchor.left}px`, visibility: x === null ? 'hidden' : undefined }}>
      {children}
    </div>
  );
}

const SUMMARY: { state: PaneState; icon: string }[] = [
  { state: 'question', icon: '🙋' },
  { state: 'attention', icon: '💬' },
  { state: 'done', icon: '✅' },
  { state: 'busy', icon: '🔨' },
];

type Group = { state: PaneState; icon: string; panes: PaneRef[] };

/** Panes of every machine by state, in list order; only the states with any. */
function groups(): Group[] {
  const by = new Map<PaneState, PaneRef[]>();
  for (const host of hosts.value) {
    if (host.status !== 'ok') continue;
    for (const session of [...host.sessions].sort((a, b) => (a.num ?? 99) - (b.num ?? 99)))
      for (const window of session.windows)
        for (const pane of window.panes) if (pane.state) by.set(pane.state, [...(by.get(pane.state) ?? []), { host, session, window, pane }]);
  }
  return SUMMARY.filter((s) => by.has(s.state)).map((s) => ({ ...s, panes: by.get(s.state)! }));
}

/** The agents of every machine at a glance; a tap goes to the next pane in that state. */
function Summary({ groups }: { groups: Group[] }) {
  const next = (list: PaneRef[]) => {
    const r = route.value;
    const here = list.findIndex(
      (p) => r.name === 'window' && p.host.id === r.host && p.window.id === r.window && (r.pane ? p.pane.id === r.pane : p.pane.active),
    );
    const p = list[(here + 1) % list.length];
    openWindow(p.host.id, p.window.id, p.pane.id);
  };
  return (
    <div class="summary">
      {groups.map(({ state, icon, panes }) => (
        <button key={state} class="summary-item" title={`${STATE_LABEL[state]}: ${panes.length} · ir al siguiente`} onClick={() => next(panes)}>
          {icon}
          <span>{panes.length}</span>
        </button>
      ))}
    </div>
  );
}

/** A Claude Code row of the strip: an account the hub keeps, or one only a statusline knows of. */
interface Row {
  key: string;
  label: string;
  email?: string;
  acc?: ClaudeAccount;
  five?: UsageWindow;
  seven?: UsageWindow;
  models: (UsageWindow & { name: string })[];
  /** When its 5h/7d were read (epoch seconds), 0 if never. */
  readAt: number;
}

/** The hub's accounts, each with the freshest of its two readings (accountReadings of shared/limits.ts), then the accounts only a statusline knows. */
function rows(): Row[] {
  const live = statuslineLimits(hosts.value);
  const list = accountsInfo.value?.list ?? [];
  const out: Row[] = accountReadings(list, hosts.value).map(({ acc, five, seven, readAt }) => ({
    key: acc.id,
    label: acc.alias,
    email: acc.email,
    acc,
    five,
    seven,
    models: acc.usage?.models ?? [],
    readAt,
  }));
  const known = new Set(list.map((a) => a.email));
  for (const [email, l] of live) {
    if (known.has(email)) continue;
    out.push({ key: `sl:${email}`, label: email ? email.split('@')[0] : '—', email: email || undefined, five: l.fiveHour, seven: l.sevenDay, models: [], readAt: l.updatedAt });
  }
  return out.sort((a, b) => Number(!a.acc) - Number(!b.acc) || a.label.localeCompare(b.label));
}

/**
 * The 5-hour and weekly limits of the account a machine uses, as freshly as the panel knows
 * them: the only account whose login is active on it (the test currentRow() makes). None when
 * the hub knows no account of it, or two claim it.
 */
export function machineLimits(hostId: string): { five?: UsageWindow; seven?: UsageWindow } | undefined {
  const onHost = rows().filter((r) => r.acc?.activeOn.includes(hostId));
  if (onHost.length !== 1) return undefined;
  return { five: onHost[0].five, seven: onHost[0].seven };
}

/** The machine, the agent and the account of the agent in the pane open in the app (its active one if none is picked), if any. */
function openPane(): { host: string; agent: AgentId | null; account?: string } | undefined {
  const r = route.value;
  if (r.name !== 'window') return undefined;
  const panes = findWindow(r.host, r.window)?.window.panes ?? [];
  const pane = panes.find((p) => (r.pane ? p.id === r.pane : p.active));
  return { host: r.host, agent: pane?.agent ?? null, account: pane?.state && pane.state !== 'ssh' ? pane.account : undefined };
}

/** The machine of the open window when its pane runs Claude Code or no agent: where «Usar aquí» switches a Claude account, as the strip's rows decide. */
export function openClaudeHost(): string | undefined {
  return claudeAccountPane(openPane())?.host;
}

/** The machine of the open window when its pane runs agy: where «Usar aquí» switches a Gemini account. */
export function openAgyHost(): string | undefined {
  const pane = openPane();
  return pane?.agent === 'agy' ? pane.host : undefined;
}

/**
 * The row of the account the open window's machine uses. Its login says it: it changes
 * the moment a switch lands, while a Claude's statusline keeps the old email until
 * its next message, and an email shared by two accounts (a personal and a Team one)
 * cannot tell them apart. The statusline's email only counts on a machine the hub
 * knows no account of.
 */
function currentRow(list: Row[], pane: { host: string; account?: string } | undefined): string | undefined {
  if (!pane) return undefined;
  const onHost = list.filter((r) => r.acc?.activeOn.includes(pane.host));
  if (onHost.length === 1) return onHost[0].key;
  const byEmail = pane.account ? list.filter((r) => r.email === pane.account) : [];
  return byEmail.length === 1 ? byEmail[0].key : undefined;
}

function hostNames(ids: string[]): string {
  return ids.map((id) => hosts.value.find((h) => h.id === id)?.name ?? id).join(' · ');
}

/** A model's weekly limit: its name whole on a big screen, its initial on a phone. */
function modelLabel(name: string) {
  return (
    <>
      {name.slice(0, 1)}
      <span class="limit-label-rest">{name.slice(1)}</span>
    </>
  );
}

/**
 * One Claude Code account's row: its name (a tap opens its menu), its meters, where it is in use
 * and, with a window open on a machine that uses another one, «Usar aquí».
 */
function AccountRow({ row, samples, now, dim, here }: { row: Row; samples: UsageSample[]; now: number; dim?: boolean; here?: string }) {
  const { acc, email } = row;
  const mine = samples.filter((s) => s.account === email);
  const age = row.readAt ? left(now - row.readAt) : null;
  const switching = accountsInfo.value?.switching ?? [];
  const mislabelled = acc ? mislabelledWarning(acc) : undefined;
  const title = [
    acc ? `${acc.alias} · ${acc.email}` : email,
    acc?.plan,
    acc?.org && acc.plan === 'Team' ? acc.org : undefined,
    age ? `leídos hace ${age === '—' ? 'un momento' : age}` : 'sin lecturas todavía',
    acc && spareLabel(acc.spare),
    acc?.usageError,
    mislabelled && `⚠ ${mislabelled}`,
  ]
    .filter(Boolean)
    .join(' · ');
  const open = () => (acc ? accountMenu(acc, here) : addAccount());
  const canUse = acc && here && !acc.activeOn.includes(here) && !acc.needsLogin;
  const busy = here !== undefined && switching.includes(here);
  const use = () => void useAccount(here!, acc!);
  // Outside the button, which cuts its text: on a phone the count stays in view.
  const spare = acc ? spareLabel(acc.spare) : undefined;
  return (
    <div class={`limit-row ${dim === false ? 'current' : dim ? 'dim' : ''}`}>
      <span class="limit-account-cell">
        <Mascot agent="claude" state="rest" />
        <button type="button" class="limit-account" title={title} onClick={open}>
          {row.label}
          {acc?.plan && <span class="limit-plan"> {acc.plan}</span>}
          {(acc?.needsLogin || (acc?.usageError && !acc.usage) || mislabelled) && <span class="limit-warn"> ⚠</span>}
        </button>
        {spare && (
          <span class="limit-spare" title={spare}>
            <span aria-hidden="true">·{acc!.spare}</span>
            <span class="visually-hidden">{spare}</span>
          </span>
        )}
      </span>
      {row.five ? (
        <Meter id={`${row.key}|5h`} label="5h" pct={row.five.pct} resetsAt={row.five.resetsAt} now={now} runsOut={runsOutAt(mine, 'five', row.five.pct, row.five.resetsAt, now)} />
      ) : (
        <span />
      )}
      {row.seven ? (
        <Meter id={`${row.key}|7d`} label="7d" pct={row.seven.pct} resetsAt={row.seven.resetsAt} now={now} runsOut={runsOutAt(mine, 'seven', row.seven.pct, row.seven.resetsAt, now)} />
      ) : (
        <span />
      )}
      <span class="limit-models">
        {row.models.map((m) => (
          <Meter key={m.name} id={`${row.key}|${m.name}`} label={modelLabel(m.name)} pct={m.pct} resetsAt={m.resetsAt} now={now} runsOut={null} />
        ))}
      </span>
      <span class="limit-actions">
        {acc && acc.activeOn.length > 0 && (
          <span class="limit-active" title={`En uso en ${hostNames(acc.activeOn)}`}>
            ●<span class="limit-active-hosts"> {hostNames(acc.activeOn)}</span>
          </span>
        )}
        {canUse && (
          <button type="button" class="limit-use" disabled={busy} onClick={use}>
            Usar aquí
          </button>
        )}
      </span>
    </div>
  );
}

/** A Gemini bucket's visible name: its label on a big screen, its short form where it does not fit (the stylesheet picks). */
function bucketLabel({ label, short }: { label: string; short: string }) {
  return (
    <>
      <span class="limit-label-short">{short}</span>
      <span class="limit-label-long">{label}</span>
    </>
  );
}

/** The Gemini accounts the hub keeps, by alias as the status route lists them, each with the freshest of its readings (geminiReadings of shared/limits.ts). */
function geminiRows(): GeminiReading[] {
  return geminiReadings(geminiInfo.value?.accounts ?? [], hosts.value).sort((a, b) => a.acc.alias.localeCompare(b.acc.alias));
}

/**
 * One Gemini account's row: its name (a tap opens its menu), its four buckets («5h», «7d», «Claude y GPT 5h»,
 * «Claude y GPT 7d»; «Gemini 5h» and the like in the tooltip), where it is in use and, with an agy window
 * open on a machine that uses another account, «Usar aquí».
 */
function GeminiAccountRow({ reading, samples, now, dim, here }: { reading: GeminiReading; samples: UsageSample[]; now: number; dim?: boolean; here?: string }) {
  const { acc } = reading;
  const mine = samples.filter((s) => s.account === acc.id);
  const age = reading.readAt ? left(now - reading.readAt) : null;
  const pending = pendingTexts(acc).map((p) => p.text);
  const title = [acc.alias === acc.email ? acc.email : `${acc.alias} · ${acc.email}`, acc.plan, age ? `leídos hace ${age === '—' ? 'un momento' : age}` : 'sin lecturas todavía', acc.usageError, ...pending.map((t) => `⏳ ${t}`)].filter(Boolean).join(' · ');
  const canUse = here && !acc.activeOn.includes(here) && !acc.needsLogin;
  const hostBusy = here !== undefined && hosts.value.find((h) => h.id === here)?.status !== 'ok';
  const meters = geminiMeters(reading.buckets, now).map((m) => {
    const id = `${acc.id}|${m.key}`;
    const bucket = reading.buckets[m.key];
    if (m.use === undefined || !bucket)
      return (
        <div key={m.key} class="limit limit-gemini unread" title={`${m.name} · sin lectura`}>
          <span class="limit-label">{bucketLabel(m)}</span>
          <span class="limit-bar" role="meter" aria-label={`Uso ${m.name}: sin lectura`}>
            <span class="limit-pct">—</span>
          </span>
        </div>
      );
    return (
      <Meter key={m.key} id={id} label={bucketLabel(m)} name={m.name} pct={bucket.used} resetsAt={bucket.reset} now={now} runsOut={geminiBucketRunsOutAt(mine, m.key, m.use, bucket.reset, now)} />
    );
  });
  return (
    <div class={`limit-row gemini-row ${dim === false ? 'current' : dim ? 'dim' : ''}`}>
      <span class="limit-account-cell">
        <Mascot agent="agy" state="rest" />
        <button type="button" class="limit-account" title={title} onClick={() => geminiAccountMenu(acc, here)}>
          {acc.alias}
          {acc.plan && <span class="limit-plan"> {acc.plan}</span>}
          {(acc.needsLogin || (acc.usageError && !reading.readAt)) && <span class="limit-warn"> ⚠</span>}
        </button>
      </span>
      {meters.slice(0, 1)}
      {meters.slice(1, 2)}
      <span class="limit-models">{meters.slice(2)}</span>
      <span class="limit-actions">
        {acc.activeOn.length > 0 && (
          <span class="limit-active" title={`En uso en ${hostNames(acc.activeOn)}${pending.length ? ` · ${pending.join(' · ')}` : ''}`}>
            ●<span class="limit-active-hosts"> {hostNames(acc.activeOn)}</span>
            {pending.length > 0 && <span aria-label="Cambio pendiente"> ⏳</span>}
          </span>
        )}
        {canUse && (
          <button type="button" class="limit-use" disabled={hostBusy} onClick={() => void useGeminiAccount(here!, acc)}>
            Usar aquí
          </button>
        )}
      </span>
    </div>
  );
}

/** How long ago a Copilot account was read, as its row and its menu say it; null if never. */
function copilotReadAgo(acc: CopilotAccount, now: number): string | null {
  if (!acc.readAt) return null;
  const age = left(now - Math.floor(acc.readAt / 1000));
  return `hace ${age === '—' ? 'un momento' : age}`;
}

/** A line of a Copilot account's menu. */
function copilotFact(label: string, value: string) {
  return (
    <div key={label} class="account-hosts">
      <span class="account-hosts-label">{label}</span>
      <span>{value}</span>
    </div>
  );
}

/**
 * A Copilot account's menu: what its row and its tooltips say, in full, for a touch screen too. Its percentages are
 * the row's: once the month's reset passes they are 0, and the amounts read are named as those from before it.
 * It has no action: the panel switches no Copilot account.
 */
function copilotAccountMenu(acc: CopilotAccount, now: number): void {
  const { usage } = acc;
  const facts: [label: string, value: string][] = [];
  if (!usage) facts.push(['Uso', 'sin lecturas todavía']);
  else {
    const reset = usage.resetsAt > 0 && usage.resetsAt <= now;
    const meters = copilotMeters(usage);
    if (!meters.length) facts.push(['Créditos incluidos del mes', usage.unlimited ? 'sin límite' : 'el plan no incluye ninguno']);
    for (const m of meters) {
      const value = meterValue(m.pct, usage.resetsAt, now, m.key === 'included');
      facts.push([m.name, reset ? `${value}% (antes del reinicio: ${m.detail})` : `${m.detail} (${value}%)`]);
    }
    if (usage.resetsAt > 0) facts.push(reset ? ['Se reinició', when(usage.resetsAt)] : ['Se reinicia', `en ${left(usage.resetsAt - now)} (${when(usage.resetsAt)})`]);
  }
  const ago = copilotReadAgo(acc, now);
  const top = (
    <>
      {acc.usageError && <p class="account-warning">⚠ La última lectura falló: {acc.usageError}</p>}
      {facts.map(([label, value]) => copilotFact(label, value))}
      <div class="account-hosts">
        <span class="account-hosts-label">{acc.activeOn.length ? 'En uso en' : 'Sin usar en ninguna máquina'}</span>
        {acc.activeOn.map((id) => (
          <span key={id} class="pill">
            {hostNames([id])}
          </span>
        ))}
      </div>
      {ago && copilotFact('Leído', ago)}
    </>
  );
  const plan = copilotPlanName(usage?.plan);
  dialog.value = { kind: 'menu', title: acc.login, subtitle: `GitHub Copilot${plan ? ` · ${plan}` : ''}`, top, items: [] };
}

/**
 * One GitHub Copilot account's row: its login and plan (a tap opens its menu), the included credits of the month
 * («Mes», past 100 % once they are spent) and the additional usage over the owner's budget («Extra»), both until
 * the month's reset, with the credits and dollars in their tooltips, and where it is in use.
 */
function CopilotAccountRow({ acc, now }: { acc: CopilotAccount; now: number }) {
  const plan = copilotPlanName(acc.usage?.plan);
  const ago = copilotReadAgo(acc, now);
  const title = [`GitHub Copilot · ${acc.login}`, plan, ago ? `leído ${ago}` : 'sin lecturas todavía', acc.usageError].filter(Boolean).join(' · ');
  const meters = acc.usage ? copilotMeters(acc.usage) : [];
  const shown = meters.map((m) => (
    <Meter key={m.key} id={`${acc.id}|${m.key}`} label={m.label} name={`${m.name}: ${m.detail}`} pct={m.pct} resetsAt={acc.usage!.resetsAt} now={now} runsOut={null} over={m.key === 'included'} />
  ));
  const open = () => copilotAccountMenu(acc, now);
  return (
    <div class="limit-row copilot-row">
      <span class="limit-account-cell">
        <Mascot agent="copilot" state="rest" />
        <button type="button" class="limit-account" title={title} onClick={open}>
          {acc.login}
          {plan && <span class="limit-plan"> {plan}</span>}
        </button>
        {/* Beside the name, whose box cuts its text on a phone. */}
        {acc.usageError && (
          <button type="button" class="limit-warn" title={acc.usageError} onClick={open}>
            <span aria-hidden="true">⚠</span>
            <span class="visually-hidden">{acc.usageError}</span>
          </button>
        )}
      </span>
      {shown[0] ?? <span />}
      {shown[1] ?? <span />}
      <span class="limit-models" />
      <span class="limit-actions">
        {acc.activeOn.length > 0 && (
          <span class="limit-active" title={`En uso en ${hostNames(acc.activeOn)}`}>
            ●<span class="limit-active-hosts"> {hostNames(acc.activeOn)}</span>
          </span>
        )}
      </span>
    </div>
  );
}

/** What the strip lists: a Claude Code account's row, a Gemini account's or a GitHub Copilot account's. */
type StripItem = { agent: 'claude'; row: Row } | { agent: 'agy'; reading: GeminiReading } | { agent: 'copilot'; acc: CopilotAccount };

/**
 * The usage limits, one row per account, each starting with its agent's mascot: Claude Code's (5 h, 7 d and
 * per model), those the hub keeps logins of, read by the hub and by the statuslines, and those only a
 * statusline knows of; then Antigravity's Gemini accounts with their four buckets; then the GitHub Copilot
 * accounts with the month's usage. From here a machine switches to another Claude Code or Gemini account.
 */
export function LimitsBar() {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 30_000);
    return () => clearInterval(t);
  }, []);

  const list = rows();
  const geminis = geminiRows();
  const copilots = copilotInfo.value?.accounts ?? [];
  const states = groups();
  if (!list.length && !geminis.length && !copilots.length && !states.length) return null;

  const samples = usageSamples.value;
  // With a window open, its account stands out and the others of its agent fade.
  const pane = openPane();
  const claudePane = claudeAccountPane(pane);
  const current = list.length > 1 ? currentRow(list, claudePane) : undefined;
  const currentG = geminis.length > 1 ? currentGeminiAccount(geminis, pane) : undefined;
  // Claude Code's accounts first, the Gemini accounts after, then GitHub Copilot's.
  const items: StripItem[] = [
    ...list.map((row): StripItem => ({ agent: 'claude', row })),
    ...geminis.map((reading): StripItem => ({ agent: 'agy', reading })),
    ...copilots.map((acc): StripItem => ({ agent: 'copilot', acc })),
  ];
  return (
    <div class={`limits ${states.length ? 'has-summary' : ''}`}>
      {states.length > 0 && <Summary groups={states} />}
      {items.length > 0 && (
        <div class="limit-meters">
          {items.map((i) =>
            i.agent === 'claude' ? (
              <AccountRow key={i.row.key} row={i.row} samples={samples} now={now} dim={current === undefined ? undefined : i.row.key !== current} here={claudePane?.host} />
            ) : i.agent === 'copilot' ? (
              <CopilotAccountRow key={i.acc.id} acc={i.acc} now={now} />
            ) : (
              <GeminiAccountRow
                key={i.reading.acc.id}
                reading={i.reading}
                samples={samples}
                now={now}
                dim={currentG === undefined ? undefined : i.reading.acc.id !== currentG}
                here={pane?.agent === 'agy' ? pane.host : undefined}
              />
            ),
          )}
        </div>
      )}
    </div>
  );
}
