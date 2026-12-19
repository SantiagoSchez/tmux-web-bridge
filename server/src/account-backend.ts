// What the hub needs from an agent to keep its accounts (accounts.ts, account-store.ts): where
// it files them, how a login is made and renewed, how its usage is read and how a machine's
// login is read and written. One backend per agent; Claude Code's is claude-backend.ts.

import type { AgentId } from '../../shared/agents.js';
import type { AccountUsage } from '../../shared/types.js';
import type { OAuthCred, PendingLogin, Profile } from './claude-oauth.js';
import type { TmuxExec } from './exec.js';
import type { HostSnapshot, SwitchWrite } from './host-creds.js';

export type { HostSnapshot, OAuthCred, PendingLogin, Profile, SwitchWrite };

/** An answer of the agent's account service that is not a 2xx. */
export class OAuthError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** Seconds to wait, from Retry-After (429). */
    readonly retryAfter?: number,
    /** The refresh token is no longer valid: only a new login fixes it. */
    readonly deadGrant = false,
  ) {
    super(message);
  }
}

/**
 * An agent's accounts, as the hub reaches them. The credential is Claude Code's OAuthCred
 * until a second agent says what its own holds. Calls to the account service throw
 * OAuthError for an answer that is not a 2xx.
 */
export interface AccountBackend {
  agent: AgentId;
  /** The file in the hub's data folder its accounts are kept in. */
  file: string;
  /** A login started from the panel: the URL to open in the browser. */
  startLogin(): PendingLogin;
  /** The code the owner pasted, and the login it says it is of, if it says. */
  splitCode(pasted: string): { code: string; state?: string };
  exchangeCode(pending: PendingLogin, code: string): Promise<{ cred: OAuthCred }>;
  /** A new access token; the refresh token works once, so the answer must be kept first. */
  refresh(cred: OAuthCred): Promise<OAuthCred>;
  fetchProfile(accessToken: string): Promise<Profile>;
  fetchUsage(accessToken: string): Promise<AccountUsage>;
  /** What the agent is logged in with on a machine, read only. */
  inspectHost(exec: TmuxExec): Promise<HostSnapshot>;
  /** Writes what `decide` says (a login, or nulls for a logout) under the agent's own locks. */
  writeHost(exec: TmuxExec, decide: (snap: HostSnapshot) => SwitchWrite | null): Promise<{ snap: HostSnapshot; written: boolean }>;
}
