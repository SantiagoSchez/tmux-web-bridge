// GitHub Copilot's usage, as the limits bar shows it: the AI credits a plan includes each month, those
// used, and the additional usage paid beyond them up to the owner's budget. Read on each machine from
// the answer of https://api.github.com/copilot_internal/user (the endpoint Copilot's own clients read,
// not a documented one: a change in it leaves the bar without the reading, nothing else). Plain
// functions: imported by web and server.

/** One account's monthly usage, in AI credits (one credit is a cent of a dollar). */
export interface CopilotUsage {
  /** The plan, as GitHub names it (`individual_max`). */
  plan?: string;
  /** The credits the plan includes each month, and those used this month, beyond them too. */
  entitlement: number;
  used: number;
  /** The most that may be used beyond them, the owner's budget in credits (0: no additional usage). */
  budget: number;
  /** No limit to the included usage. */
  unlimited: boolean;
  /** When the month's usage starts again, in epoch seconds (0: unknown). */
  resetsAt: number;
}

export type CopilotUsageResult =
  | { kind: 'ok'; login: string; usage: CopilotUsage }
  /** The machine has no Copilot CLI, or no one logged in to it: not an error, nothing to show. */
  | { kind: 'none' }
  | { kind: 'error'; message: string };

/**
 * The script the hub runs on a machine: the answer of the endpoint, asked with the token of the user
 * logged in to Copilot CLI there (or gh's), which never leaves the machine. When there is nothing to
 * ask with, a line `{"twb": "<why>"}`.
 */
export const COPILOT_USAGE_SCRIPT = String.raw`cfg="${'${COPILOT_HOME:-$HOME/.copilot}'}/config.json"
[ -f "$cfg" ] || { echo '{"twb":"no-copilot"}'; exit 0; }
command -v jq >/dev/null 2>&1 && command -v curl >/dev/null 2>&1 || { echo '{"twb":"no-tools"}'; exit 0; }
tok="$(grep -v '^[[:space:]]*//' "$cfg" | jq -r '(.lastLoggedInUser.login // empty) as $l | if $l == "" then empty else (.authTokens["https://github.com:" + $l].token // empty) end' 2>/dev/null)"
[ -n "$tok" ] || tok="$(gh auth token 2>/dev/null)"
[ -n "$tok" ] || { echo '{"twb":"no-login"}'; exit 0; }
# The token goes in curl's config through stdin, never in its command line (visible in ps).
curl -sS -m 20 -K - https://api.github.com/copilot_internal/user <<EOF
header = "Authorization: token $tok"
header = "Accept: application/json"
EOF
`;

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** The usage in the answer of the endpoint (or the script's own line), or why there is none. */
export function parseCopilotUsage(text: string): CopilotUsageResult {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(text.trim()) as Record<string, unknown>;
  } catch {
    return { kind: 'error', message: 'La respuesta de GitHub no se pudo leer' };
  }
  if (!data || typeof data !== 'object') return { kind: 'error', message: 'La respuesta de GitHub no se pudo leer' };
  if (typeof data.twb === 'string') return { kind: 'none' };
  if (typeof data.message === 'string' && !data.login) return { kind: 'error', message: `GitHub: ${data.message}` };
  const login = typeof data.login === 'string' ? data.login : '';
  const snapshots = data.quota_snapshots as Record<string, Record<string, unknown>> | undefined;
  const premium = snapshots?.premium_interactions;
  if (!login || !premium) return { kind: 'error', message: 'GitHub no dio el uso de Copilot' };
  const entitlement = num(premium.entitlement) ?? 0;
  const remaining = num(premium.remaining) ?? num(premium.quota_remaining);
  const used = num(premium.credits_used) ?? (remaining !== null ? entitlement - remaining : 0);
  const reset = typeof data.quota_reset_date_utc === 'string' ? data.quota_reset_date_utc : typeof data.quota_reset_date === 'string' ? `${data.quota_reset_date}T00:00:00Z` : '';
  const resetsAt = reset ? Math.floor(Date.parse(reset) / 1000) || 0 : 0;
  return {
    kind: 'ok',
    login,
    usage: {
      plan: typeof data.copilot_plan === 'string' ? data.copilot_plan : undefined,
      entitlement,
      used: Math.max(0, used),
      budget: premium.overage_permitted === false ? 0 : Math.max(0, num(premium.overage_entitlement) ?? 0),
      unlimited: premium.unlimited === true,
      resetsAt,
    },
  };
}

/** The plan as people say it: GitHub's names for the individual plans, any other as GitHub gives it. */
export function copilotPlanName(plan: string | undefined): string | undefined {
  if (!plan) return undefined;
  const known: Record<string, string> = {
    individual_max: 'Max',
    individual_pro_plus: 'Pro+',
    individual_pro: 'Pro',
    individual: 'Pro',
    free: 'Free',
    free_limited_copilot: 'Free',
    business: 'Business',
    enterprise: 'Enterprise',
  };
  return known[plan] ?? plan;
}

/** Credits as dollars, as GitHub shows the additional usage: 11366 is «$113.66». */
export const creditsAsDollars = (credits: number): string => `$${(credits / 100).toFixed(2)}`;

/** A meter of the limits bar for Copilot: the included credits, or the additional budget. */
export interface CopilotMeter {
  key: 'included' | 'extra';
  /** Its label in the bar, and its name in the tooltip. */
  label: string;
  name: string;
  /** Used, 0 to 100 (more than 100 for an included usage already passed). */
  pct: number;
  /** What it counts, for the tooltip: «20000 / 20000 créditos», «$113.66 / $199.00». */
  detail: string;
}

/**
 * The meters of an account's usage: the included credits of the month, and, when a budget allows
 * more, the additional usage over that budget. An unlimited plan has none.
 */
export function copilotMeters(u: CopilotUsage): CopilotMeter[] {
  if (u.unlimited || u.entitlement <= 0) return [];
  const included = Math.min(u.used, u.entitlement);
  const meters: CopilotMeter[] = [
    {
      key: 'included',
      label: 'Mes',
      name: 'Créditos incluidos del mes',
      pct: Math.round((u.used / u.entitlement) * 100),
      detail: `${included.toLocaleString('es-ES')} / ${u.entitlement.toLocaleString('es-ES')} créditos`,
    },
  ];
  if (u.budget > 0) {
    const extra = Math.max(0, u.used - u.entitlement);
    meters.push({ key: 'extra', label: 'Extra', name: 'Uso adicional sobre el presupuesto', pct: Math.round((extra / u.budget) * 100), detail: `${creditsAsDollars(extra)} / ${creditsAsDollars(u.budget)}` });
  }
  return meters;
}

/** The thresholds a warning is sent at, once per month each: most of the included credits, all of them, most of the budget. */
export type CopilotWarning = 'included90' | 'included100' | 'extra90';

/** The warnings a usage has reached, in order. */
export function copilotWarnings(u: CopilotUsage): CopilotWarning[] {
  if (u.unlimited || u.entitlement <= 0) return [];
  const out: CopilotWarning[] = [];
  if (u.used >= u.entitlement * 0.9) out.push('included90');
  if (u.used >= u.entitlement) out.push('included100');
  if (u.budget > 0 && u.used - u.entitlement >= u.budget * 0.9) out.push('extra90');
  return out;
}

/** The push of a warning: its title and body. */
export function copilotWarningNotice(login: string, w: CopilotWarning, u: CopilotUsage): { title: string; body: string } {
  const plan = copilotPlanName(u.plan);
  const who = plan ? `Copilot ${plan} (${login})` : `Copilot (${login})`;
  const extra = Math.max(0, u.used - u.entitlement);
  switch (w) {
    case 'included90':
      return { title: `⚠️ ${who}: 90 % del mes`, body: `Has usado ${u.used.toLocaleString('es-ES')} de ${u.entitlement.toLocaleString('es-ES')} créditos incluidos.` };
    case 'included100':
      return {
        title: `⚠️ ${who}: créditos del mes agotados`,
        body: u.budget > 0 ? `Lo que sigue se paga aparte: ${creditsAsDollars(extra)} de ${creditsAsDollars(u.budget)} de presupuesto.` : 'No hay presupuesto para uso adicional: Copilot parará hasta que se reinicie.',
      };
    case 'extra90':
      return { title: `🛑 ${who}: 90 % del presupuesto extra`, body: `Llevas ${creditsAsDollars(extra)} de ${creditsAsDollars(u.budget)}. Al llegar al tope, Copilot parará hasta que se reinicie el mes.` };
  }
}
