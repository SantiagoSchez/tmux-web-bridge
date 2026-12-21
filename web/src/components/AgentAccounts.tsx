import type { ComponentChildren } from 'preact';
import { hosts } from '../state';

// The cards Ajustes › Claude Code and Ajustes › Antigravity share: an agent's accounts and its machines. Each
// agent feeds them with its own adapter (ClaudeAccounts.tsx, GeminiAccounts.tsx), which says what its accounts
// show and do; what both agents have is drawn here once.

function hostName(id: string): string {
  return hosts.value.find((h) => h.id === id)?.name ?? id;
}

/** One account of the card, as its agent's adapter describes it: the details to show and what each button does. */
export interface AccountEntry {
  id: string;
  alias: string;
  email: string;
  plan?: string;
  /** The logins the hub keeps of it that no machine uses (Claude Code's), as the strip shows them: «·2». `words` is what a screen reader says. */
  spare?: { count: number; words: string };
  needsLogin: boolean;
  /** Why its use could not be read, when it could not. */
  usageError?: string;
  /** Other warnings of the account, one line each. */
  warnings?: string[];
  /** The machines (ids) that use it. */
  activeOn: string[];
  /** Switches of a machine to it that wait for the owner (Gemini's), each with its button. */
  pending?: { host: string; text: string; restart: { label: string; disabled: boolean; run: () => void } }[];
  /** «Usar aquí»: set when the open window's machine is not on this account. */
  useHere?: { disabled: boolean; run: () => void };
  /** «Usar en una máquina…»: set when the account can go to a machine. */
  pickHost?: () => void;
  login: { label: string; run: () => void };
  rename: () => void;
  remove: { disabled?: boolean; run: () => void };
}

/**
 * An agent's accounts, one row each: its alias, plan, email when it differs, what is wrong with it, where it is in use,
 * and its buttons; then the agent's add button.
 */
export function AccountsCard({
  title,
  intro,
  entries,
  empty,
  addLabel,
  onAdd,
}: {
  title: string;
  intro: ComponentChildren;
  /** The accounts, or undefined while the hub has not sent them. */
  entries: AccountEntry[] | undefined;
  empty: string;
  addLabel: string;
  onAdd: () => void;
}) {
  return (
    <section class="setting">
      <h3>{title}</h3>
      <p class="dim small">{intro}</p>
      {!entries && <p class="dim small">Esperando al hub…</p>}
      {entries && !entries.length && <p class="dim small">{empty}</p>}
      {entries && entries.length > 0 && (
        <ul class="machine-list agent-accounts">
          {entries.map((a) => (
            <li key={a.id} class="agent-account">
              <span class="project-text">
                <span class="project-name">
                  {a.alias}
                  {a.plan && <span class="pill pill-dim">{a.plan}</span>}
                  {a.spare && (
                    <span class="account-spare" title={a.spare.words}>
                      <span aria-hidden="true">·{a.spare.count}</span>
                      <span class="visually-hidden">{a.spare.words}</span>
                    </span>
                  )}
                  {a.needsLogin && <span class="pill pill-alert">Necesita iniciar sesión</span>}
                </span>
                {a.alias !== a.email && <span class="project-hint">{a.email}</span>}
                <span class="account-hosts agent-account-hosts">
                  <span class="account-hosts-label">{a.activeOn.length ? 'En uso en' : 'Sin usar en ninguna máquina'}</span>
                  {a.activeOn.map((id) => (
                    <span key={id} class="pill">
                      {hostName(id)}
                    </span>
                  ))}
                </span>
                {a.pending?.map((p) => (
                  <span key={p.host} class="project-hint agent-pending">
                    ⏳ {p.text}
                    <button class="btn btn-small" disabled={p.restart.disabled} onClick={p.restart.run}>
                      {p.restart.label}
                    </button>
                  </span>
                ))}
                {a.warnings?.map((w) => (
                  <span key={w} class="project-hint agent-warning">
                    ⚠ {w}
                  </span>
                ))}
                {a.usageError && <span class="project-hint agent-warning">⚠ No se pudo leer su uso: {a.usageError}</span>}
                <span class="row-btns agent-account-actions">
                  {a.useHere && (
                    <button class="btn btn-small" disabled={a.useHere.disabled} onClick={a.useHere.run}>
                      Usar aquí
                    </button>
                  )}
                  {a.pickHost && (
                    <button class="btn btn-small" onClick={a.pickHost}>
                      Usar en una máquina…
                    </button>
                  )}
                  <button class="btn btn-small" onClick={a.rename}>
                    Renombrar
                  </button>
                  <button class="btn btn-small" onClick={a.login.run}>
                    {a.login.label}
                  </button>
                  <button class="btn btn-small btn-danger-quiet" disabled={a.remove.disabled} onClick={a.remove.run}>
                    Quitar del hub
                  </button>
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <div class="row-btns">
        <button class="btn" onClick={onAdd}>
          {addLabel}
        </button>
      </div>
    </section>
  );
}

/** One machine of the card: its name, what its agent is signed in with, and what the agent adds beside it (Claude Code's switch). */
export interface MachineEntry {
  id: string;
  name: string;
  account: string;
  end?: ComponentChildren;
}

/** The machines that have an agent: each with the account it is signed in with, or «Sin sesión». Nothing when the hub has none. */
export function MachinesCard({ title, intro, machines }: { title: string; intro?: ComponentChildren; machines: MachineEntry[] }) {
  if (!machines.length) return null;
  return (
    <section class="setting">
      <h3>{title}</h3>
      {intro && <p class="dim small">{intro}</p>}
      <ul class="machine-list">
        {machines.map((m) => (
          <li key={m.id}>
            <span class="project-text">
              <span class="project-name">{m.name}</span>
              <span class="project-hint">{m.account}</span>
            </span>
            {m.end}
          </li>
        ))}
      </ul>
    </section>
  );
}
