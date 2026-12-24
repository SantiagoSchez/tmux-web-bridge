import type { HostInfo } from '../../shared/types.js';

interface HubHealth {
  /** The commit the hub was deployed from, null when none was recorded. */
  commit: string | null;
  passwordAuth: boolean;
  sessionId: string | null;
  hosts: Iterable<{ id: string; snapshot: Pick<HostInfo, 'status' | 'error'> }>;
}

/**
 * The answer of GET /api/health. The commit goes out without a session too: whoever deploys the hub
 * has none, and checks with it that the new version is the one answering. Nothing about the machines
 * goes without one.
 */
export function healthAnswer({ commit, passwordAuth, sessionId, hosts }: HubHealth) {
  if (passwordAuth && !sessionId) return { ok: true, commit };
  return { ok: true, commit, hosts: [...hosts].map((h) => ({ id: h.id, status: h.snapshot.status, error: h.snapshot.error })) };
}
