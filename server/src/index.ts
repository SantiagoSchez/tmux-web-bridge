import { randomBytes, timingSafeEqual } from 'node:crypto';
import { connect } from 'node:net';
import { existsSync } from 'node:fs';
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import fastifyStatic from '@fastify/static';
import fastifyWebsocket from '@fastify/websocket';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import type { WebSocket } from 'ws';
import { markedAgentOf } from '../../shared/agents.js';
import { machineLoad, type QueueMachine } from '../../shared/board.js';
import { listSpaces, type ListedSpace, type SpaceRef } from '../../shared/space-order.js';
import { UPLOAD_DIR, uploadName } from '../../shared/upload.js';
import { DEFAULT_COMMAND } from '../../shared/folders.js';
import { quietReason } from '../../shared/mute.js';
import { branchNameProblem } from '../../shared/worktree.js';
import type { AccessLevel, AccessToken, AccountsInfo, ActivityEvent, AgentDecideRequest, AgentDecision, AgentReplyRequest, AgentSendRequest, AgentTarget, BoardTask, ChangesResult, HostInfo, AgentImagesResult, DirListing, FileList, FilesError, GitDiffMode, HubSettings, ClientMessage, DictateServerMessage, Automation, AutomationRun, ExtLaunchRequest, ExtLaunchResult, FileCreated, FileNew, FilePage, FileSave, FileSaved, FileTrashed, GitHubIssueContext, FileRef, FileReveal, HubStatus, KitReport, MachinesInfo, MachineStats, NotifyRequest, PushGoneRequest, RefContext, RespondRequest, SavedFolder, SavedHost, ScratchpadAddRequest, ScratchpadEditRequest, ScratchpadPasteRequest, Scratchpads, ScheduledMessage, ServerMessage, TrelloCardContext, TrelloCardUrl } from '../../shared/types.js';
import { AccessTokenStore } from './access-tokens.js';
import { AccountStore, NeedsLoginError } from './account-store.js';
import { PaneLocks } from './answers.js';
import { AccountManager } from './accounts.js';
import { markTurnsSeen, READ_ONLY_OPS, runAction, type MachineFolders } from './actions.js';
import { shq, TmuxError } from './exec.js';
import { accessVerdict, AGENTS_ROUTE, bearerScope, clearSessionCookie, fromAnotherSite, hashPasswordCli, LoginLimiter, readCookie, SessionStore, setSessionCookie, STATUS_ROUTE, verifyPassword } from './auth.js';
import { loadConfig, removeConfigHosts } from './config.js';
import { checkMachine as checkMachineData, authorizedKeyLine, hostConfig, hubKeyPath, MachineStore, publicKey } from './machines.js';
import { checkMachine, installKit, uninstallKit, writeAgentToken } from './kit.js';
import { ConnectionRegistry } from './connections.js';
import { filesContentType, filesSandboxed, pageContentType } from './content-types.js';
import { Dictation } from './dictation.js';
import { openDictation } from './live-dictation.js';
import { AgentTokenStore } from './agent-tokens.js';
import { AgentLauncher } from './agent-launcher.js';
import { AgentError, AgentMessenger } from './agent-messenger.js';
import { AgentTeams } from './agent-teams.js';
import { AgentLaunchStore, AgentMessageStore, AgentRuleStore, AgentTeamStore } from './agent-store.js';
import { SpaceRenames, spacePaletteChoice } from './mascot-palette-renames.js';
import { SPACE_LIST_CHANGED, SpaceOrder, spaceMove } from './space-order.js';
import { hubStatus } from './status.js';
import { FamilyNotices } from './family-notices.js';
import { folderRepo } from './git.js';
import { GitHubService, GitHubSetupError } from './github.js';
import { TaskLinks } from './task-links.js';
import { extTargets, type LaunchedAt, launchTask, listBranches, type TaskItem, withMachineAgent } from './tasks.js';
import { BoardError, EXT_KINDS, TaskBoard } from './board.js';
import { panelOnly, taskReplyRoutes } from './task-replies.js';
import { agentMailRoutes, mailRelay } from './agent-mail.js';
import { TallWindows } from './tall-window.js';
import { machineAccountPast } from '../../shared/rotation.js';
import { isCardRef, TrelloNotFoundError, TrelloService, TrelloSetupError } from './trello.js';
import { workItemError } from './work-item-errors.js';
import { Automations, reportAutomationRun } from './automations.js';
import { reportScheduledRun, ScheduledError, ScheduledMessages } from './scheduled.js';
import { ActivityLog } from './activity.js';
import { changesScript, parseChangesView } from './change-graph.js';
import { createHostFile, FileError, findInReposScript, gitChanges, gitDiff, gitStat, hashHostFile, listHostDir, listProjectFiles, paneFolders, parseRange, resolvePath, revealHostFile, saveHostFile, statHostFile, streamHostFile, trashHostFile } from './files.js';
import { newFileName } from '../../shared/files-edit.js';
import { Heartbeat } from './heartbeat.js';
import { GeminiAccounts, type RestartableSwitch } from './gemini-accounts.js';
import { AgyAccountWatch, feedGeminiQuota, geminiAccountsMessage, handleGeminiMessage, relayGeminiAccounts } from './gemini-panel.js';
import { GeminiStore } from './gemini-store.js';
import { GeminiUsage } from './gemini-usage.js';
import { CopilotUsageWatch } from './copilot-usage.js';
import { GeminiLimitWatch, reportGeminiRestart } from './gemini-watch.js';
import { HostMonitor } from './host.js';
import { checkLimits, type LimitsCheck, SentLimits } from './limits-check.js';
import { Notifier, respondToChoice } from './notifications.js';
import { ClosedNotices } from './offline-notices.js';
import { HostOrder } from './order.js';
import { healthAnswer } from './health.js';
import { paneResolved } from './pane-notice.js';
import { pasteIntoPane } from './paste.js';
import { pagePath, pageTarget, PageTokens, statPageFile } from './pages.js';
import { claudeBackend } from './claude-backend.js';
import { imageLookup, imagesMissing, parseImageQuery } from './agent-images.js';
import { paneKey, PreviewCache } from './preview.js';
import { contextScript, parseContext } from './project-refs.js';
import { PushService } from './push.js';
import { accountPastReason, AccountRotation, reportRotation } from './rotation.js';
import { originOf, ScratchpadError, ScratchpadStore } from './scratchpads.js';
import { SettingsStore } from './settings.js';
import { MachineStatsReader, type StatsConfig } from './machine-stats.js';
import { TempFolders } from './temp.js';
import { openTerminal } from './terminal.js';
import { TwoFactor } from './twofactor.js';
import { UpdateChecker } from './updates.js';
import { UsageHistory } from './usage.js';
import { type RemovalDone, reportRemoval, WorktreeRemovals } from './worktree-remove.js';
import { webCacheControl } from './web-cache.js';

if (process.argv[2] === 'hash-password') {
  await hashPasswordCli().catch((err: Error) => {
    console.error(err.message);
    process.exit(1);
  });
  process.exit(0);
}

const config = loadConfig();
const passwordAuth = config.auth.method === 'password';
const sessions = new SessionStore(config.dataDir, config.auth.sessionDays);
const limiter = new LoginLimiter();
const twoFactor = new TwoFactor(config.dataDir);
const usage = new UsageHistory(config.dataDir);
// The machines live in dataDir/hosts.json and are added and removed in the panel (see
// attachHost). A `hosts` block of the config moves there once, and out of the config if it can.
const machines = new MachineStore(config.dataDir);
let configHostsLeft = false;
if (config.configHosts.length) {
  if (machines.migrate(config.configHosts.map((c) => c.host))) {
    console.warn(`[config] las máquinas de «hosts» (${config.configHosts.length}) pasan al panel (${config.dataDir}/hosts.json)`);
  }
  const removed = removeConfigHosts(config.configPath);
  if (removed === 'removed') console.warn(`[config] quitado «hosts» de ${config.configPath}: las máquinas se editan en Ajustes › Máquinas`);
  configHostsLeft = removed === 'readonly';
  if (configHostsLeft) console.warn(`[config] ${config.configPath} es de solo lectura: quita «hosts» a mano (se ignora; las máquinas están en el panel)`);
}
const hosts = new Map<string, HostMonitor>();
/** Each machine's load reader, and the last reading it gave (for a panel that connects). */
const statsReaders = new Map<string, MachineStatsReader>();
const lastStats = new Map<string, MachineStats>();
const hostOrder = new HostOrder(config.dataDir, () => [...hosts.keys()]);
/** The panel's one list of every machine's spaces, in the owner's order. */
const spaceOrder = new SpaceOrder(config.dataDir, () => hostOrder.list);
/** The machines out of reach whose notice the owner closed. */
const closedNotices = new ClosedNotices(config.dataDir);
// Each agent keeps its accounts apart, in its backend's file: Claude Code's are the only ones
// so far, and the panel's. Removing an account in use picks where its machines go as the
// automatic switch would: with the statusline readings, in the panel's order.
const claudeAccounts = claudeBackend();
const accounts = new AccountManager(new AccountStore(config.dataDir, claudeAccounts), hosts, claudeAccounts, {
  readings: () => [...checkNow().kept.values()].flat(),
  order: () => hostOrder.list,
});
// Antigravity's Google accounts are kept apart too (gemini-accounts.ts): their logins are read and written on the
// machines through their own agy, never by the hub, and the automatic switch below never sees them.
const geminiAccounts = new GeminiAccounts(new GeminiStore(config.dataDir), hosts);
const geminiUsage = new GeminiUsage(geminiAccounts, usage);
const agyAccountWatch = new AgyAccountWatch();
const conns = new ConnectionRegistry();
const settings = new SettingsStore(config.dataDir);
/** Each machine's last connected spaces: a space seen under another name in a later snapshot was renamed, and its palette follows, unless the names of the other machines' spaces say otherwise. */
const spaceRenames = new SpaceRenames();
const push = new PushService(config, () => quietReason(settings.value.mute, settings.value.quietHours, new Date()));
/** The windows made tall to read a question that does not fit in its pane: one for all who read, and for the previews. */
const tallWindows = new TallWindows();
// The GitHub Copilot accounts of the machines' Copilot CLI and their month's usage (copilot-usage.ts).
const copilotUsage = new CopilotUsageWatch({
  hosts: () => hostOrder.list.map((id) => hosts.get(id)).filter((h): h is HostMonitor => !!h),
  push,
  dataDir: config.dataDir,
});
const previews = new PreviewCache(hosts, tallWindows);
const updates = new UpdateChecker(config.dataDir);
/** The named tokens of Settings › Tokens de acceso: the status route and the extension's API (/api/ext/*), each read-only or read-write. */
const accessTokens = new AccessTokenStore(config.dataDir);
/** Each machine's agent token, for its twb-agent.sh (/api/agents/*). */
const agentTokens = new AgentTokenStore(config.dataDir);
/** The tokens of the HTML pages rendered from the panel (pages.ts), each alive only with its password session. */
const pages = new PageTokens({ sessionAlive: (id) => sessions.alive(id) });
const activity = new ActivityLog(config.dataDir);
/** The agents' messages (agent-messenger.ts): taken from twb-agent.sh, decided in the panel, pasted at once unless the receiver asks its owner something. */
const agentMessages = new AgentMessageStore(config.dataDir);
/** The messages the panel shows: only those waiting for the owner's decision, not the whole history. */
const awaitingOwner = () => agentMessages.list.filter((m) => m.status === 'pending');
const awaitingLaunches = () => agentLaunches.list.filter((l) => l.status === 'pending');
const agentRules = new AgentRuleStore(config.dataDir);
/** agent-teams.json: the one store of the file, shared by all that keep something in it. */
const agentTeams = new AgentTeamStore(config.dataDir);
/** The orchestrators' team permissions, while they live (agent-teams.ts). */
const teamPermissions = new AgentTeams({
  store: agentTeams,
  // The board is built further down: nothing asks for its cards before it is.
  tasks: () => board.list,
  settings: () => settings.value.tasks,
  machines: queueMachines,
  serverPid: (id) => {
    const info = hosts.get(id)?.snapshot;
    return info?.status === 'ok' ? info.serverPid : undefined;
  },
});
/** The launches the agents asked for (agent-launcher.ts), numbered with the messages. */
const agentLaunches = new AgentLaunchStore(config.dataDir, agentMessages);
/** The panes the board, the notification buttons or a message of another agent are typing into. */
const paneLocks = new PaneLocks();
/** Every machine's spaces, listed and numbered as the panel does. */
const listedSpaces = (): ListedSpace[] => listSpaces(spaceOrder.list, hostOrder.list.flatMap((id) => hosts.get(id)?.snapshot ?? []));
const messenger = new AgentMessenger({
  hosts,
  listed: listedSpaces,
  messages: agentMessages,
  rules: agentRules,
  tokens: agentTokens,
  machineFolders,
  push,
  activity,
  locks: paneLocks,
  teams: teamPermissions,
  launches: agentLaunches,
  // The board is built further down: a window is only opened once the hub serves.
  tie: (child, parent) => board.tie(child, parent),
  placeSpace: placeSpaceBelow,
});
/** The notices of finished turns in a family of agents (family-notices.ts). */
const familyNotices = new FamilyNotices({ hosts, tasks: () => board.list, messenger });
const notifier = new Notifier(config, hosts, push, conns, tallWindows, familyNotices);
/** A space twb opened for an agent goes next to its orchestrator's in the list. */
function placeSpaceBelow(space: SpaceRef, parent: SpaceRef): void {
  if (spaceOrder.placeAfter(space, parent)) broadcastSpaceOrder();
}
// The automatic account switch (Ajustes › Claude Code): evaluated when an account's usage,
// a statusline reading or the settings change (see the handlers below).
const rotation = new AccountRotation({
  settings: () => settings.value.accountRotation,
  accounts: () => accounts.info,
  readings: () => [...checkNow().kept.values()].flat(),
  machines: () => hostOrder.list.map((id) => ({ id, status: hosts.get(id)?.snapshot.status ?? 'connecting' })),
  switchHost: (host, account) => accounts.switchHost(host, account),
  report: (host, event) => reportRotation({ activity, push }, { id: host, name: hosts.get(host)?.name ?? host }, event),
});
// The Gemini limit warning (Ajustes › Antigravity): it only warns, it never switches an account on its own.
const geminiWatch = new GeminiLimitWatch({
  settings: () => settings.value.geminiWarning,
  accounts: () => geminiAccounts.info(),
  hosts: () => [...hosts.values()].map((h) => h.snapshot),
  activity,
  push,
});
const scratchpads = new ScratchpadStore(config.dataDir);
const trello = new TrelloService(config.dataDir);
const github = new GitHubService(config.dataDir);
// The folders of «Nuevo espacio» live in the hub now: a `projects` block becomes one, once.
const migrated = settings.migrateProjects(config.configHosts.map((c) => ({ id: c.host.id, projects: c.projects })));
for (const c of config.configHosts.filter((x) => x.projects)) {
  if (migrated.includes(c.host.id)) console.warn(`[config] ${c.host.id}: la carpeta de «projects» pasa a Ajustes › Carpetas, con sus subcarpetas`);
}
const dictation = new Dictation(config.dictation, config.dataDir);
dictation.setGlossary(settings.value.dictationGlossary);
dictation.setEnabled(settings.value.dictation);

const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? 'warn' }, trustProxy: config.trustProxy });
app.decorateRequest('sessionId', null);
app.decorateRequest('agentHost', null);
app.decorateRequest('accessToken', null);
await app.register(fastifyWebsocket, { options: { maxPayload: 1024 * 1024 } });

// ---------------------------------------------------------------- identity & auth

/** Tailscale serve encodes non-ASCII display names as RFC 2047 (=?utf-8?q?...?=). */
function decodeHeader(v: string | undefined): string | undefined {
  if (!v) return v;
  const m = /^=\?utf-8\?q\?(.*)\?=$/i.exec(v);
  if (!m) return v;
  try {
    return decodeURIComponent(m[1].replace(/_/g, ' ').replace(/=([0-9A-F]{2})/gi, '%$1'));
  } catch {
    return v;
  }
}

declare module 'fastify' {
  interface FastifyRequest {
    /** Password login this request belongs to (method "password"). */
    sessionId: string | null;
    /** The machine whose agent token opened this request (/api/agents/*). */
    agentHost: string | null;
    /** The access token that opened this request (GET /api/status and /api/ext/*). */
    accessToken: AccessToken | null;
  }
}

function identify(req: FastifyRequest) {
  // Behind any proxy other than tailscale serve these headers could be forged.
  const login = passwordAuth ? undefined : (req.headers['tailscale-user-login'] as string | undefined);
  return {
    login,
    userName: passwordAuth ? undefined : decodeHeader(req.headers['tailscale-user-name'] as string | undefined),
    ip: req.ip,
    userAgent: req.headers['user-agent'],
  };
}

/**
 * Browsers attach the tailnet identity to any request from your device, even
 * one made by another site's page. WebSockets and POSTs therefore must come
 * from this app's own origin.
 */
function sameOrigin(req: FastifyRequest): boolean {
  const origin = req.headers.origin;
  if (!origin) return false;
  if (config.allowedOrigins.includes(origin)) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

function tokenOk(req: FastifyRequest): boolean {
  const auth = req.headers.authorization ?? '';
  const got = Buffer.from(auth.replace(/^Bearer\s+/i, ''));
  const want = Buffer.from(config.notifyToken ?? '');
  return config.notifyToken !== null && got.length === want.length && timingSafeEqual(got, want);
}

/** Reachable without a session (method "password"). */
const PUBLIC_API = new Set(['/api/session', '/api/login', '/api/logout', '/api/health']);
/** A rendered HTML page and its folder's files, reached with the page's token instead of the session (pages.ts). */
const PAGE_ROUTE = '/api/page/:token/*';

app.addHook('onRequest', async (req, reply) => {
  if (req.url.startsWith('/api/notify')) {
    if (!tokenOk(req)) return reply.code(401).send({ error: 'token inválido' });
    return;
  }
  // A route a bearer token alone opens (bearerScope of auth.ts), from any origin: a bearer token
  // is no ambient credential another site's page could ride on.
  const scope = bearerScope(req.routeOptions.url, req.url);
  // The status route and the extension's API (a mail client's too): only an access token, read-only
  // or read-write by the request's method. A path of /api/ext/ with no route (one an older extension
  // still calls) gets the same check, then its 404. The status route's CORS preflight carries no token.
  if (scope === 'access') {
    const route = req.routeOptions.url ?? req.url.split('?')[0];
    const isStatus = route === STATUS_ROUTE;
    if (isStatus && req.method === 'OPTIONS') return;
    req.accessToken = accessTokens.check(req.headers.authorization);
    const verdict = accessVerdict(req.accessToken, req.method, route);
    if (verdict.ok) return;
    return (isStatus ? statusHeaders(reply) : reply).code(verdict.status).send(verdict.body);
  }
  // A kit's twb-agent.sh: only a machine's agent token, which names the machine.
  if (scope === 'agent') {
    req.agentHost = agentTokens.hostOf(req.headers.authorization);
    if (!req.agentHost) return reply.code(401).send({ error: 'Token de mensajes entre agentes inválido o revocado' });
    return;
  }
  // No other site's page, nor a rendered page's sandbox, reaches the API: tailscale serve
  // adds the user's identity to their requests too. A page's own files have their route.
  const matched = req.routeOptions.url ?? '';
  if ((matched.startsWith('/api/') || req.url.startsWith('/api/')) && matched !== PAGE_ROUTE && fromAnotherSite(req.headers, config.allowedOrigins)) {
    return reply.code(403).send({ error: 'origen no permitido' });
  }
  if (passwordAuth) {
    req.sessionId = sessions.check(readCookie(req));
    // Decided on the matched route, not the raw URL, so no spelling of a path slips past.
    // The app itself (static files: HTML, JS, icons) is public: it shows its own login screen.
    // A rendered page's requests never carry the cookie: its route checks its own token.
    const route = req.routeOptions.url ?? '';
    const open = PUBLIC_API.has(route) || route === '/*' || route === '/' || route === PAGE_ROUTE;
    if (!open && !req.sessionId) return reply.code(401).send({ error: 'Inicia sesión' });
  } else if (typeof req.headers['tailscale-user-login'] === 'string' && req.headers['tailscale-user-login']) {
    const login = req.headers['tailscale-user-login'];
    if (config.auth.allowedLogins.length && !config.auth.allowedLogins.includes(login)) {
      return reply.code(403).send(`Acceso denegado para ${login}`);
    }
  } else if (!config.auth.allowWithoutTailscale) {
    return reply.code(401).send('Solo se puede acceder a través de tailscale serve');
  }
  if ((req.method === 'POST' || req.headers.upgrade) && !sameOrigin(req)) {
    return reply.code(403).send({ error: 'origen no permitido' });
  }
});

// ---------------------------------------------------------------- app websocket

const clients = new Map<string, WebSocket>();
/** Cuts the app and terminal sockets that died without closing (see heartbeat.ts). */
const heartbeat = new Heartbeat();
/** Open sockets (app and terminals) of each password login, closed when it is revoked. */
const sessionSockets = new Map<string, Set<WebSocket>>();

function bindSession(req: FastifyRequest, ws: WebSocket): void {
  const id = req.sessionId;
  if (!id) return;
  const set = sessionSockets.get(id) ?? new Set<WebSocket>();
  set.add(ws);
  sessionSockets.set(id, set);
  ws.on('close', () => {
    set.delete(ws);
    if (!set.size) sessionSockets.delete(id);
  });
}

/** Ends what closed sessions left open: their sockets, and the pages they rendered. */
function closeSessions(ids: string[]): void {
  pages.dropSessions(ids);
  for (const id of ids) {
    for (const ws of sessionSockets.get(id) ?? []) ws.close(4401, 'Sesión cerrada');
    sessionSockets.delete(id);
  }
}

function send(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
}
function broadcast(msg: ServerMessage): void {
  const json = JSON.stringify(msg);
  for (const ws of clients.values()) if (ws.readyState === ws.OPEN) ws.send(json);
}

// ---------------------------------------------------------------- statusline readings, checked (limits-check.ts)

// The panel gets the machines without the statusline readings published under the
// wrong account or under a removed one, and the accounts with the machines that
// published the wrong ones. Both depend on the machines and on the hub's readings of
// the accounts, so a change on either side re-sends the other when what the panel last
// got of it moved.

/** What every browser last got: each host's kept readings and every account's machines. */
const sent = new SentLimits();

function checkNow(): LimitsCheck {
  return checkLimits([...hosts.values()].map((h) => h.snapshot), accounts.info.list, Math.floor(Date.now() / 1000), accounts.removedEmails());
}

function hostView(info: HostInfo, check: LimitsCheck): HostInfo {
  const kept = check.kept.get(info.id);
  const view = info.limits && kept ? { ...info, limits: kept } : info;
  return closedNotices.has(info.id) ? { ...view, offlineNoticeClosed: true } : view;
}

function treeView(check: LimitsCheck): HostInfo[] {
  return hostOrder.list.map((id) => hostView(hosts.get(id)!.snapshot, check));
}

function accountsView(check: LimitsCheck, info: AccountsInfo = accounts.info): AccountsInfo {
  return { ...info, list: info.list.map((a) => ({ ...a, mislabelledOn: check.mislabelledOn.get(a.id) ?? [] })) };
}

function broadcastHost(info: HostInfo, check: LimitsCheck): void {
  const view = hostView(info, check);
  sent.sentHost(view.id, view.limits);
  broadcast({ t: 'host', host: view });
}

function broadcastTree(check: LimitsCheck): void {
  const list = treeView(check);
  for (const h of list) sent.sentHost(h.id, h.limits);
  broadcast({ t: 'tree', hosts: list });
}

function broadcastSpaceOrder(): void {
  broadcast({ t: 'spaceOrder', spaces: spaceOrder.list });
}

/** A machine's load to every panel; null once it is no longer read. */
function broadcastStats(id: string, stats: MachineStats | null): void {
  if (stats) lastStats.set(id, stats);
  else lastStats.delete(id);
  broadcast({ t: 'machineStats', host: id, stats });
}

function broadcastAccounts(check: LimitsCheck, info?: AccountsInfo): void {
  sent.sentAccounts(check);
  broadcast({ t: 'accounts', info: accountsView(check, info) });
}

/** The machines' load settings, as each reader takes them. */
function statsConfig(value: HubSettings): StatsConfig {
  return { show: value.machineStatsShow, intervalMs: value.machineStatsInterval * 1000 };
}

/** A machine joins the hub: watched from now on (started once the hub listens, or at once after). */
function attachHost(saved: SavedHost): HostMonitor {
  const host = new HostMonitor(hostConfig(saved), config);
  host.limitsInStatusLine = settings.value.limitsInStatusLine;
  host.windowTitles = settings.value.windowTitles;
  host.openspec = settings.value.openspec;
  host.noticedPanes = (serverPid) => push.askingPanes(host.id, serverPid);
  new TempFolders(host);
  const reader = new MachineStatsReader(host, (stats) => broadcastStats(host.id, stats));
  reader.configure(statsConfig(settings.value));
  statsReaders.set(host.id, reader);
  let wasOk = false;
  host.on('change', (info: HostInfo) => {
    const renamed = spaceRenames.see(info);
    if (renamed.length) settings.renameSpacePalettes(renamed, spaceOrder.namesElsewhere(info.id));
    if (spaceOrder.see(info)) broadcastSpaceOrder();
    // Ahead of the broadcast, which tells whether the machine's notice is closed.
    closedNotices.see(info);
    const check = checkNow();
    broadcastHost(info, check);
    if (sent.accountsChanged(check)) broadcastAccounts(check);
    // Which machines are connected decides whether a Copilot account says why its reading failed.
    copilotUsage.recheck();
    let added = false;
    for (const l of check.kept.get(info.id) ?? []) added = usage.add(l) || added;
    // What agy's statusline published of the Gemini accounts' quota goes to the forecast too, and an agy pane
    // signed in with another account than the machine's is a login the hub has not seen.
    const geminiAdded = feedGeminiQuota(info, geminiAccounts.store, usage, () => geminiAccounts.changed());
    if (agyAccountWatch.differs(info, geminiAccounts.store)) void geminiAccounts.inspect(info.id, true);
    geminiWatch.check();
    push.settle((a) => a.kind === 'pane' && a.host === info.id && paneResolved(a, info));
    if (added || geminiAdded) broadcast({ t: 'usage', samples: usage.list });
    // A new statusline reading, or a machine that just connected (it may be due a switch).
    const connected = info.status === 'ok' && !wasOk;
    const statusChanged = (info.status === 'ok') !== wasOk;
    wasOk = info.status === 'ok';
    if (added || connected) void rotation.evaluate();
    // The board's tasks in Doing follow their windows; a machine that connects or drops, or a new usage reading, may move the queue.
    void board.machineChanged(info.id, info).then(() => {
      // A tmux server that restarted ends the team permissions of its windows.
      teamPermissions.sync();
      // Once the board has followed the windows: the links are those of each task's branch.
      void taskLinks.machineChanged(info);
      if (added || statusChanged) void board.check();
    });
  });
  host.on('transition', (t) => {
    // First: a pane that works again drops the finished turn it had.
    familyNotices.onTransition(t);
    notifier.onTransition(t);
    activity.onTransition(t);
    messenger.wake();
    void taskLinks.turnEnded(t);
  });
  hosts.set(host.id, host);
  accounts.watch(host);
  geminiAccounts.watch(host);
  return host;
}

/** A machine leaves the hub (removed, or about to be replaced by its edited self). */
function detachHost(id: string): void {
  const host = hosts.get(id);
  if (!host) return;
  host.stop();
  statsReaders.get(id)?.stop();
  statsReaders.delete(id);
  if (lastStats.has(id)) broadcastStats(id, null);
  host.removeAllListeners();
  host.exec.closeMaster();
  hosts.delete(id);
  sent.forget(id);
  agyAccountWatch.forget(id);
}

for (const saved of machines.list) attachHost(saved);
// The notices close once what they depend on is resolved (open-notices.ts): a pane's as its machine
// changes (attachHost) or leaves the panel, a message's as the messages do, and those of «Actividad»
// as a device opens it.
push.resolvedPane = (about) => paneResolved(about, hosts.get(about.host)?.snapshot);
push.on('change', () => broadcast({ t: 'openNotices', ...push.openNotices() }));
const settleMessageNotices = () => push.settle((a) => a.kind === 'message' && agentMessages.get(a.id)?.status !== 'pending');
// Those the last run left open, decided or expired since.
settleMessageNotices();
activity.on('add', (event: ActivityEvent) => broadcast({ t: 'activityAdd', event }));
const agentMail = mailRelay(agentMessages, broadcast);
agentMessages.on('change', () => {
  // Before those that wait, so that an accepted message is never in neither list.
  agentMail.changed();
  broadcast({ t: 'agentMessages', list: awaitingOwner() });
  settleMessageNotices();
});
agentRules.on('change', () => broadcast({ t: 'agentRules', rules: agentRules.list }));
const settleLaunchNotices = () => push.settle((a) => a.kind === 'launch' && agentLaunches.get(a.id)?.status !== 'pending');
settleLaunchNotices();
agentLaunches.on('change', () => {
  broadcast({ t: 'agentLaunches', list: awaitingLaunches() });
  settleLaunchNotices();
});
agentTeams.on('change', () => broadcast({ t: 'agentTeams', teams: agentTeams.teams }));
scratchpads.on('change', (pads: Scratchpads) => broadcast({ t: 'scratchpads', pads }));
accounts.on('change', (info: AccountsInfo) => {
  const check = checkNow();
  broadcastAccounts(check, info);
  for (const id of sent.hostsChanged(check)) broadcastHost(hosts.get(id)!.snapshot, check);
  // The hub's readings feed the forecast too, keyed like the statusline's: by email,
  // so only when no other account shares it.
  let added = false;
  for (const a of info.list) {
    const u = a.usage;
    if (!u?.fiveHour || !u.sevenDay || info.list.some((b) => b !== a && b.email === a.email)) continue;
    added = usage.add({ fiveHour: u.fiveHour, sevenDay: u.sevenDay, updatedAt: u.t, account: a.email }) || added;
  }
  if (added) broadcast({ t: 'usage', samples: usage.list });
  void rotation.evaluate();
  void board.check();
});
relayGeminiAccounts(geminiAccounts, broadcast);
copilotUsage.on('change', (info) => broadcast({ t: 'copilotAccounts', info }));
// A pending switch whose agy can be restarted: «Actividad» says it (and a push, when a working pane held it back), and the owner taps «Reiniciar agy».
geminiAccounts.on('restartable', (ready: RestartableSwitch) => reportGeminiRestart({ activity, push }, { id: ready.host, name: hosts.get(ready.host)?.name ?? ready.host }, ready));
// A reading of the hub's own: the forecast gets it as the Claude loop's readings do, and the warning looks at it.
geminiUsage.on('reading', () => {
  broadcast({ t: 'usage', samples: usage.list });
  geminiWatch.check();
});
conns.on('change', (list) => broadcast({ t: 'connections', list }));
updates.on('change', (info) => broadcast({ t: 'updates', info }));
settings.on('change', (value) => {
  for (const host of hosts.values()) {
    host.limitsInStatusLine = value.limitsInStatusLine;
    host.windowTitles = value.windowTitles;
    host.openspec = value.openspec;
    void host.refresh();
  }
  // Every value hidden: each reader says its machine's load is gone; a value shown again reads at once; a new interval reschedules.
  for (const reader of statsReaders.values()) reader.configure(statsConfig(value));
  dictation.setGlossary(value.dictationGlossary);
  dictation.setEnabled(value.dictation);
  broadcast({ t: 'settings', settings: value });
  void rotation.evaluate();
  geminiWatch.check();
  // New limits, the pause, a folder removed: the queue may launch or wait otherwise.
  void board.check();
});

// Windows closed along with their worktrees: each deletion goes to «Actividad», a failed one to a push too.
const removals = new WorktreeRemovals(config.dataDir);
removals.on('done', (done: RemovalDone) => reportRemoval({ activity, push }, done));

dictation.on('change', (info) => broadcast({ t: 'dictation', info }));
updates.start();

/**
 * A ✅ (done, unseen) pane looked at in the web app for a moment counts as seen,
 * as when tmux focuses it: the host script turns it into 🤖 and the pending list clears.
 */
function markSeen(connId: string, hostId: string, paneId: string): void {
  const host = hosts.get(hostId);
  if (!host || !/^%\d+$/.test(paneId) || host.findPane(paneId)?.pane.state !== 'done') return;
  setTimeout(() => {
    const c = conns.get(connId);
    if (!c?.visible || c.view?.host !== hostId || c.view.pane !== paneId) return;
    if (host.findPane(paneId)?.pane.state !== 'done') return;
    markTurnsSeen(host, [paneId]).catch(() => {});
  }, 1500);
}

/** A host's folders for «Nuevo espacio», what is typed into a space opened there, and whether its kit keeps the browser extension. */
function machineFolders(host: HostMonitor): MachineFolders {
  return {
    folders: settings.value.folders[host.id] ?? [],
    command: settings.value.commands[host.id] ?? DEFAULT_COMMAND,
    save: (folders: SavedFolder[]) => settings.update({ folders: { [host.id]: folders } }),
    browserExtension: settings.value.browserExtension[host.id],
    saveBrowserExtension: (dir: string | null) => settings.setBrowserExtension(host.id, dir),
    issueAgentToken: () => issueAgentToken(host),
  };
}

/**
 * A body that stores a launch (a task, an automation, a scheduled message), with its machine's
 * agent in it when it names none (see withMachineAgent): the stores keep an explicit agent, and
 * one saved without goes to Claude Code only when it is read from a file written before agents.
 */
function withHostAgent(body: unknown): unknown {
  const host = body && typeof body === 'object' ? (body as { host?: unknown }).host : undefined;
  return typeof host === 'string' ? withMachineAgent(body, settings.value.commands[host] ?? DEFAULT_COMMAND) : body;
}

/**
 * Gives a machine a new agent token, after its kit was installed or updated: written there first,
 * then kept, so the machine never lacks the token the hub expects. A failure leaves the old one and
 * the kit as it is: the machine can still be messaged, its agents only cannot send.
 */
async function issueAgentToken(host: HostMonitor): Promise<void> {
  const token = AgentTokenStore.make();
  try {
    await writeAgentToken(host, token);
    agentTokens.set(host.id, token);
    console.log(`[agentes] token nuevo para ${host.id}`);
  } catch (err) {
    console.warn(`[agentes] no se pudo dar el token a ${host.id}: ${(err as Error).message}`);
  }
}

// ---------------------------------------------------------------- automations

/**
 * A task the hub launches on its own (an automation run, a scheduled message, a task of the
 * board, which passes the card or issue it is about): its machine has to be in the panel and connected.
 * It answers once the agent runs, so the machine is read again as soon as the line is typed too, and
 * the new window is seen while its agent starts.
 */
async function launchOnHost(hostId: string, req: Omit<ExtLaunchRequest, 'host'>, item?: Promise<TaskItem | null>, onTyped?: (at: LaunchedAt) => void): Promise<ExtLaunchResult> {
  const host = hosts.get(hostId);
  if (!host) throw new Error(`No existe la máquina «${hostId}»`);
  if (host.snapshot.status !== 'ok') throw new Error(`${host.name} no está conectada`);
  const result = await launchTask(host, machineFolders(host), req, {
    item,
    onTyped: (at) => {
      // Told first: the board gives that window no card of its own when the reading shows it.
      onTyped?.(at);
      void host.refresh();
    },
  });
  await host.refresh();
  return result;
}

const automations = new Automations(config.dataDir, {
  launch: (a, req, onTyped) => launchOnHost(a.host, req, undefined, onTyped),
  paneState: (hostId, pane) => {
    const ctx = hosts.get(hostId)?.findPane(pane);
    return ctx ? ctx.pane.state : undefined;
  },
  serverPid: (hostId) => hosts.get(hostId)?.snapshot.serverPid,
});
// A run that did not launch says so on the phone: nobody is watching when it should have.
automations.on('run', (a: Automation, run: AutomationRun) => reportAutomationRun({ activity, push }, hosts.get(a.host), a, run));
// Started once listened to: it tells first the runs a stopped hub left being launched.
automations.start();

// ---------------------------------------------------------------- scheduled messages

const scheduled = new ScheduledMessages(config.dataDir, {
  launch: (m, req, onTyped) => launchOnHost(m.host, req, undefined, onTyped),
  check: (hostId, target) => {
    const host = hosts.get(hostId);
    if (!host) return `No existe la máquina «${hostId}»`;
    if (!(settings.value.folders[hostId] ?? []).some((f) => f.path === target.folder)) return `Esa carpeta no está entre las de ${host.name}`;
    return null;
  },
});
scheduled.start();

// ---------------------------------------------------------------- the «Agentes» board

/** Each machine as the queue sees it: whether it answers, its folders and whether its account is past a threshold. */
function queueMachines(): QueueMachine[] {
  const info = accounts.info;
  const readings = [...checkNow().kept.values()].flat();
  const now = Math.floor(Date.now() / 1000);
  return hostOrder.list.flatMap((id) => {
    const host = hosts.get(id);
    if (!host) return [];
    const past = machineAccountPast(id, info, readings, settings.value.accountRotation, now);
    return [
      {
        id,
        name: host.name,
        connected: host.snapshot.status === 'ok',
        folders: (settings.value.folders[id] ?? []).map((f) => f.path),
        accountPast: past ? accountPastReason(host.name, past) : undefined,
      },
    ];
  });
}

const board = new TaskBoard(config.dataDir, {
  settings: () => settings.value.tasks,
  teams: agentTeams,
  repoOf: async (id, target) => {
    const host = hosts.get(id);
    return host && folderRepo(host.exec, target);
  },
  machines: queueMachines,
  agentPrompt: (task) => launcher.agentPrompt(task),
  pendingMessages: awaitingOwner,
  snapshot: (id) => hosts.get(id)?.snapshot,
  launch: (hostId, req, item, onTyped) => launchOnHost(hostId, req, item, onTyped),
  ready: (kind) => {
    switch (kind) {
      case 'trello':
        if (!trello.configured) throw new TrelloSetupError('El panel no tiene cuenta de Trello: añade la API key y el token en Ajustes › Trello.');
        break;
      case 'github':
        if (!github.configured) throw new GitHubSetupError('El panel no tiene cuenta de GitHub: añade un token en Ajustes › GitHub.');
        break;
      case 'mail': // the hub never reads an email: no account needed
      case 'own': // nothing outside twb behind it
        break;
      default: {
        const unhandled: never = kind;
        return unhandled;
      }
    }
  },
  trello: {
    readCard: (id) => trello.readCard(id),
    afterLaunch: (read, r) => trello.afterLaunch(read, r),
    afterDone: (id) => trello.afterDone(id),
  },
  github: {
    readForLaunch: (repo, number) => github.readForLaunch(repo, number),
    afterLaunch: (read, r) => github.afterLaunch(read, r),
    afterDone: (repo, number) => github.afterDone(repo, number),
  },
});
// A message that starts or stops waiting moves its sender's card.
agentMessages.on('change', () => board.messagesChanged());
board.on('change', (tasks: BoardTask[]) => {
  broadcast({ t: 'tasks', tasks, now: Date.now() });
  // A task added, edited, moved or removed may free a place in the queue.
  void board.check();
  // A card that reaches Done ends its team permission.
  teamPermissions.sync();
});
board.on('launch', (t: BoardTask, r: ExtLaunchResult) => {
  // An agent's launch is recorded as such (agent-launcher.ts).
  if (t.origin.kind === 'agent') return;
  activity.add({ kind: 'launch', source: 'board', host: r.host, hostName: r.hostName, space: r.space, window: r.window, windowName: r.windowName, pane: r.pane, text: t.worktree || undefined });
});
const launcher = new AgentLauncher({
  hosts,
  launches: agentLaunches,
  board,
  teams: teamPermissions,
  settings: () => settings.value.tasks,
  machines: queueMachines,
  stats: (id) => lastStats.get(id),
  machineFolders,
  sender: (host, from) => messenger.sender(host, from),
  tokens: agentTokens,
  push,
  activity,
  wake: () => messenger.wake(),
  placeSpace: placeSpaceBelow,
  listed: listedSpaces,
});
board.start();
/** The pull requests, issue and card of each task's branch (task-links.ts). */
const taskLinks = new TaskLinks({
  tasks: () => board.list,
  save: (id, links) => board.setLinks(id, links),
  snapshot: (id) => hosts.get(id)?.snapshot,
  context: async (id, folder) => {
    const host = hosts.get(id);
    if (!host) throw new Error('Esa máquina ya no está en el panel');
    return parseContext(await host.exec.shell(contextScript(folder)));
  },
  github,
  trello,
  panels: () => clients.size > 0,
});
taskLinks.start();
scheduled.on('change', (list: ScheduledMessage[]) => broadcast({ t: 'scheduled', list }));
// A message that did not launch says so on the phone, as an automation does: nobody is watching at its time.
scheduled.on('run', (m: ScheduledMessage) => reportScheduledRun({ activity, push }, hosts.get(m.host), m));

// The panel's socket decides for the owner what agents ask and their team permissions, so it takes no token.
app.get('/ws', { websocket: true, ...panelOnly }, (ws, req) => {
  bindSession(req, ws);
  heartbeat.watch(ws);
  const conn = conns.add(identify(req));
  clients.set(conn.id, ws);
  send(ws, { t: 'welcome', clientId: conn.id, vapidPublicKey: push.publicKey });
  const check = checkNow();
  send(ws, { t: 'spaceOrder', spaces: spaceOrder.list });
  send(ws, { t: 'tree', hosts: treeView(check) });
  for (const [host, stats] of lastStats) send(ws, { t: 'machineStats', host, stats });
  send(ws, { t: 'connections', list: conns.list() });
  send(ws, { t: 'usage', samples: usage.list });
  send(ws, { t: 'updates', info: updates.info });
  send(ws, { t: 'settings', settings: settings.value });
  send(ws, { t: 'machines', info: machinesInfo() });
  send(ws, { t: 'dictation', info: dictation.info });
  send(ws, { t: 'accounts', info: accountsView(check) });
  send(ws, geminiAccountsMessage(geminiAccounts));
  send(ws, { t: 'copilotAccounts', info: copilotUsage.info() });
  send(ws, { t: 'activity', events: activity.list.slice(0, 400) });
  send(ws, { t: 'scratchpads', pads: scratchpads.pads });
  send(ws, { t: 'scheduled', list: scheduled.list });
  send(ws, { t: 'tasks', tasks: board.list, now: Date.now() });
  send(ws, agentMail.current());
  send(ws, { t: 'agentMessages', list: awaitingOwner() });
  send(ws, { t: 'agentRules', rules: agentRules.list });
  send(ws, { t: 'agentLaunches', list: awaitingLaunches() });
  send(ws, { t: 'agentTeams', teams: agentTeams.teams });
  send(ws, { t: 'openNotices', ...push.openNotices() });

  ws.on('message', async (raw) => {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }
    const host = msg.t === 'action' ? hosts.get(msg.host) : undefined;
    try {
      switch (msg.t) {
        case 'hello':
          conns.update(conn.id, { visible: msg.visible });
          break;
        case 'ping':
          send(ws, { t: 'pong' });
          break;
        case 'view':
          conns.update(conn.id, { view: msg.view, visible: msg.visible });
          if (msg.view?.pane && msg.visible) markSeen(conn.id, msg.view.host, msg.view.pane);
          break;
        case 'presence':
          conns.update(conn.id, { present: msg.present === true });
          break;
        case 'pushEndpoint':
          conns.setPushEndpoint(conn.id, typeof msg.endpoint === 'string' && /^https:\/\/\S{1,2000}$/.test(msg.endpoint) ? msg.endpoint : null);
          break;
        case 'hostOrder':
          if (!Array.isArray(msg.hosts)) break;
          hostOrder.set(msg.hosts.map(String));
          broadcast({ t: 'hostOrder', hosts: hostOrder.list });
          break;
        case 'moveSpace': {
          const move = spaceMove(msg, (id) => hosts.has(id));
          if (!move) throw new Error(SPACE_LIST_CHANGED);
          const moved = spaceOrder.move(move.space, move.before);
          send(ws, { t: 'result', id: msg.id, ok: true });
          if (moved) broadcastSpaceOrder();
          break;
        }
        case 'closeOfflineNotice': {
          const lost = hosts.get(msg.host);
          if (!lost) throw new Error('Máquina desconocida');
          const closed = closedNotices.close(lost.snapshot);
          send(ws, { t: 'result', id: msg.id, ok: true });
          if (closed) broadcastHost(lost.snapshot, checkNow());
          break;
        }
        case 'updateCheck':
          updates.setEnabled(msg.enabled === true);
          break;
        case 'updateDismiss':
          if (typeof msg.version === 'string') updates.dismiss(msg.version);
          break;
        case 'settings':
          if (msg.settings && typeof msg.settings === 'object') settings.update(msg.settings);
          break;
        case 'mute':
          settings.mute(msg.hours, Date.now());
          break;
        case 'unmute':
          settings.unmute();
          break;
        case 'spacePalette': {
          // The space is named, not numbered: tmux ids start over with the machine, its names come back with continuum.
          const choice = spacePaletteChoice(msg);
          if (choice) settings.setSpacePalette(choice.session, choice.palette);
          break;
        }
        case 'agentDecide':
          if (isDecision(msg.decision)) decideAsked(msg.id, msg.decision);
          break;
        case 'agentTeamRevoke':
          teamPermissions.revoke(msg.id);
          break;
        case 'agentRuleRevoke':
          messenger.revokeRule(msg.id);
          break;
        case 'activitySeen':
          push.settle((a) => a.kind === 'activity');
          break;
        case 'action': {
          if (!host) throw new Error('Máquina desconocida');
          const { id, t: _t, host: _h, ...op } = msg;
          let data: unknown;
          try {
            data =
              op.op === 'launchTask'
                ? // The owner goes to the window: a worktree hook is not waited for.
                  logLaunch(await launchTask(host, machineFolders(host), { ...op, prompt: op.prompt ?? '' }, { attended: true }), 'panel', op.worktree)
                : op.op === 'listBranches'
                  ? await listBranches(host, machineFolders(host), op.target)
                  : (op.op === 'killWindow' || op.op === 'killSession') && op.worktrees !== undefined
                    ? await removals.close(host, op, () => runAction(host, op))
                    : await runAction(host, op, updates.info.latest?.version ?? null, machineFolders(host));
          } catch (err) {
            // The panel may be showing what it expected (a reorder applied at once): the real tree replaces it now.
            if (!READ_ONLY_OPS.has(op.op)) await host.refresh().catch(() => {});
            throw err;
          }
          if (!READ_ONLY_OPS.has(op.op)) await host.refresh();
          send(ws, { t: 'result', id, ok: true, data });
          break;
        }
        case 'account': {
          const { id, t: _t, ...op } = msg;
          send(ws, { t: 'result', id, ok: true, data: await accounts.run(op) });
          break;
        }
        case 'gemini':
          // It answers its own errors: `req` is what pairs the answer with the request.
          await handleGeminiMessage(geminiAccounts, msg, (m) => send(ws, m));
          break;
      }
    } catch (err) {
      if (msg.t === 'action' || msg.t === 'account' || msg.t === 'moveSpace' || msg.t === 'closeOfflineNotice') {
        send(ws, { t: 'result', id: msg.id, ok: false, error: (err as Error).message, code: err instanceof NeedsLoginError ? err.code : undefined });
      } else app.log.warn(err);
    }
  });

  ws.on('close', () => {
    clients.delete(conn.id);
    conns.remove(conn.id);
  });
});

app.get('/ws/term', { websocket: true }, (ws, req) => {
  bindSession(req, ws);
  heartbeat.watch(ws);
  const q = req.query as Record<string, string>;
  const host = hosts.get(q.host);
  if (!host) return ws.close(1008, 'máquina desconocida');
  openTerminal(ws, host, { session: q.session, window: q.window, pane: q.pane, cols: Number(q.cols), rows: Number(q.rows), clientId: q.client }, conns);
});

/**
 * Dictation: the panel streams what the owner says (16 kHz 16-bit mono, converted by the browser)
 * while they talk, and the hub types each phrase into the pane as it is heard; when they stop, it
 * cleans the whole transcript and replaces the typed text on Claude Code (live-dictation.ts).
 */
app.get('/ws/dictate', { websocket: true }, (ws, req) => {
  bindSession(req, ws);
  heartbeat.watch(ws);
  const q = req.query as Record<string, string | undefined>;
  const host = q.host ? hosts.get(q.host) : undefined;
  const refuse = (error: string) => {
    ws.send(JSON.stringify({ t: 'error', error } satisfies DictateServerMessage));
    ws.close();
  };
  if (!host || !/^%\d+$/.test(q.pane ?? '')) return refuse('Petición inválida');
  if (!host.findPane(q.pane!)) return refuse('El panel ya no existe');
  if (dictation.info.state !== 'ready') return refuse('El dictado no está listo');
  openDictation(ws, {
    host,
    pane: q.pane!,
    openSpeech: (handlers) => dictation.openSpeech(handlers),
    dictation,
    settings: settings.value,
  });
});

// ---------------------------------------------------------------- HTTP API

const UPLOAD_MAX = 25 * 1024 * 1024;
app.addContentTypeParser('application/octet-stream', { parseAs: 'buffer', bodyLimit: UPLOAD_MAX }, (_req, body, done) => done(null, body));

/**
 * A file for Claude (a screenshot from the phone...): saved on the pane's machine
 * and its path typed into the pane as a paste, without Enter. Claude Code turns a
 * pasted image path into an attachment.
 */
app.post('/api/upload', { bodyLimit: UPLOAD_MAX }, async (req, reply) => {
  const q = req.query as Record<string, string | undefined>;
  const host = q.host ? hosts.get(q.host) : undefined;
  if (!host || !/^%\d+$/.test(q.pane ?? '') || !Buffer.isBuffer(req.body)) return reply.code(400).send({ error: 'Petición inválida' });
  if (!host.findPane(q.pane!)) return reply.code(404).send({ error: 'El panel ya no existe' });
  const path = `${UPLOAD_DIR}/${uploadName(q.name, new Date(), randomBytes(2).toString('hex'))}`;
  try {
    await host.exec.shell(`umask 077 && mkdir -p ${UPLOAD_DIR} && cat > ${shq(path)}`, 120_000, req.body);
    await pasteIntoPane(host.exec, q.pane!, `${path} `, { submit: false });
  } catch (err) {
    return reply.code(502).send({ error: `No se pudo subir a ${host.name}: ${(err as Error).message}` });
  }
  console.log(`[upload] ${host.id} ${q.pane}: ${path} (${Math.round(req.body.length / 1024)} KB)`);
  return { path };
});

/** Screens of every pane for the windows grid, or with `pane=<machine>:<pane>` of one for the detail of a task, polled while it is shown (only what changed since `since`). */
app.get('/api/previews', async (req, reply) => {
  const q = req.query as { since?: string; pane?: unknown };
  const since = Number(q.since) || 0;
  if (q.pane === undefined) return previews.get(since);
  const only = paneKey(q.pane);
  if (!only) return reply.code(400).send({ error: 'Panel no válido' });
  return previews.get(since, only);
});

app.get('/api/health', async (req) => healthAnswer({ commit: updates.commit, passwordAuth, sessionId: req.sessionId, hosts: hosts.values() }));

// ---------------------------------------------------------------- browser extension

/** Settings › Tokens de acceso: the list, without the hashes. Only the panel's session reaches it (no access token opens it). */
app.get('/api/tokens', async () => accessTokens.list());
/** A new token with a name and a permission. The only time the token is shown. */
app.post('/api/tokens', async (req, reply) => {
  const body = (req.body ?? {}) as { name?: unknown; access?: unknown };
  try {
    const made = accessTokens.make(String(body.name ?? ''), body.access as AccessLevel);
    console.log(`[tokens] token nuevo «${made.entry.name}» (${made.entry.access === 'write' ? 'lectura y escritura' : 'solo lectura'})`);
    return made;
  } catch (err) {
    return reply.code(400).send({ error: (err as Error).message });
  }
});
app.post('/api/tokens/:id/revoke', async (req, reply) => {
  const { id } = req.params as { id: string };
  const entry = accessTokens.list().find((t) => t.id === id);
  if (!entry || !accessTokens.revoke(id)) return reply.code(404).send({ error: 'Token desconocido' });
  console.log(`[tokens] token «${entry.name}» revocado`);
  return accessTokens.list();
});

/** A client checks its URL and token (the extension's options page): what the token may do. */
app.get('/api/ext/ping', async (req) => ({ ok: true, access: req.accessToken!.access }));

// ---------------------------------------------------------------- read-only status

/** Any origin may read the status route: no cookie or identity rides on it, only its token. */
function statusHeaders(reply: FastifyReply): FastifyReply {
  return reply.header('Access-Control-Allow-Origin', '*').header('Cache-Control', 'no-store');
}

/**
 * The Claude panes that wait or work on every machine, the machines' load, the accounts' limits
 * and the board's open tasks, for a program outside the panel (status.ts). Asked often: it reads
 * memory and logs nothing.
 */
app.get(STATUS_ROUTE, async (_req, reply) => {
  statusHeaders(reply);
  const check = checkNow();
  return hubStatus(treeView(check), board.list, Date.now(), lastStats, accountsView(check).list, settings.value.folders, geminiAccounts.info().accounts, settings.value.spacePalettes, spaceOrder.list) satisfies HubStatus;
});
/** The CORS preflight of a page that sends the token from another origin. */
app.options(STATUS_ROUTE, async (_req, reply) =>
  statusHeaders(reply)
    .header('Access-Control-Allow-Methods', 'GET')
    .header('Access-Control-Allow-Headers', 'Authorization')
    .header('Access-Control-Max-Age', '600')
    .code(204)
    .send(),
);

/** Where a task can go on every machine, with each one's tasks in course against its limit. */
const launchTargets = () =>
  extTargets(hostOrder.list.map((id) => hosts.get(id)!), machineFolders, (id) => machineLoad(board.list, settings.value.tasks, id));

/** Where the extension can launch a task: every machine's open spaces and folders, and `tempTasks` when a task can go in a temporary folder. */
app.get('/api/ext/targets', launchTargets);

/** The branches of origin of a launch target's repository (?host&session&folder&sub), for a new worktree's base. */
app.get('/api/ext/branches', async (req, reply) => {
  const q = req.query as Partial<Record<'host' | 'session' | 'folder' | 'sub', unknown>>;
  const host = typeof q.host === 'string' ? hosts.get(q.host) : undefined;
  if (!host) return reply.code(400).send({ error: 'Máquina desconocida' });
  const session = typeof q.session === 'string' && q.session ? q.session : undefined;
  const folder = typeof q.folder === 'string' && q.folder ? q.folder : undefined;
  const sub = typeof q.sub === 'string' && q.sub ? q.sub : undefined;
  if (!session && !folder) return reply.code(400).send({ error: 'Falta el destino' });
  try {
    return await listBranches(host, machineFolders(host), folder ? { folder, sub } : { session });
  } catch (err) {
    // A command that failed on the machine is its failure; anything else, a target it does not have.
    return reply.code(err instanceof TmuxError ? 502 : 400).send({ error: (err as Error).message });
  }
});

/** A task launched, in the activity. */
function logLaunch(r: ExtLaunchResult, source: NonNullable<ActivityEvent['source']>, text?: string): ExtLaunchResult {
  activity.add({ kind: 'launch', source, host: r.host, hostName: r.hostName, space: r.space, window: r.window, windowName: r.windowName, pane: r.pane, text: text || undefined });
  return r;
}

/** An error of a route about a card or an issue: one fixed in the settings says so (setup), for the extension to offer it. */
function itemError(reply: FastifyReply, err: unknown) {
  const { status, body } = workItemError(err);
  return reply.code(status).send(body);
}

/** An error of a route of the board: its own status, or the one of the card's or issue's service. */
function boardError(reply: FastifyReply, err: unknown) {
  if (err instanceof BoardError) return reply.code(err.status).send({ error: err.message });
  return itemError(reply, err);
}

/** A task from an access token (the extension, a mail client), on the card, issue or email it is on, never one written by hand: queued or launched at once, as from the panel. */
app.post('/api/ext/tasks', async (req, reply) => {
  try {
    return await board.add(withHostAgent(req.body ?? {}), EXT_KINDS);
  } catch (err) {
    return boardError(reply, err);
  }
});

/** Whether the panel has a Trello account, for the extension's options. */
app.get('/api/ext/trello', async () => trello.info());

/** A card and the prompt template, for the extension's dialog. */
app.get('/api/ext/card/:id', async (req, reply) => {
  try {
    return { card: await trello.card((req.params as { id: string }).id), promptTemplate: settings.value.trelloPromptTemplate } satisfies TrelloCardContext;
  } catch (err) {
    return itemError(reply, err);
  }
});

/** Whether the panel has a GitHub account, for the extension's options. Never the token. */
app.get('/api/ext/github', async () => github.info());

/** An issue (?repo=owner/name&number=n) and the prompt template, for the extension's dialog. */
app.get('/api/ext/issue', async (req, reply) => {
  const q = req.query as { repo?: unknown; number?: unknown };
  try {
    return { issue: await github.issue(q.repo, q.number), promptTemplate: settings.value.githubPromptTemplate } satisfies GitHubIssueContext;
  } catch (err) {
    return itemError(reply, err);
  }
});

// ---------------------------------------------------------------- GitHub in the panel

app.get('/api/github', async (req) => github.info((req.query as { fresh?: string }).fresh === '1'));

app.post('/api/github', async (req, reply) => {
  try {
    return await github.set(((req.body ?? {}) as { token?: unknown }).token);
  } catch (err) {
    return reply.code(400).send({ error: (err as Error).message });
  }
});

app.post('/api/github/forget', async () => github.forget());

/** The repositories of the hub's GitHub account, the latest updated first, for the explorer of «Agentes». */
app.get('/api/github/repos', async (_req, reply) => {
  try {
    return await github.repos();
  } catch (err) {
    return itemError(reply, err);
  }
});

/** A repository's open issues, the latest updated first, for the explorer of «Agentes». */
app.get('/api/github/repos/:owner/:repo/issues', async (req, reply) => {
  const p = req.params as { owner: string; repo: string };
  try {
    return await github.issues(`${p.owner}/${p.repo}`);
  } catch (err) {
    return itemError(reply, err);
  }
});

/** An issue whole (its body and comments), for the detail of the explorer of «Agentes». */
app.get('/api/github/repos/:owner/:repo/issues/:number/detail', async (req, reply) => {
  const p = req.params as { owner: string; repo: string; number: string };
  try {
    return await github.detail(`${p.owner}/${p.repo}`, p.number);
  } catch (err) {
    return itemError(reply, err);
  }
});

// ---------------------------------------------------------------- Trello in the panel

app.get('/api/trello', async (req) => trello.info((req.query as { fresh?: string }).fresh === '1'));

app.post('/api/trello', async (req, reply) => {
  const body = (req.body ?? {}) as { key?: unknown; token?: unknown };
  try {
    return await trello.set(body.key, body.token);
  } catch (err) {
    return reply.code(400).send({ error: (err as Error).message });
  }
});

app.post('/api/trello/forget', async () => trello.forget());

app.get('/api/trello/boards', async (_req, reply) => {
  try {
    return await trello.boards();
  } catch (err) {
    return itemError(reply, err);
  }
});

app.get('/api/trello/boards/:id', async (req, reply) => {
  try {
    return await trello.lists((req.params as { id: string }).id);
  } catch (err) {
    return itemError(reply, err);
  }
});

/** A card whole (description, comments, attachments, checklists), for the detail of the explorer of «Agentes». */
app.get('/api/trello/cards/:id/detail', async (req, reply) => {
  try {
    return await trello.detail((req.params as { id: string }).id);
  } catch (err) {
    return itemError(reply, err);
  }
});

/** The page of card number n of a board, for a Trello #N link in the terminal. */
app.get('/api/trello/card-url', async (req, reply) => {
  const q = req.query as { board?: unknown; n?: unknown };
  const board = typeof q.board === 'string' ? q.board : '';
  const n = typeof q.n === 'string' ? q.n : '';
  if (!isCardRef(board, n)) return reply.code(400).send({ error: 'No se reconoce la tarjeta' });
  try {
    return { url: await trello.cardUrl(board, n) } satisfies TrelloCardUrl;
  } catch (err) {
    if (err instanceof TrelloSetupError) return itemError(reply, err);
    if (err instanceof TrelloNotFoundError) return reply.code(404).send({ error: err.message });
    return reply.code(502).send({ error: (err as Error).message });
  }
});

// ---------------------------------------------------------------- the «Agentes» board in the panel

app.get('/api/tasks', async () => board.list);

/** A new task from the panel: last in the Inbox, or launched at once. */
app.post('/api/tasks', async (req, reply) => {
  try {
    return await board.add(withHostAgent(req.body ?? {}));
  } catch (err) {
    return boardError(reply, err);
  }
});

/**
 * A new machine, folder, prompt or worktree for an Inbox task. A body without an agent keeps the
 * task's own (it always has one): the machine's agent is not filled in, it would replace it.
 */
// Editing, launching and deleting a card, which an agent does not do with its token: the card may be one it asked for.
app.patch('/api/tasks/:id', panelOnly, async (req, reply) => {
  try {
    return board.edit((req.params as { id: string }).id, req.body ?? {});
  } catch (err) {
    return boardError(reply, err);
  }
});

/** «Ejecutar ya» on an Inbox task, or «Reintentar» on one that failed. */
app.post('/api/tasks/:id/run', panelOnly, async (req, reply) => {
  try {
    return await board.run((req.params as { id: string }).id);
  } catch (err) {
    return boardError(reply, err);
  }
});

/** Doing to Done, or back ({ to }). */
app.post('/api/tasks/:id/move', async (req, reply) => {
  try {
    return await board.move((req.params as { id: string }).id, ((req.body ?? {}) as { to?: unknown }).to);
  } catch (err) {
    return boardError(reply, err);
  }
});

/** «Separar»: the owner takes a card out of its family, which no agent does with its token. */
app.post('/api/tasks/:id/separate', panelOnly, async (req, reply) => {
  try {
    return board.separate((req.params as { id: string }).id);
  } catch (err) {
    return boardError(reply, err);
  }
});

/** «Limpiar» of «Hechas» ({ ids }): the owner's gesture over what the panel shows. */
app.post('/api/tasks/clear-done', panelOnly, async (req, reply) => {
  try {
    return board.clearDone(((req.body ?? {}) as { ids?: unknown }).ids);
  } catch (err) {
    return boardError(reply, err);
  }
});

app.delete('/api/tasks/:id', panelOnly, async (req, reply) => {
  try {
    board.remove((req.params as { id: string }).id);
    return { ok: true };
  } catch (err) {
    return boardError(reply, err);
  }
});

app.get('/api/automations', async () => automations.info);

/** A new automation (no id) or a change to one. */
app.post('/api/automations', async (req, reply) => {
  try {
    return automations.upsert(withHostAgent(req.body));
  } catch (err) {
    return reply.code(400).send({ error: (err as Error).message });
  }
});

app.post('/api/automations/:id/delete', async (req, reply) => {
  try {
    automations.remove((req.params as { id: string }).id);
    return { ok: true };
  } catch (err) {
    return reply.code(400).send({ error: (err as Error).message });
  }
});

app.post('/api/automations/:id/run', async (req, reply) => {
  try {
    return await automations.runNow((req.params as { id: string }).id);
  } catch (err) {
    return reply.code(400).send({ error: (err as Error).message });
  }
});

app.get('/api/scheduled', async () => scheduled.list);

/** A new scheduled message (no id) or a change to a pending one. */
app.post('/api/scheduled', async (req, reply) => {
  try {
    return scheduled.upsert(withHostAgent(req.body));
  } catch (err) {
    return reply.code(err instanceof ScheduledError ? err.status : 400).send({ error: (err as Error).message });
  }
});

/** Cancels a pending scheduled message, or removes a result. */
app.post('/api/scheduled/:id/delete', async (req, reply) => {
  try {
    scheduled.remove((req.params as { id: string }).id);
    return { ok: true };
  } catch (err) {
    return reply.code(err instanceof ScheduledError ? err.status : 400).send({ error: (err as Error).message });
  }
});

// ---------------------------------------------------------------- scratchpads

/** Runs a scratchpad change, answering a refusal with its status. Note texts are never logged. */
async function scratchpadRoute<T>(reply: FastifyReply, run: () => T | Promise<T>): Promise<T | FastifyReply> {
  try {
    return await run();
  } catch (err) {
    if (err instanceof ScratchpadError) return reply.code(err.status).send({ error: err.message });
    throw err;
  }
}

app.post('/api/scratchpads/notes', async (req, reply) => {
  const body = (req.body ?? {}) as Partial<Record<keyof ScratchpadAddRequest, unknown>>;
  // The window the panel showed: the hub names it from its own view, and drops one it does not know.
  const from = body.origin && typeof body.origin === 'object' ? (body.origin as Record<string, unknown>) : {};
  const host = typeof from.host === 'string' ? hosts.get(from.host) : undefined;
  const origin = host && typeof from.window === 'string' ? originOf(host, from.window) : undefined;
  return scratchpadRoute(reply, () => ({ id: scratchpads.add(typeof body.pad === 'number' ? body.pad : -1, body.text, origin) }));
});

app.post('/api/scratchpads/notes/:id', async (req, reply) => {
  const body = (req.body ?? {}) as Partial<ScratchpadEditRequest>;
  const id = (req.params as { id: string }).id;
  return scratchpadRoute(reply, () => {
    scratchpads.edit(id, { text: body.text, pinned: typeof body.pinned === 'boolean' ? body.pinned : undefined });
    return { ok: true };
  });
});

app.post('/api/scratchpads/notes/:id/delete', async (req, reply) => {
  const id = (req.params as { id: string }).id;
  return scratchpadRoute(reply, () => {
    scratchpads.remove(id);
    return { ok: true };
  });
});

/** Types a note into a pane as a paste, without Enter; an unpinned note goes once pasted. */
app.post('/api/scratchpads/notes/:id/paste', async (req, reply) => {
  const body = (req.body ?? {}) as Partial<ScratchpadPasteRequest>;
  const id = (req.params as { id: string }).id;
  const host = typeof body.host === 'string' ? hosts.get(body.host) : undefined;
  if (!host || typeof body.pane !== 'string' || !/^%\d+$/.test(body.pane)) return reply.code(400).send({ error: 'Petición inválida' });
  if (!host.findPane(body.pane)) return reply.code(404).send({ error: 'El panel ya no existe' });
  const pane = body.pane;
  return scratchpadRoute(reply, async () => {
    await scratchpads.paste(id, async (text) => {
      try {
        await pasteIntoPane(host.exec, pane, text, { submit: false });
      } catch (err) {
        throw new ScratchpadError(`No se pudo pegar en ${host.name}: ${(err as Error).message}`, 502);
      }
    });
    console.log(`[scratchpads] nota ${id} pegada en ${host.id} ${pane}`);
    return { ok: true };
  });
});

// ---------------------------------------------------------------- machines (Ajustes › Máquinas)

function machinesInfo(): MachinesInfo {
  return { list: machines.list, publicKey: publicKey(hubKeyPath(machines.list)), configHostsLeft, canInstallKit: !!config.notifyToken };
}

/** Every device sees the change: Ajustes › Máquinas and the tree. */
function machinesChanged(): void {
  broadcast({ t: 'machines', info: machinesInfo() });
  const check = checkNow();
  broadcastTree(check);
  // A machine removed takes its readings, and with them its place in an account's warning.
  if (sent.accountsChanged(check)) broadcastAccounts(check);
}

/** A machine as the panel sent it, checked; a new one gets the hub's key. */
function machineFrom(raw: unknown, existing?: SavedHost): SavedHost {
  const m = checkMachineData(raw, machines.list.map((h) => h.id), existing);
  if (!existing && !m.local) {
    const key = hubKeyPath(machines.list);
    if (!key) throw new Error('El hub no tiene clave SSH (~/.ssh/id_ed25519): créala con ssh-keygen');
    m.identityFile = key;
  }
  return m;
}

/** The URL a kit sends its notices to: one of the hub's (a new one is kept with them). */
function hubUrlFor(raw: unknown): string {
  const url = typeof raw === 'string' ? raw.trim().replace(/\/+$/, '') : '';
  if (!/^https?:\/\/[^\s'"`$\\]{1,200}$/.test(url)) throw new Error('Falta la URL del hub para los avisos del kit');
  if (!settings.value.hubUrls.includes(url)) settings.update({ hubUrls: [...settings.value.hubUrls, url] });
  return url;
}

async function installOn(host: HostMonitor, url: string): Promise<KitReport> {
  if (!config.notifyToken) return Promise.resolve({ ok: false, log: 'El hub no tiene notifyToken en su config: el kit no podría avisar', left: [] });
  const report = await installKit(host, updates.info.latest?.version ?? null, url, config.notifyToken);
  if (report.ok) await issueAgentToken(host);
  return report;
}

const badRequest = (reply: FastifyReply, err: unknown) => reply.code(400).send({ error: (err as Error).message });

app.get('/api/machines', async () => machinesInfo());

/** The line of the hub's key for a machine's authorized_keys, for the way it is reached. */
app.post('/api/machines/key', async (req, reply) => {
  const key = machinesInfo().publicKey;
  if (!key) return reply.code(404).send({ error: 'El hub no tiene clave SSH' });
  const via = (req.body as { via?: SavedHost['via'] } | null)?.via;
  return { line: authorizedKeyLine(key, via, settings.value.hubAddresses) };
});

/** «Probar»: whether the hub gets into the machine (a new one, or one being edited). */
app.post('/api/machines/check', async (req, reply) => {
  const body = (req.body ?? {}) as { machine?: unknown; id?: string };
  try {
    const existing = body.id ? machines.get(body.id) : undefined;
    const m = machineFrom(body.machine, existing);
    return await checkMachine(new HostMonitor(hostConfig(m), config));
  } catch (err) {
    return badRequest(reply, err);
  }
});

/** Adds a machine and, with `hubUrl`, installs the kit there. */
app.post('/api/machines', async (req, reply) => {
  const body = (req.body ?? {}) as { machine?: unknown; hubUrl?: unknown; install?: boolean };
  let m: SavedHost;
  let url = '';
  try {
    m = machineFrom(body.machine);
    if (body.install) url = hubUrlFor(body.hubUrl);
  } catch (err) {
    return badRequest(reply, err);
  }
  machines.put(m);
  const host = attachHost(m);
  host.start();
  machinesChanged();
  console.log(`[máquinas] añadida ${m.id} (${m.ssh ?? 'local'})`);
  const kit = body.install ? await installOn(host, url) : undefined;
  if (kit?.ok) void host.refresh();
  return { machine: m, kit };
});

/** Changes a machine (its id stays): it is watched again with what changed. */
app.post('/api/machines/:id', async (req, reply) => {
  const existing = machines.get((req.params as { id: string }).id);
  if (!existing) return reply.code(404).send({ error: 'Esa máquina ya no está' });
  let m: SavedHost;
  try {
    m = machineFrom(req.body, existing);
  } catch (err) {
    return badRequest(reply, err);
  }
  machines.put(m);
  detachHost(m.id);
  attachHost(m).start();
  machinesChanged();
  return { machine: m };
});

/** Installs the kit again (or for the first time) on a machine. */
app.post('/api/machines/:id/kit', async (req, reply) => {
  const host = hosts.get((req.params as { id: string }).id);
  if (!host) return reply.code(404).send({ error: 'Esa máquina ya no está' });
  try {
    const kit = await installOn(host, hubUrlFor((req.body as { hubUrl?: unknown } | null)?.hubUrl));
    if (kit.ok) void host.refresh();
    return kit;
  } catch (err) {
    return badRequest(reply, err);
  }
});

/**
 * Removes a machine: first the kit and the hub's key go from it (see uninstallKit); if that
 * fails (it does not answer), it stays, unless `force` (only from the panel, then).
 */
app.post('/api/machines/:id/delete', async (req, reply) => {
  const id = (req.params as { id: string }).id;
  const saved = machines.get(id);
  const host = hosts.get(id);
  if (!saved || !host) return reply.code(404).send({ error: 'Esa máquina ya no está' });
  const force = (req.body as { force?: boolean } | null)?.force === true;
  let kit: KitReport | undefined;
  if (!force) {
    // On the hub itself there is no key of its own to take out.
    kit = await uninstallKit(host, saved.local ? null : machinesInfo().publicKey);
    if (!kit.ok) return reply.code(409).send({ error: kit.log, kit });
  }
  detachHost(id);
  push.settle((a) => a.kind === 'pane' && a.host === id);
  geminiAccounts.forget(id);
  copilotUsage.forget(id);
  machines.remove(id);
  agentTokens.revoke(id);
  settings.forgetHost(id);
  spaceRenames.forget(id);
  spaceOrder.forget(id);
  closedNotices.forget(id);
  broadcastSpaceOrder();
  for (const a of automations.info.filter((x) => x.host === id && x.enabled)) automations.upsert({ ...a, enabled: false });
  machinesChanged();
  console.log(`[máquinas] quitada ${id}${force ? ' (solo del panel)' : ''}`);
  return { kit };
});

// ---------------------------------------------------------------- files and git of a pane

function fileError(reply: FastifyReply, err: unknown) {
  if (!(err instanceof FileError)) return reply.code(500).send({ error: (err as Error).message });
  return reply.code(err.status).send((err.dir ? { error: err.message, dir: err.dir } : { error: err.message }) satisfies FilesError);
}

/**
 * The file a path seen in a window points to (relative to its panes' folders, the pane
 * asked for first, else looked for in their repos): its whole path and size.
 */
async function locateFile(host: HostMonitor, raw: string, window: string | undefined, pane: string | undefined): Promise<{ path: string; size: number }> {
  const isRel = !raw.startsWith('/') && !raw.startsWith('~');
  const folders = isRel ? paneFolders(host, window, pane) : [''];
  if (!folders.length) throw new FileError('No se sabe en qué carpeta está ese agente o terminal', 400);
  return statHostFile(
    host,
    folders.map((f) => resolvePath(raw, f)),
    isRel ? findInReposScript(raw, folders) : null,
  );
}

/**
 * A file of a machine, for the viewer: a path seen in a window (relative to its panes'
 * folders), streamed whatever its size. Images, PDFs, videos and sound with their type,
 * anything else as text, never sniffed; sandboxed but for PDFs, videos and sound, whose
 * players ask for the file again (filesSandboxed), so nothing runs, even opened on its own.
 * probe=1: only its whole path and size; max=N: only its first N bytes (X-File-Size says
 * how many it has). A Range header gets that piece of it (a player seeking in a video).
 * version=1, for a file sent whole: X-File-Version, its SHA-256, which a save checks.
 */
app.get('/api/files', async (req, reply) => {
  const q = req.query as { host?: string; window?: string; pane?: string; path?: string; probe?: string; max?: string; version?: string };
  const host = q.host ? hosts.get(q.host) : undefined;
  if (!host) return reply.code(400).send({ error: 'Máquina desconocida' });
  try {
    const { path, size } = await locateFile(host, String(q.path ?? ''), q.window, q.pane);
    if (q.probe === '1') return { path, size };
    const max = Number(q.max) > 0 ? Math.min(Number(q.max), size) : undefined;
    const range = max === undefined ? parseRange(req.headers.range, size) : null;
    if (range === 'unsatisfiable') return reply.code(416).header('Content-Range', `bytes */${size}`).send();
    // Taken before the bytes go: a save checks the file is still what the tab read.
    if (q.version === '1' && !range && (max === undefined || max >= size)) reply.header('X-File-Version', await hashHostFile(host, path));
    const child = streamHostFile(host, path, range ?? (max ? { start: 0, length: max } : undefined));
    // The browser gave up (closed the viewer, moved off a preview): stop reading.
    req.raw.on('close', () => child.exitCode === null && child.kill());
    if (range) {
      reply
        .code(206)
        .header('Content-Range', `bytes ${range.start}-${range.start + range.length - 1}/${size}`)
        .header('Content-Length', String(range.length));
    }
    const type = filesContentType(path);
    // Never run by the browser: sandboxed, but for the players that ask for the file again (content-types.ts).
    if (filesSandboxed(path)) reply.header('Content-Security-Policy', 'sandbox');
    return reply
      .header('Content-Type', type)
      .header('X-Content-Type-Options', 'nosniff')
      .header('Accept-Ranges', 'bytes')
      .header('Cache-Control', 'no-store')
      .header('X-File-Path', encodeURIComponent(path))
      .header('X-File-Size', String(size))
      .send(child.stdout);
  } catch (err) {
    return fileError(reply, err);
  }
});

/** The body of a viewer's request about one file (FileRef), checked: its machine and its path as seen. */
function fileRef(body: unknown): { host: HostMonitor; path: string; window?: string; pane?: string } | { error: string } {
  const b = (body ?? {}) as Partial<Record<keyof FileRef, unknown>>;
  const host = typeof b.host === 'string' ? hosts.get(b.host) : undefined;
  if (!host) return { error: 'Máquina desconocida' };
  if (typeof b.path !== 'string' || !b.path.trim()) return { error: 'Falta el fichero' };
  return { host, path: b.path, window: typeof b.window === 'string' ? b.window : undefined, pane: typeof b.pane === 'string' ? b.pane : undefined };
}

/**
 * An HTML file to render (the viewer's iframe, «Abrir aparte»): found as /api/files finds
 * it, then served under a token for its folder (pages.ts), since the page's own requests
 * never carry the session.
 */
app.post('/api/files/page', async (req, reply) => {
  const ref = fileRef(req.body);
  if ('error' in ref) return reply.code(400).send(ref);
  const { host } = ref;
  try {
    const { path, size } = await locateFile(host, ref.path, ref.window, ref.pane);
    // A page opened through a link is the file it points to, next to its own resources.
    // In a folder too broad to hand to its scripts (the home, /tmp), the page gets only itself.
    const { dir, name, broad } = await pageTarget(host, path);
    const token = pages.issue({ host: host.id, dir, only: broad ? name : null, session: req.sessionId ?? null, ip: req.ip });
    return { url: `/api/page/${token}/${encodeURIComponent(name)}`, path, size } satisfies FilePage;
  } catch (err) {
    return fileError(reply, err);
  }
});

/**
 * «Abrir carpeta» (FileReveal), from the viewer, a row of the project tree or the explorer's
 * tab: the file or folder, found as /api/files finds it, shown in the file manager of its
 * machine (revealHostFile); a folder with `open: true` opened itself. 409 when that machine
 * has no graphical session or no xdg-open.
 */
app.post('/api/files/reveal', async (req, reply) => {
  const ref = fileRef(req.body);
  if ('error' in ref) return reply.code(400).send(ref);
  const open = (req.body as Partial<Record<keyof FileReveal, unknown>>).open === true;
  try {
    // A folder comes back as the refusal's whole path: revealed too, and opened only if it is one.
    const path = await locateFile(ref.host, ref.path, ref.window, ref.pane).then(
      (f) => f.path,
      (err: unknown) => {
        if (err instanceof FileError && err.dir) return err.dir;
        throw err;
      },
    );
    await revealHostFile(ref.host, path, { open });
    return { ok: true };
  } catch (err) {
    return fileError(reply, err);
  }
});

/**
 * A file's tab saves its text (FileSave): found as /api/files finds it, written only while it
 * is the version the tab read (saveHostFile). 409 when it changed meanwhile, 403 when the
 * machine's user cannot write it.
 */
app.post('/api/files/save', { bodyLimit: 4 * 1024 * 1024 }, async (req, reply) => {
  const ref = fileRef(req.body);
  if ('error' in ref) return reply.code(400).send(ref);
  const b = req.body as Partial<FileSave>;
  if (typeof b.text !== 'string' || (b.version !== null && typeof b.version !== 'string')) return reply.code(400).send({ error: 'Falta el texto o su versión' });
  try {
    const { path } = await locateFile(ref.host, ref.path, ref.window, ref.pane);
    return { version: await saveHostFile(ref.host, path, b.text, b.version) } satisfies FileSaved;
  } catch (err) {
    return fileError(reply, err);
  }
});

/** «Nuevo fichero» (FileNew): an empty file in a folder of the machine, its folders created (createHostFile); 409 when the name exists. */
app.post('/api/files/new', async (req, reply) => {
  const b = (req.body ?? {}) as Partial<FileNew>;
  const host = typeof b.host === 'string' ? hosts.get(b.host) : undefined;
  if (!host) return reply.code(400).send({ error: 'Máquina desconocida' });
  if (typeof b.dir !== 'string' || !b.dir.trim()) return reply.code(400).send({ error: 'Falta la carpeta' });
  const name = newFileName(typeof b.name === 'string' ? b.name : '');
  if ('error' in name) return reply.code(400).send(name);
  try {
    return { path: await createHostFile(host, b.dir, name.name) } satisfies FileCreated;
  } catch (err) {
    return fileError(reply, err);
  }
});

/** «Borrar» in a file's tab (FileRef): the file, found as /api/files finds it, moved to its machine's trash (trashHostFile). */
app.post('/api/files/trash', async (req, reply) => {
  const ref = fileRef(req.body);
  if ('error' in ref) return reply.code(400).send(ref);
  try {
    const { path } = await locateFile(ref.host, ref.path, ref.window, ref.pane);
    const where = await trashHostFile(ref.host, path);
    console.log(`[files] ${ref.host.id}: ${path} to the trash`);
    return { where } satisfies FileTrashed;
  } catch (err) {
    return fileError(reply, err);
  }
});

/**
 * Isolates every response of a page's address: an opaque origin that runs scripts and
 * loads or sends only to the hub (a script may still navigate away), framed only by the
 * panel, never sniffed, never cached, and no Referer carrying the token out. Any origin
 * may read it (a page's fetch of its own data comes from origin null): no credential rides on it.
 */
function pageHeaders(reply: FastifyReply): FastifyReply {
  return reply
    .header('Content-Security-Policy', "sandbox allow-scripts; default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:; frame-ancestors 'self'")
    .header('X-Content-Type-Options', 'nosniff')
    .header('Referrer-Policy', 'no-referrer')
    .header('Access-Control-Allow-Origin', '*')
    .header('Accept-Ranges', 'bytes')
    .header('Cache-Control', 'no-store');
}

const PAGE_EXPIRED =
  '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Enlace caducado</title>' +
  '<p style="font: 16px system-ui, sans-serif; margin: 2rem">Este enlace ha caducado. Vuelve a abrir el fichero desde el panel.</p></html>';

/**
 * A page's script asking whether it may send a JSON content type or another header (a CORS
 * preflight): yes, with nothing in the answer. It reads no file and checks no token.
 */
app.options(PAGE_ROUTE, async (req, reply) => {
  const asked = req.headers['access-control-request-headers'];
  return reply
    .code(204)
    .header('Access-Control-Allow-Origin', '*')
    .header('Access-Control-Allow-Methods', 'GET, HEAD')
    .header('Access-Control-Allow-Headers', typeof asked === 'string' ? asked : '')
    .header('Access-Control-Max-Age', '600')
    .send();
});

/**
 * A rendered page, or a file below its folder, for whoever holds its token from the address
 * it was issued to (the hook lets it in without the session). A hidden part, a path above,
 * a link, a folder, a missing file, or any file but the page when its folder is too broad,
 * answers 404 with nothing; an unknown, expired or foreign token, a page saying so. A Range
 * header gets that piece of the file (a video of the page seeking).
 */
app.get(PAGE_ROUTE, async (req, reply) => {
  const params = req.params as { token: string; '*': string };
  const grant = pages.get(params.token, req.ip);
  const host = grant ? hosts.get(grant.host) : undefined;
  if (!grant || !host) return pageHeaders(reply).code(404).header('Content-Type', 'text/html; charset=utf-8').send(PAGE_EXPIRED);
  const rel = pagePath(params['*']);
  if (!rel || (grant.only !== null && rel !== grant.only)) return pageHeaders(reply).code(404).send();
  try {
    const { path, size } = await statPageFile(host, grant.dir, rel);
    const range = parseRange(req.headers.range, size);
    if (range === 'unsatisfiable') return pageHeaders(reply).code(416).header('Content-Range', `bytes */${size}`).send();
    const child = streamHostFile(host, path, range ?? undefined);
    // The browser gave up (the viewer closed, the tab went away): stop reading.
    req.raw.on('close', () => child.exitCode === null && child.kill());
    if (range) {
      reply
        .code(206)
        .header('Content-Range', `bytes ${range.start}-${range.start + range.length - 1}/${size}`)
        .header('Content-Length', String(range.length));
    }
    return pageHeaders(reply).header('Content-Type', pageContentType(path)).send(child.stdout);
  } catch (err) {
    if (err instanceof FileError) return pageHeaders(reply).code(404).send();
    return pageHeaders(reply).code(502).send();
  }
});

/**
 * A folder of a machine for the file explorer, with the folders and files inside: an
 * absolute or ~ path, or one relative to the folders of the window's panes (the pane
 * asked for first), like /api/files; `.` is the pane's own folder.
 */
app.get('/api/dir', async (req, reply) => {
  const q = req.query as { host?: unknown; window?: unknown; pane?: unknown; path?: unknown };
  const host = typeof q.host === 'string' ? hosts.get(q.host) : undefined;
  if (!host) return reply.code(400).send({ error: 'Máquina desconocida' });
  const raw = typeof q.path === 'string' ? q.path : '';
  if (!raw.trim()) return reply.code(400).send({ error: 'Falta la carpeta' });
  try {
    const isRel = !raw.startsWith('/') && !raw.startsWith('~');
    const folders = isRel ? paneFolders(host, typeof q.window === 'string' ? q.window : undefined, typeof q.pane === 'string' ? q.pane : undefined) : [''];
    if (!folders.length) return reply.code(400).send({ error: 'No se sabe en qué carpeta está ese agente o terminal' });
    return (await listHostDir(host, folders.map((f) => resolvePath(raw, f)), raw)) satisfies DirListing;
  } catch (err) {
    return fileError(reply, err);
  }
});

/** Every file of the repository, else of the folder, of a window's pane, for the search's «Ficheros» (listProjectFiles). */
app.get('/api/files/list', async (req, reply) => {
  const q = req.query as { host?: unknown; window?: unknown; pane?: unknown };
  const host = typeof q.host === 'string' ? hosts.get(q.host) : undefined;
  if (!host) return reply.code(400).send({ error: 'Máquina desconocida' });
  const cwd = paneFolders(host, typeof q.window === 'string' ? q.window : undefined, typeof q.pane === 'string' ? q.pane : undefined)[0];
  if (!cwd) return reply.code(400).send({ error: 'No se sabe en qué carpeta está ese agente o terminal' });
  try {
    return (await listProjectFiles(host, cwd)) satisfies FileList;
  } catch (err) {
    return fileError(reply, err);
  }
});

app.get('/api/git/changes', async (req, reply) => {
  const q = req.query as { host?: string; window?: string; pane?: string; mode?: string; base?: string };
  const host = q.host ? hosts.get(q.host) : undefined;
  if (!host) return reply.code(400).send({ error: 'Máquina desconocida' });
  // A branch of origin to compare with: checked here, as it goes into a script on the machine.
  const base = typeof q.base === 'string' && q.base !== '' ? q.base : undefined;
  const bad = base && branchNameProblem(base);
  if (bad) return reply.code(400).send({ error: bad });
  const cwd = paneFolders(host, q.window, q.pane)[0];
  if (!cwd) return reply.code(400).send({ error: 'No se sabe en qué carpeta está ese agente o terminal' });
  try {
    return await gitChanges(host, cwd, q.mode === 'branch' || q.mode === 'head' ? q.mode : 'auto', base);
  } catch (err) {
    return fileError(reply, err);
  }
});

app.get('/api/git/stat', async (req, reply) => {
  const q = req.query as { host?: string; window?: string; pane?: string };
  const host = q.host ? hosts.get(q.host) : undefined;
  if (!host) return reply.code(400).send({ error: 'Máquina desconocida' });
  const cwd = paneFolders(host, q.window, q.pane)[0];
  if (!cwd || host.snapshot.status !== 'ok') return null;
  try {
    return await gitStat(host, cwd);
  } catch (err) {
    return fileError(reply, err);
  }
});

/**
 * The changes of the pane's worktree for the tab «Cambios» (the capability change-graph): its
 * active OpenSpec changes and those archived on its branch, each with its graph, read when the
 * tab asks, apart from the git scanner's pass. While «Ajustes › OpenSpec» is off it answers 409 and
 * reads nothing.
 */
app.get('/api/openspec/changes', async (req, reply) => {
  if (!settings.value.openspec) return reply.code(409).send({ error: 'OpenSpec está desactivado en Ajustes' });
  const q = req.query as { host?: unknown; window?: unknown; pane?: unknown };
  const host = typeof q.host === 'string' ? hosts.get(q.host) : undefined;
  if (!host) return reply.code(400).send({ error: 'Máquina desconocida' });
  const cwd = paneFolders(host, typeof q.window === 'string' ? q.window : undefined, typeof q.pane === 'string' ? q.pane : undefined)[0];
  if (!cwd) return reply.code(400).send({ error: 'No se sabe en qué carpeta está ese agente o terminal' });
  let out: string;
  try {
    out = await host.exec.shell(changesScript(cwd), 15_000);
  } catch (err) {
    return reply.code(502).send({ error: `No se pudieron leer los cambios en ${host.name}: ${(err as Error).message}` });
  }
  return parseChangesView(out) satisfies ChangesResult;
});

/** What the pane's project lets the terminal link (PR #12, Trello #470…): its repository and its Trello board. */
app.get('/api/refs/context', async (req, reply) => {
  const q = req.query as { host?: string; window?: string; pane?: string };
  const host = q.host ? hosts.get(q.host) : undefined;
  if (!host) return reply.code(400).send({ error: 'Máquina desconocida' });
  const cwd = paneFolders(host, q.window, q.pane)[0];
  if (!cwd) return reply.code(400).send({ error: 'No se sabe en qué carpeta está ese agente o terminal' });
  try {
    return parseContext(await host.exec.shell(contextScript(cwd))) satisfies RefContext;
  } catch (err) {
    return reply.code(502).send({ error: `No se pudo leer el proyecto en ${host.name}: ${(err as Error).message}` });
  }
});

/**
 * Where the images a line of the pane's agent stands for are on its machine: the pane's provider's
 * finder (agent-images.ts) reads its session, with the reference the provider's imageRefs found
 * (`n`, or `count` and `size`).
 */
app.get('/api/agent-images', async (req, reply) => {
  const q = req.query as { host?: string; pane?: string; n?: string; count?: string; size?: string };
  const host = q.host ? hosts.get(q.host) : undefined;
  const query = parseImageQuery(q);
  if (!host || !/^%\d+$/.test(q.pane ?? '') || !query) return reply.code(400).send({ error: 'Petición inválida' });
  const ctx = host.findPane(q.pane!);
  if (!ctx) return reply.code(404).send({ error: 'El panel ya no existe' });
  const agent = markedAgentOf(ctx.pane);
  const lookup = agent && ctx.pane.agentSession ? imageLookup(agent.id, ctx.pane.agentSession, query) : null;
  const notFound = () => reply.code(404).send({ error: imagesMissing(query) } satisfies AgentImagesResult);
  if (!lookup) return notFound();
  try {
    const paths = lookup.parse(await host.exec.shell(lookup.script));
    return paths.length ? ({ paths } satisfies AgentImagesResult) : notFound();
  } catch (err) {
    return reply.code(502).send({ error: `No se pudo buscar las imágenes en ${host.name}: ${(err as Error).message}` });
  }
});

app.get('/api/git/diff', async (req, reply) => {
  const q = req.query as { host?: string; root?: string; file?: string; mode?: string; base?: string };
  const host = q.host ? hosts.get(q.host) : undefined;
  if (!host) return reply.code(400).send({ error: 'Máquina desconocida' });
  if (!q.root?.startsWith('/')) return reply.code(400).send({ error: 'Falta el repo' });
  try {
    const mode: GitDiffMode = q.mode === 'branch' ? 'branch' : 'head';
    const diff = await gitDiff(host, q.root, String(q.file ?? ''), mode, q.base);
    return reply.header('Content-Type', 'text/plain; charset=utf-8').header('Cache-Control', 'no-store').send(diff);
  } catch (err) {
    return fileError(reply, err);
  }
});

/** Where a task can go, for the panel (as /api/ext/targets for the extension). */
app.get('/api/targets', launchTargets);

// ---------------------------------------------------------------- password login

app.get('/api/session', async (req, reply) => {
  if (!passwordAuth) return { method: 'tailscale', authenticated: true };
  // Each visit pushes the cookie's expiry forward, like the session's idle timer.
  if (req.sessionId) setSessionCookie(req, reply, readCookie(req)!, sessions.maxAgeSeconds);
  return { method: 'password', authenticated: !!req.sessionId, days: config.auth.sessionDays };
});

app.post('/api/login', async (req, reply) => {
  if (!passwordAuth) return reply.code(404).send({ error: 'Sin contraseña: se entra con Tailscale' });
  const wait = limiter.blocked(req.ip);
  if (wait) {
    reply.header('Retry-After', String(wait));
    return reply.code(429).send({ error: `Demasiados intentos. Prueba dentro de ${Math.ceil(wait / 60)} min.` });
  }
  const { password, code } = (req.body ?? {}) as { password?: unknown; code?: unknown };
  if (typeof password !== 'string' || !password || password.length > 1024 || !(await verifyPassword(password, config.auth.passwordHash!))) {
    limiter.fail(req.ip);
    console.warn(`[auth] contraseña incorrecta desde ${req.ip}`);
    return reply.code(401).send({ error: 'Contraseña incorrecta' });
  }
  if (twoFactor.enabled) {
    // The right password alone is not counted as a failure: the login form asks for the code next.
    if (typeof code !== 'string' || !code.trim()) return reply.code(401).send({ error: 'Falta el código', needCode: true });
    if (code.length > 64 || !twoFactor.verify(code)) {
      limiter.fail(req.ip);
      console.warn(`[auth] código de verificación incorrecto desde ${req.ip}`);
      return reply.code(401).send({ error: 'Código incorrecto', needCode: true });
    }
  }
  limiter.succeed(req.ip);
  const token = sessions.create({ ip: req.ip, userAgent: req.headers['user-agent'] });
  setSessionCookie(req, reply, token, sessions.maxAgeSeconds);
  console.log(`[auth] sesión iniciada desde ${req.ip}`);
  return { ok: true };
});

/** Ends this browser's login, or every login with { all: true }. */
app.post('/api/logout', async (req, reply) => {
  clearSessionCookie(reply);
  if (!passwordAuth || !req.sessionId) return { ok: true };
  const { all } = (req.body ?? {}) as { all?: boolean };
  const ids = all ? sessions.revokeAll() : [req.sessionId];
  if (!all) sessions.revoke(req.sessionId);
  console.log(`[auth] ${all ? 'todas las sesiones cerradas' : 'sesión cerrada'} desde ${req.ip}`);
  // Answer first: this request's own socket is among the ones being closed.
  setTimeout(() => closeSessions(ids), 100);
  return { ok: true };
});

// ---------------------------------------------------------------- two-step verification

/** Code of a 2FA settings request; a wrong one counts against the login limiter. */
function settingsCode(req: FastifyRequest, reply: FastifyReply): string | null {
  const wait = limiter.blocked(req.ip);
  if (wait) {
    reply.header('Retry-After', String(wait)).code(429).send({ error: `Demasiados intentos. Prueba dentro de ${Math.ceil(wait / 60)} min.` });
    return null;
  }
  const { code } = (req.body ?? {}) as { code?: unknown };
  if (typeof code === 'string' && code.trim() && code.length <= 64) return code;
  reply.code(400).send({ error: 'Escribe el código' });
  return null;
}

function wrongCode(req: FastifyRequest, reply: FastifyReply) {
  limiter.fail(req.ip);
  return reply.code(400).send({ error: 'Código incorrecto' });
}

app.get('/api/2fa', async (_req, reply) => {
  if (!passwordAuth) return reply.code(404).send({ error: 'Solo con contraseña' });
  return { enabled: twoFactor.enabled, recoveryLeft: twoFactor.recoveryLeft };
});

app.post('/api/2fa/setup', async (req, reply) => {
  if (!passwordAuth || !req.sessionId) return reply.code(404).send({ error: 'Solo con contraseña' });
  if (twoFactor.enabled) return reply.code(409).send({ error: 'Ya está activada' });
  return twoFactor.setup(req.sessionId, req.headers.host ?? 'twb');
});

/** Confirms the QR with a first code; every other login is closed and must use the code. */
app.post('/api/2fa/enable', async (req, reply) => {
  if (!passwordAuth || !req.sessionId) return reply.code(404).send({ error: 'Solo con contraseña' });
  const code = settingsCode(req, reply);
  if (code === null) return reply;
  const recoveryCodes = twoFactor.enable(req.sessionId, code);
  if (!recoveryCodes) return wrongCode(req, reply);
  closeSessions(sessions.revokeOthers(req.sessionId));
  console.log(`[auth] verificación en dos pasos activada desde ${req.ip}`);
  return { recoveryCodes };
});

app.post('/api/2fa/disable', async (req, reply) => {
  if (!passwordAuth) return reply.code(404).send({ error: 'Solo con contraseña' });
  const code = settingsCode(req, reply);
  if (code === null) return reply;
  if (!twoFactor.disable(code)) return wrongCode(req, reply);
  console.log(`[auth] verificación en dos pasos desactivada desde ${req.ip}`);
  return { ok: true };
});

app.post('/api/2fa/recovery', async (req, reply) => {
  if (!passwordAuth) return reply.code(404).send({ error: 'Solo con contraseña' });
  const code = settingsCode(req, reply);
  if (code === null) return reply;
  const recoveryCodes = twoFactor.regenerate(code);
  if (!recoveryCodes) return wrongCode(req, reply);
  console.log(`[auth] códigos de recuperación nuevos desde ${req.ip}`);
  return { recoveryCodes };
});

app.get('/api/push/status', async (req) => {
  const { endpoint } = req.query as { endpoint?: string };
  return { subscribed: endpoint ? push.has(endpoint) : false, devices: push.count };
});

app.post('/api/push/subscribe', async (req, reply) => {
  const { subscription } = (req.body ?? {}) as { subscription?: { endpoint: string; keys: { p256dh: string; auth: string } } };
  if (!subscription?.endpoint || !subscription.keys?.p256dh) return reply.code(400).send({ error: 'suscripción inválida' });
  const id = identify(req);
  push.subscribe(subscription, { login: id.login, userAgent: id.userAgent });
  return { ok: true };
});

app.post('/api/push/unsubscribe', async (req) => {
  const { endpoint } = (req.body ?? {}) as { endpoint?: string };
  if (endpoint) push.unsubscribe(endpoint);
  return { ok: true };
});

/** A browser no longer shows a notice, so it gets no closing push for it. */
app.post('/api/push/gone', async (req, reply) => {
  const { endpoint, tag, at } = (req.body ?? {}) as Partial<PushGoneRequest>;
  if (typeof endpoint !== 'string' || typeof tag !== 'string' || !Number.isFinite(at)) return reply.code(400).send({ error: 'aviso inválido' });
  push.gone(endpoint, tag, at as number);
  return reply.code(204).send();
});

app.post('/api/push/test', async (req) => {
  const { endpoint } = (req.body ?? {}) as { endpoint?: string };
  // The test shows notifications work, so the quiet schedule does not hold it back.
  const n = await push.send({ title: '🔔 twb', body: 'Las notificaciones funcionan', tag: 'test', url: '/' }, typeof endpoint === 'string' && endpoint ? [endpoint] : undefined, { evenWhenQuiet: true });
  return { ok: n > 0, sent: n };
});

async function handleNotify(req: FastifyRequest, reply: FastifyReply) {
  const body = (req.body ?? {}) as Partial<NotifyRequest>;
  // The `task-done` command of an older kit: an agent marks no task, so nothing changes and nobody is notified.
  if (body.state === 'task-done') {
    if (typeof body.host !== 'string' || typeof body.pane !== 'string' || !/^%\d+$/.test(body.pane)) return reply.code(400).send({ error: 'faltan host o pane' });
    return { done: false };
  }
  if (!body.host || !body.pane || !['question', 'attention', 'done'].includes(body.state ?? '')) {
    return reply.code(400).send({ error: 'faltan host, pane o state' });
  }
  return notifier.onScriptNotify(body as NotifyRequest & { state: 'question' | 'attention' | 'done' });
}
app.post('/api/notify', handleNotify);

/**
 * Answer button of a notification. The pane is read again and the key is only
 * sent if it still shows the very same menu: a late tap must never type a digit
 * into whatever replaced it.
 */
app.post('/api/respond', async (req, reply) => {
  const body = (req.body ?? {}) as Partial<RespondRequest>;
  const host = body.host ? hosts.get(body.host) : undefined;
  if (!host || !/^%\d+$/.test(body.pane ?? '') || !/^\d{1,2}$/.test(body.key ?? '') || !body.fingerprint) {
    return reply.code(400).send({ ok: false, error: 'petición inválida' });
  }
  const release = paneLocks.take(host.id, body.pane!);
  if (!release) return reply.code(409).send({ ok: false, error: 'ya se está enviando algo a ese agente' });
  try {
    // As the machine is now: its pane may have gone into copy mode since the last poll.
    await host.refresh();
    if (!(await respondToChoice(host, body.pane!, body.key!, body.fingerprint, tallWindows))) {
      return reply.code(409).send({ ok: false, error: 'la pregunta ya no está' });
    }
  } catch (err) {
    if (err instanceof BoardError) return reply.code(err.status).send({ ok: false, error: err.message });
    throw err;
  } finally {
    release();
  }
  console.log(`[respond] ${host.id} ${body.pane}: opción ${body.key}`);
  return { ok: true };
});

// ---------------------------------------------------------------- answering and writing from «Agentes»

taskReplyRoutes(app, { board, hosts, locks: paneLocks, windows: tallWindows });
agentMailRoutes(app, { board, messages: agentMessages });

// ---------------------------------------------------------------- agent messages

const DECISIONS: readonly AgentDecision[] = ['accept', 'reject', 'always', 'team'];
const isDecision = (d: unknown): d is AgentDecision => DECISIONS.includes(d as AgentDecision);
/** The owner's decision on what waits for them: messages and launches are numbered together. */
const decideAsked = (id: number, decision: AgentDecision): boolean => (launcher.has(id) ? launcher.decide(id, decision) : messenger.decide(id, decision));

/** Runs a kit request of the machine its agent token named, turning a refusal into its status. */
function agentRoute<T>(fn: (host: string, req: FastifyRequest) => T) {
  return async (req: FastifyRequest, reply: FastifyReply) => {
    try {
      // Awaited here: a refusal of a request that takes its time answers with its status too.
      return await fn(req.agentHost!, req);
    } catch (err) {
      if (err instanceof AgentError) return reply.code(err.status).send({ error: err.message });
      throw err;
    }
  };
}
const agentId = (req: FastifyRequest) => Number((req.params as { id: string }).id);
const pickString = (v: unknown) => (typeof v === 'string' ? v : undefined);
/** A message's receiver as a request gives it: an address, or a machine, a session and a window. */
function pickReceiver(v: unknown): string | Partial<AgentTarget> | undefined {
  if (!v || typeof v !== 'object') return pickString(v);
  const t = v as Record<string, unknown>;
  return { machine: pickString(t.machine), session: pickString(t.session), window: pickString(t.window) };
}

/** The routes of twb-agent.sh, on the panel's listener and on the machines' one. */
function agentRoutes(server: FastifyInstance): void {
  server.get(AGENTS_ROUTE, agentRoute((host, req) => messenger.list(host, pickString((req.query as { from?: unknown }).from) ?? null)));
  server.post(
    `${AGENTS_ROUTE}/messages`,
    agentRoute((host, req) => {
      const body = (req.body ?? {}) as Record<string, unknown>;
      return messenger.send(host, { from: pickString(body.from), to: pickReceiver(body.to), text: pickString(body.text) } as Partial<AgentSendRequest>);
    }),
  );
  server.post(
    `${AGENTS_ROUTE}/messages/:id/reply`,
    agentRoute((host, req) => {
      const body = (req.body ?? {}) as Record<string, unknown>;
      return messenger.reply(host, agentId(req), { from: pickString(body.from), text: pickString(body.text) } as Partial<AgentReplyRequest>);
    }),
  );
  server.get(`${AGENTS_ROUTE}/messages/:id`, agentRoute((host, req) => (launcher.has(agentId(req)) ? launcher.status(host, agentId(req)) : messenger.status(host, agentId(req)))));
  server.post(`${AGENTS_ROUTE}/launches`, agentRoute((host, req) => launcher.launch(host, req.body)));
  server.get(`${AGENTS_ROUTE}/machines`, agentRoute((_host, req) => launcher.machines(pickString((req.query as { folder?: unknown }).folder))));
}
agentRoutes(app);

/** «Aceptar» or «Rechazar» of a message's or a launch's push (sw.js), under the session like /api/respond. */
app.post('/api/agent-messages/:id/decide', panelOnly, async (req, reply) => {
  const decision = ((req.body ?? {}) as Partial<AgentDecideRequest>).decision;
  if (decision !== 'accept' && decision !== 'reject') return reply.code(400).send({ ok: false, error: 'decisión inválida' });
  const id = agentId(req);
  const what = launcher.has(id) ? 'Ese lanzamiento' : 'Ese mensaje';
  if (!decideAsked(id, decision)) return reply.code(409).send({ ok: false, error: `${what} ya no espera tu decisión` });
  return { ok: true };
});

/**
 * Hosts outside the tailnet (other containers on the LAN) report through a
 * listener that only knows /api/notify and the agents' routes: the panel itself is
 * never exposed there, since Tailscale identity headers could be forged off the tailnet.
 */
const notifyApp = config.notifyListen ? Fastify({ logger: false }) : null;
if (notifyApp) {
  notifyApp.decorateRequest('agentHost', null);
  notifyApp.addHook('onRequest', async (req, reply) => {
    if (bearerScope(req.routeOptions.url, req.url) !== 'agent') return;
    req.agentHost = agentTokens.hostOf(req.headers.authorization);
    if (!req.agentHost) return reply.code(401).send({ error: 'Token de mensajes entre agentes inválido o revocado' });
  });
  notifyApp.post('/api/notify', async (req, reply) => {
    if (!tokenOk(req)) return reply.code(401).send({ error: 'token inválido' });
    return handleNotify(req, reply);
  });
  agentRoutes(notifyApp);
}

// ---------------------------------------------------------------- static web app

const webDist = fileURLToPath(new URL('../../web/dist', import.meta.url));
if (existsSync(webDist)) {
  await app.register(fastifyStatic, {
    root: webDist,
    setHeaders(res, path) {
      res.header('Cache-Control', webCacheControl(relative(webDist, path)));
    },
  });
} else {
  app.get('/', async (_req, reply) => reply.type('text/plain').send('Falta compilar la web: pnpm --filter web build'));
}

// ---------------------------------------------------------------- start

for (const host of hosts.values()) host.start();
accounts.start();
geminiAccounts.start();
geminiUsage.start();
copilotUsage.start();
messenger.start();
launcher.start();
familyNotices.start();
// The deletions the last run left under way, told now that «Actividad» and the push are there.
removals.start();
await app.listen({ host: config.listen.host, port: config.listen.port });
if (notifyApp && config.notifyListen) {
  await notifyApp.listen(config.notifyListen);
  console.log(`avisos de máquinas (solo /api/notify y /api/agents) en http://${config.notifyListen.host}:${config.notifyListen.port}`);
}
console.log(`tmux-web-bridge escuchando en http://${config.listen.host}:${config.listen.port} (${hosts.size} máquinas, config ${config.configPath})`);

/**
 * In Docker the hub shares the Tailscale container's network. If that container
 * restarts on its own, the hub keeps running in the old, dead network namespace
 * and the panel answers 502 forever. WATCHDOG_TCP=host:port (the sidecar's SOCKS5
 * proxy) is probed every 20 s; after 3 failures the process exits so Docker
 * restarts it inside the new namespace.
 */
if (process.env.WATCHDOG_TCP) {
  const [wHost, wPort] = process.env.WATCHDOG_TCP.split(':');
  let failures = 0;
  setInterval(() => {
    const sock = connect({ host: wHost, port: Number(wPort), timeout: 3000 });
    const done = (ok: boolean) => {
      sock.destroy();
      failures = ok ? 0 : failures + 1;
      if (failures >= 3) {
        console.error(`vigilante: ${process.env.WATCHDOG_TCP} no responde; saliendo para que Docker me reinicie`);
        process.exit(1);
      }
    };
    sock.once('connect', () => done(true));
    sock.once('error', () => done(false));
    sock.once('timeout', () => done(false));
  }, 20_000).unref();
}

const shutdown = () => {
  // First: the voice process ends now, however long closing the rest takes.
  dictation.close();
  for (const host of hosts.values()) host.stop();
  accounts.stop();
  geminiAccounts.stop();
  geminiUsage.stop();
  copilotUsage.stop();
  taskLinks.stop();
  familyNotices.stop();
  // Before the children of a deletion die with the hub.
  removals.stop();
  activity.save();
  void Promise.all([app.close(), notifyApp?.close()]).then(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
