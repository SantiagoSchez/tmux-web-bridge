// GitHub Copilot's usage, as the limits bar shows it: the AI credits a plan includes each month, those
// used, and the additional usage paid beyond them up to the owner's budget. The hub reads it on the
// machines (server/src/copilot-usage.ts). Plain functions: imported by web and server.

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
  // Only its own names: a plan may be called like a property of every object.
  return Object.hasOwn(known, plan) ? known[plan] : plan;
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
  /** What it counts, for the tooltip: «31365 / 20000 créditos», «$113.66 / $199.00». */
  detail: string;
}

/**
 * The meters of an account's usage: the included credits of the month, and, when a budget allows
 * more, the additional usage over that budget. An unlimited plan has none.
 */
export function copilotMeters(u: CopilotUsage): CopilotMeter[] {
  if (u.unlimited || u.entitlement <= 0) return [];
  const meters: CopilotMeter[] = [
    {
      key: 'included',
      label: 'Mes',
      name: 'Créditos incluidos del mes',
      pct: Math.round((u.used / u.entitlement) * 100),
      detail: `${u.used.toLocaleString('es-ES')} / ${u.entitlement.toLocaleString('es-ES')} créditos`,
    },
  ];
  if (u.budget > 0) {
    const extra = Math.max(0, u.used - u.entitlement);
    meters.push({ key: 'extra', label: 'Extra', name: 'Uso adicional sobre el presupuesto', pct: Math.round((extra / u.budget) * 100), detail: `${creditsAsDollars(extra)} / ${creditsAsDollars(u.budget)}` });
  }
  return meters;
}
