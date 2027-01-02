// The hub's dictation websockets. /ws/dictate is the panel's, with its session or identity: into a
// pane, or with `to=text` into the text of a prompt field. /ws/ext/dictate is the shared launch
// dialog's, which has neither: it offers an access token's permit to dictate (access-tokens.ts) as a
// subprotocol, and only dictates into a text. auth.ts says what is checked before each one opens.

import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { WebSocket } from 'ws';
import { notReady } from '../../shared/dictation.js';
import type { DictateServerMessage, HubSettings } from '../../shared/types.js';
import type { AccessTokenStore } from './access-tokens.js';
import { DICTATE_PROTOCOL, DICTATE_ROUTE, presentedPermit } from './auth.js';
import type { Dictation } from './dictation.js';
import type { HostMonitor } from './host.js';
import { openDictation } from './live-dictation.js';

const PERMIT_REFUSED = 'El token de acceso de este programa ya no vale: revísalo en twb, en Ajustes › Tokens de acceso';

export interface DictationRoutesDeps {
  hosts: ReadonlyMap<string, HostMonitor>;
  dictation: Pick<Dictation, 'info' | 'openSpeech' | 'clean' | 'hasCleanup'>;
  settings: { readonly value: HubSettings };
  tokens: Pick<AccessTokenStore, 'checkDictationPermit' | 'onRevoke'>;
  /** What every websocket of the hub gets as it opens. */
  opened: (req: FastifyRequest, ws: WebSocket) => void;
}

/**
 * The subprotocol the hub's websocket server answers with (its `handleProtocols`): the dictation's
 * mark, never the permit offered beside it. Any other socket gets the first it offers, as by default.
 */
export function answeredProtocol(offered: Set<string>): string | false {
  return offered.has(DICTATE_PROTOCOL) ? DICTATE_PROTOCOL : (offered.values().next().value ?? false);
}

export function dictationRoutes(app: FastifyInstance, deps: DictationRoutesDeps): void {
  const refuse = (ws: WebSocket, error: string): void => {
    ws.send(JSON.stringify({ t: 'error', error } satisfies DictateServerMessage));
    ws.close();
  };

  /** The dictation of a socket, into a pane or into a text, or null with why the hub cannot transcribe. */
  const start = (ws: WebSocket, target: { host?: HostMonitor; pane?: string }) => {
    const why = notReady(deps.dictation.info);
    if (why) {
      refuse(ws, why);
      return null;
    }
    return openDictation(ws, { ...target, openSpeech: (handlers) => deps.dictation.openSpeech(handlers), dictation: deps.dictation, settings: deps.settings.value });
  };

  // The browser streams 16 kHz mono PCM while its user talks, and the hub sends back each phrase as it
  // is heard: typed into the pane already, or for the browser to put in its field. When they stop, it
  // cleans the whole transcript up (live-dictation.ts).
  app.get('/ws/dictate', { websocket: true }, (ws, req) => {
    deps.opened(req, ws);
    const q = req.query as Record<string, string | undefined>;
    if (q.to === 'text') return void start(ws, {});
    const host = q.host ? deps.hosts.get(q.host) : undefined;
    if (!host || !/^%\d+$/.test(q.pane ?? '')) return refuse(ws, 'Petición inválida');
    if (!host.findPane(q.pane!)) return refuse(ws, 'El panel ya no existe');
    start(ws, { host, pane: q.pane! });
  });

  app.get(DICTATE_ROUTE, { websocket: true }, (ws, req) => {
    deps.opened(req, ws);
    const permit = presentedPermit(req.headers['sec-websocket-protocol']);
    const token = permit ? deps.tokens.checkDictationPermit(permit) : null;
    if (!token) return refuse(ws, PERMIT_REFUSED);
    const dictation = start(ws, {});
    if (dictation) ws.on('close', deps.tokens.onRevoke(token.id, () => dictation.refuse(PERMIT_REFUSED)));
  });
}
