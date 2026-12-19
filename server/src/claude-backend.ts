// Claude Code's accounts: Anthropic's OAuth (claude-oauth.ts) and each machine's
// ~/.claude.json and credentials (host-creds.ts), kept in accounts.json.

import type { AccountBackend } from './account-backend.js';
import { exchangeCode, type Fetch, fetchProfile, fetchUsage, refresh, splitCode, startLogin } from './claude-oauth.js';
import { inspectHost, switchHost } from './host-creds.js';

/** Claude Code's backend, reaching Anthropic with `doFetch` (the tests' fake, or the global fetch). */
export function claudeBackend(doFetch: Fetch = fetch): AccountBackend {
  return {
    agent: 'claude',
    file: 'accounts.json',
    startLogin,
    splitCode,
    exchangeCode: (pending, code) => exchangeCode(pending, code, doFetch),
    refresh: (cred) => refresh(cred, doFetch),
    fetchProfile: (token) => fetchProfile(token, doFetch),
    fetchUsage: (token) => fetchUsage(token, doFetch),
    inspectHost,
    writeHost: switchHost,
  };
}
