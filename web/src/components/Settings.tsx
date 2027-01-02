import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { auth, logout } from '../auth';
import { isDesktop, prefs, reducedMotion, setPref, type Prefs } from '../prefs';
import { disablePresence, enablePresence, presenceState, type PresenceState } from '../presence';
import { currentSubscription } from '../push';
import { MASCOT_JUMPS_MAX, parseMascotJumps } from '../../../shared/board-jump';
import { DICTATION_TIMEOUTS, notReady, type DictationButton } from '../../../shared/dictation';
import { anyStatsShown, MACHINE_STATS_INTERVALS } from '../../../shared/machine-stats';
import { describeQuietHours, editQuietHours } from '../../../shared/quiet-hours';
import type { MachineStatsShow, QuietHours } from '../../../shared/types';
import { shortcutText } from '../shortcuts';
import { dictationShortcut } from '../dictation';
import { sectionValue, settingsBlocks, type SectionFacts, type SettingsBlock, type SettingsSection } from '../../../shared/settings-sections';
import { agentRules, agentTeams, dialog, dictationInfo, hubSettings, machinesInfo, settingsTab, sheet, toast, vapidKey, wsStatus, type SettingsTab } from '../state';
import { newer } from '../../../shared/versions';
import { latestRelease, updateInfo } from '../updates';
import { hub } from '../ws';
import { ScopeLabel } from './ScopeLabel';
import { Sheet } from './Sheet';
import { IconBack, IconBell, IconBoard, IconClose, IconCode, IconFolder, IconGit, IconInfo, IconKey, IconKeyboard, IconKeyRow, IconLogout, IconMachine, IconMessage, IconMic, IconPalette, IconPerson, IconPuzzle, IconScheduled, IconSpark, IconSquareCheck } from './icons';
import { AccountRotationSettings } from './AccountRotation';
import { ClaudeAccountsSettings, ClaudeMachinesSettings } from './ClaudeAccounts';
import { GeminiAccountsSettings, GeminiMachinesSettings, GeminiWarningSettingsCard } from './GeminiAccounts';
import { AccessTokens } from './AccessTokens';
import { ExtensionMachines } from './Extension';
import { GitHubSettings } from './GitHub';
import { TrelloAccountSettings } from './TrelloSettings';
import { AutomationSettings } from './Automations';
import { AgentRules } from './AgentRules';
import { DayPicker } from './DayPicker';
import { FolderSettings } from './Folders';
import { KeybarSettings } from './KeybarSettings';
import { ShortcutSettings } from './ShortcutSettings';
import { HubConnection, machineEditing, MachinesList } from './Machines';
import { TwoFactorSettings } from './TwoFactor';

type PushState = 'unsupported' | 'insecure' | 'denied' | 'off' | 'on' | 'busy';

function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(s.length));
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function post(path: string, body: unknown): Promise<any> {
  const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return res.json();
}

async function detect(): Promise<PushState> {
  if (!window.isSecureContext) return 'insecure';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const sub = await currentSubscription();
  if (!sub) return 'off';
  // The browser may hold a subscription the hub forgot (data dir wiped): re-register it.
  const status = await fetch(`/api/push/status?endpoint=${encodeURIComponent(sub.endpoint)}`).then((r) => r.json());
  if (!status.subscribed) await post('/api/push/subscribe', { subscription: sub.toJSON() });
  return 'on';
}

/** Why the switch can't be used here (when it can, it says on or off by itself). */
const PUSH_NOTE: Partial<Record<PushState, string>> = {
  unsupported: 'Este navegador no admite notificaciones push.',
  insecure: 'Hace falta HTTPS para las notificaciones.',
  denied: 'Has bloqueado las notificaciones para este sitio. Actívalas en los ajustes del navegador.',
};

const PRESENCE_NOTE: Partial<Record<PresenceState, string>> = {
  unsupported: 'Este navegador no puede saber si estás usando el dispositivo (hace falta Chrome, Edge o Brave).',
  denied: 'Has bloqueado la detección de actividad para este sitio. Actívala en los ajustes del navegador.',
};

function logoutEverywhere(): void {
  dialog.value = {
    kind: 'confirm',
    title: '¿Cerrar todas las sesiones?',
    message: 'Todos los navegadores que hayan entrado con la contraseña, este incluido, tendrán que volver a escribirla.',
    confirm: 'Cerrar todas',
    danger: true,
    onSubmit: () => {
      sheet.value = null;
      void logout(true);
    },
  };
}

/** One setting: name, explanation, a switch on the right, and what goes with it underneath. */
function Toggle(props: { title: string; desc: ComponentChildren; on: boolean; disabled?: boolean; onChange: (on: boolean) => void; children?: ComponentChildren }) {
  return (
    <section class="setting">
      <div class="setting-row">
        <div class="setting-text">
          <h3>{props.title}</h3>
          <p class="dim small">{props.desc}</p>
        </div>
        <button
          class={`switch ${props.on ? 'on' : ''}`}
          role="switch"
          aria-checked={props.on}
          aria-label={props.title}
          disabled={props.disabled}
          onClick={() => props.onChange(!props.on)}
        />
      </div>
      {props.children}
    </section>
  );
}

/** The load's values the owner can show, in the order of the line under each machine. */
const STATS_CHOICES: [keyof MachineStatsShow, string][] = [
  ['cpu', 'CPU'],
  ['mem', 'Memoria'],
  ['temp', 'Temperatura'],
  ['disk', 'Disco'],
];

/**
 * Shows or hides one of the load's values for the whole hub. Built from the settings as they are now and shown here at
 * once, before the hub sends them back: two boxes changed before that broadcast would otherwise undo each other.
 * Without a connection nothing would reach the hub: the box goes back and a toast says so. Returns whether it was sent.
 */
function showStat(key: keyof MachineStatsShow, on: boolean): boolean {
  const s = hubSettings.value;
  if (!s) return false;
  if (wsStatus.value !== 'open') {
    toast('Sin conexión con el servidor central: no se ha cambiado', 'error');
    return false;
  }
  const machineStatsShow = { ...s.machineStatsShow, [key]: on };
  hubSettings.value = { ...s, machineStatsShow };
  hub.send({ t: 'settings', settings: { machineStatsShow } });
  return true;
}

/** Each section's icon, in the phone's list and the computer's column. */
const SECTION_ICONS: Record<SettingsTab, () => JSX.Element> = {
  appearance: IconPalette,
  notifications: IconBell,
  shortcuts: IconKeyboard,
  keys: IconKeyRow,
  machines: IconMachine,
  folders: IconFolder,
  claude: IconCode,
  agy: IconSpark,
  openspec: IconSquareCheck,
  dictation: IconMic,
  automations: IconScheduled,
  agents: IconMessage,
  trello: IconBoard,
  github: IconGit,
  extension: IconPuzzle,
  tokens: IconKey,
  about: IconInfo,
  account: IconPerson,
};

/** How long a section's page takes to slide in or out (the CSS animation's). */
const SLIDE_MS = 200;

/** «Cerrar sesión» at the end of the settings: asked first, since a row in a list is easy to hit by mistake. */
function askLogout(): void {
  dialog.value = {
    kind: 'confirm',
    title: '¿Cerrar sesión en este dispositivo?',
    message: 'Tendrás que volver a escribir la contraseña para entrar.',
    confirm: 'Cerrar sesión',
    danger: true,
    onSubmit: () => {
      sheet.value = null;
      void logout();
    },
  };
}

/** What the rows sum up at their right, from what the panel already has. */
function rowFacts(): SectionFacts {
  const info = updateInfo.value;
  return {
    theme: prefs.value.theme,
    machines: machinesInfo.value?.list.length ?? null,
    dictation: hubSettings.value?.dictation ?? null,
    openspec: hubSettings.value?.openspec ?? null,
    version: info?.current ?? null,
    // Empty while «Buscar actualizaciones» is off, as the notice's: the row says nothing new then.
    latest: latestRelease.value,
    // Every permission the section lists: the rules between spaces and the teams.
    agentRules: agentRules.value ? agentRules.value.length + agentTeams.value.length : null,
  };
}

/**
 * On the phone, the whole screen with its list of sections, and each section a page that slides
 * in over it; on a big screen, a wide card with the sections down the side.
 */
export function Settings() {
  if (sheet.value !== 'settings') return null;
  const blocks = settingsBlocks(auth.value?.method === 'password');
  return isDesktop.value ? <DesktopSettings blocks={blocks} /> : <PhoneSettings blocks={blocks} />;
}

const closeSettings = () => (sheet.value = null);
const goTo = (id: SettingsTab | null) => (settingsTab.value = id);

/**
 * A full-screen page: a bar with its round button and a small title, and a scrolling body that starts
 * with the large title. The small one shows once the large one has scrolled under the bar.
 */
function ScreenPage(props: { title: string; button: { label: string; icon: ComponentChildren; onClick: () => void }; class?: string; inert?: boolean; children: ComponentChildren }) {
  const body = useRef<HTMLDivElement>(null);
  const big = useRef<HTMLHeadingElement>(null);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const root = body.current;
    const title = big.current;
    if (!root || !title) return;
    // The body starts under the bar, so the title is gone once it leaves the body's top.
    const io = new IntersectionObserver(([e]) => setScrolled(!e.isIntersecting), { root, threshold: 0 });
    io.observe(title);
    return () => io.disconnect();
  }, []);
  return (
    <div class={`screen-page ${scrolled ? 'scrolled' : ''} ${props.class ?? ''}`} inert={props.inert}>
      <div class="screen-bar">
        <button class="screen-btn" aria-label={props.button.label} title={props.button.label} onClick={props.button.onClick}>
          {props.button.icon}
        </button>
        <span class="screen-bar-title" aria-hidden={!scrolled}>
          {props.title}
        </span>
      </div>
      <div class="screen-body" ref={body}>
        <h2 class="screen-title" ref={big}>
          {props.title}
        </h2>
        {props.children}
      </div>
    </div>
  );
}

/** The sections as rows in their blocks, each with its icon, its name and its short value. */
function SectionList({ blocks, password }: { blocks: SettingsBlock[]; password: boolean }) {
  const facts = rowFacts();
  return (
    <>
      {blocks.map((b, i) => (
        <section key={i} class="settings-block" aria-label={b.title ?? undefined}>
          {b.title && <h3 class="settings-block-title">{b.title}</h3>}
          <ul class="settings-rows">
            {b.sections.map((s) => {
              const Icon = SECTION_ICONS[s.id];
              const value = sectionValue(s.id, facts);
              return (
                <li key={s.id}>
                  <button class="settings-row" data-section={s.id} onClick={() => goTo(s.id)}>
                    <span class="settings-row-icon">
                      <Icon />
                    </span>
                    <span class="settings-row-label">{s.label}</span>
                    {value && <span class="settings-row-value">{value}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {password && (
        <ul class="settings-rows settings-block">
          <li>
            <button class="settings-row danger" onClick={askLogout}>
              <span class="settings-row-icon">
                <IconLogout />
              </span>
              <span class="settings-row-label">Cerrar sesión</span>
            </button>
          </li>
        </ul>
      )}
    </>
  );
}

/**
 * The phone: the list stays mounted under the section's page, so it keeps its scroll, and the page
 * stays a moment after the section is left (by its button, Escape or the phone's back button,
 * which all clear settingsTab) to slide out.
 */
function PhoneSettings({ blocks }: { blocks: SettingsBlock[] }) {
  const picked = blocks.flatMap((b) => b.sections).find((s) => s.id === settingsTab.value) ?? null;
  const [shown, setShown] = useState<SettingsSection | null>(picked);
  const [leaving, setLeaving] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (picked) {
      setShown(picked);
      setLeaving(false);
      return;
    }
    if (!shown) return;
    // Back on the list: the row that was opened gets the focus again.
    list.current?.querySelector<HTMLElement>(`[data-section="${shown.id}"]`)?.focus({ preventScroll: true });
    if (reducedMotion()) {
      setShown(null);
      return;
    }
    setLeaving(true);
    const t = setTimeout(() => {
      setShown(null);
      setLeaving(false);
    }, SLIDE_MS);
    return () => clearTimeout(t);
  }, [picked?.id]);
  // A page that opens takes the focus: the row that opened it is under it, inert.
  useEffect(() => {
    if (picked) list.current?.querySelector<HTMLElement>('.settings-page .screen-btn')?.focus({ preventScroll: true });
  }, [shown?.id]);
  const password = blocks.some((b) => b.sections.some((s) => s.id === 'account'));
  return (
    <Sheet title="Ajustes" screen onClose={picked ? () => goTo(null) : closeSettings}>
      <div class="settings-screens" ref={list}>
        <ScreenPage title="Ajustes" class="settings-home" inert={!!picked} button={{ label: 'Cerrar los ajustes', icon: <IconClose />, onClick: closeSettings }}>
          <SectionList blocks={blocks} password={password} />
        </ScreenPage>
        {shown && (
          <ScreenPage key={shown.id} title={shown.label} class={`settings-page ${leaving ? 'leaving' : ''}`} inert={leaving} button={{ label: 'Volver a Ajustes', icon: <IconBack />, onClick: () => goTo(null) }}>
            <SettingsSection id={shown.id} />
          </ScreenPage>
        )}
      </div>
    </Sheet>
  );
}

/** A big screen: a wide card, the sections down the side in their blocks and the one shown at the right. */
function DesktopSettings({ blocks }: { blocks: SettingsBlock[] }) {
  const sections = blocks.flatMap((b) => b.sections);
  const current = sections.find((s) => s.id === settingsTab.value) ?? sections[0];
  const password = sections.some((s) => s.id === 'account');
  return (
    <Sheet title="Ajustes" class="settings-sheet" onClose={closeSettings}>
      <div class="settings-layout">
        <nav class="settings-nav" aria-label="Secciones de los ajustes">
          <div role="tablist" aria-orientation="vertical" aria-label="Secciones de los ajustes">
            {blocks.map((b, i) => (
              <div key={i} class="settings-nav-block" role="presentation">
                {b.title && (
                  <span class="settings-nav-title" role="presentation">
                    {b.title}
                  </span>
                )}
                {b.sections.map((s) => {
                  const Icon = SECTION_ICONS[s.id];
                  return (
                    <button key={s.id} role="tab" aria-selected={current.id === s.id} class={current.id === s.id ? 'on' : ''} onClick={() => goTo(s.id)}>
                      <Icon />
                      <span>{s.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          {password && (
            <button class="settings-nav-logout" onClick={askLogout}>
              <IconLogout />
              <span>Cerrar sesión</span>
            </button>
          )}
        </nav>
        <div class="settings-panel" role="tabpanel" aria-label={current.label}>
          <h3 class="settings-title">{current.label}</h3>
          <SettingsSection id={current.id} />
        </div>
      </div>
    </Sheet>
  );
}

function SettingsSection({ id }: { id: SettingsTab }) {
  switch (id) {
    case 'appearance':
      return <AppearanceSettings />;
    case 'notifications':
      return <NotificationSettings />;
    case 'shortcuts':
      return <ShortcutSettings />;
    case 'keys':
      return <KeybarSettings />;
    case 'machines':
      return <MachineSettings />;
    case 'folders':
      return <FolderSettings />;
    case 'claude':
      return <ClaudeCodeSettings />;
    case 'agy':
      return <AntigravitySettings />;
    case 'openspec':
      return <OpenSpecSettings />;
    case 'dictation':
      return <DictationSettings />;
    case 'automations':
      return <AutomationSettings />;
    case 'agents':
      return <AgentRules />;
    case 'trello':
      return <TrelloAccountSettings />;
    case 'github':
      return <GitHubSettings />;
    case 'extension':
      return <ExtensionMachines />;
    case 'tokens':
      return <AccessTokens />;
    case 'about':
      return <AboutSettings />;
    case 'account':
      return <AccountSettings />;
  }
}


const THEMES: [Prefs['theme'], string][] = [
  ['dark', 'Oscuro'],
  ['light', 'Claro'],
  ['system', 'Sistema'],
];

const LIST_VIEWS: [Prefs['listView'], string][] = [
  ['detailed', 'Detallada'],
  ['compact', 'Condensada'],
];

/** «Mascotas que saltan a la vez», kept on leaving the field or with Enter; a value it does not take is said and left as it was. */
function MascotJumps() {
  const { mascots, mascotJumps } = prefs.value;
  const [typed, setTyped] = useState<string | null>(null);
  const [problem, setProblem] = useState(false);
  const commit = () => {
    if (typed === null) return;
    const jumps = parseMascotJumps(typed);
    if (jumps !== null) setPref('mascotJumps', jumps);
    setProblem(jumps === null);
    setTyped(null);
  };
  return (
    <section class="setting">
      <h3>Mascotas que saltan a la vez</h3>
      <p class="dim small">Cuando varias tareas cambian de columna a la vez en «Agentes», cuántas mascotas saltan en este dispositivo: las demás tarjetas cambian de columna con un fundido. Con 0 no salta ninguna.</p>
      <input
        class="text-input jumps-input"
        type="number"
        min={0}
        max={MASCOT_JUMPS_MAX}
        step={1}
        inputMode="numeric"
        aria-label="Mascotas que saltan a la vez"
        disabled={!mascots}
        value={typed ?? String(mascotJumps)}
        onInput={(e) => setTyped(e.currentTarget.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && commit()}
      />
      {problem && (
        <p class="jumps-problem small" role="alert">
          Tiene que ser un número entero del 0 al {MASCOT_JUMPS_MAX}.
        </p>
      )}
    </section>
  );
}

/** How the panel looks: on this device, its theme and list; on every device, how spaces and the machines' load show. */
function AppearanceSettings() {
  const s = hubSettings.value;
  const theme = prefs.value.theme;
  const listView = prefs.value.listView;
  return (
    <>
      <ScopeLabel scope="device" />
      <section class="setting">
        <h3>Tema</h3>
        <p class="dim small">Los colores del panel y del terminal en este dispositivo. «Sistema» sigue el modo claro u oscuro que tenga configurado.</p>
        <div class="seg" role="radiogroup" aria-label="Tema">
          {THEMES.map(([id, label]) => (
            <button key={id} role="radio" aria-checked={theme === id} class={theme === id ? 'on' : ''} onClick={() => setPref('theme', id)}>
              {label}
            </button>
          ))}
        </div>
      </section>

      <section class="setting">
        <h3>Vista de la lista</h3>
        <p class="dim small">
          Cómo se ven los espacios y sus agentes y terminales en este dispositivo. «Detallada» añade a cada uno su worktree de git o, si no está en uno, la rama (fuera de
          un repo, su carpeta); «Condensada» deja cada uno en una sola línea, más baja, para que quepan más.
        </p>
        <div class="seg" role="radiogroup" aria-label="Vista de la lista">
          {LIST_VIEWS.map(([id, label]) => (
            <button key={id} role="radio" aria-checked={listView === id} class={listView === id ? 'on' : ''} onClick={() => setPref('listView', id)}>
              {label}
            </button>
          ))}
        </div>
      </section>
      <Toggle
        title="Mascotas de los agentes"
        desc="Dibuja el estado de cada agente como su mascota animada. Desactívalo para volver a los emojis (🙋 💬 ✅ 🔨 🤖) en este dispositivo."
        on={prefs.value.mascots}
        onChange={(on) => setPref('mascots', on)}
      />
      <MascotJumps />
      {s && <ScopeLabel scope="all" />}
      {s && (
        <Toggle
          title="Espacios de un agente en una fila"
          desc="Un espacio con un solo agente o terminal se muestra como una única fila, sin cabecera aparte. Desactívalo para ver siempre el espacio y sus agentes y terminales por separado."
          on={s.soloSpaces}
          onChange={(on) => hub.send({ t: 'settings', settings: { soloSpaces: on } })}
        />
      )}
      {s && (
        <section class="setting">
          <h3>Carga de las máquinas</h3>
          <p class="dim small">Lo que sale bajo el nombre de cada máquina y en su detalle. Lo que desmarques deja de leerse; sin ninguno marcado, el servidor central no lee las máquinas.</p>
          <div class="stats-show" role="group" aria-label="Qué se muestra de la carga">
            {STATS_CHOICES.map(([key, label]) => (
              <label key={key} class="kb-check">
                <input
                  type="checkbox"
                  checked={s.machineStatsShow[key]}
                  onChange={(e) => {
                    const box = e.currentTarget;
                    if (!showStat(key, box.checked)) box.checked = !box.checked;
                  }}
                />
                {label}
              </label>
            ))}
          </div>
        </section>
      )}
      {s && anyStatsShown(s.machineStatsShow) && (
        <section class="setting">
          <h3>Cada cuánto se lee</h3>
          <p class="dim small">Más a menudo, la carga va más al día, pero cada lectura es un comando más en cada máquina.</p>
          <div class="seg" role="radiogroup" aria-label="Cada cuánto se lee la carga">
            {MACHINE_STATS_INTERVALS.map((secs) => (
              <button
                key={secs}
                role="radio"
                aria-checked={s.machineStatsInterval === secs}
                class={s.machineStatsInterval === secs ? 'on' : ''}
                onClick={() => hub.send({ t: 'settings', settings: { machineStatsInterval: secs } })}
              >
                {secs} s
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

/** This browser's notifications and whether using it silences them; then the quiet schedule, for every device. */
function NotificationSettings() {
  const [push, setPush] = useState<PushState>('busy');
  useEffect(() => {
    detect().then(setPush, () => setPush('unsupported'));
  }, []);

  const enable = async () => {
    setPush('busy');
    try {
      if ((await Notification.requestPermission()) !== 'granted') return setPush('denied');
      if (!vapidKey.value) throw new Error('El servidor no ha enviado su clave VAPID');
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(vapidKey.value) });
      await post('/api/push/subscribe', { subscription: sub.toJSON() });
      hub.setPushEndpoint(sub.endpoint);
      setPush('on');
      toast('Notificaciones activadas');
    } catch (err) {
      toast(`No se pudieron activar: ${(err as Error).message}`, 'error');
      setPush(await detect().catch(() => 'unsupported' as const));
    }
  };

  const disable = async () => {
    setPush('busy');
    const sub = await currentSubscription();
    if (sub) {
      await post('/api/push/unsubscribe', { endpoint: sub.endpoint }).catch(() => {});
      await sub.unsubscribe();
    }
    hub.setPushEndpoint(null);
    setPush('off');
  };

  const test = async () => {
    const sub = await currentSubscription();
    const res = await post('/api/push/test', { endpoint: sub?.endpoint }).catch((e) => ({ ok: false, error: e.message }));
    toast(res.ok ? 'Notificación de prueba enviada' : `Fallo al enviar: ${res.error ?? 'sin destinatarios'}`, res.ok ? 'info' : 'error');
  };

  const presence = presenceState.value;
  return (
    <>
      <ScopeLabel scope="device" />
      <Toggle
        title="Notificaciones"
        desc="Avisos de 🙋 preguntas, 💬 permisos y ✅ tareas terminadas de tus agentes en este dispositivo, salvo que ya lo estés mirando."
        on={push === 'on'}
        disabled={push !== 'on' && push !== 'off'}
        onChange={(on) => void (on ? enable() : disable())}
      >
        {PUSH_NOTE[push] && <p class="settings-state small">{PUSH_NOTE[push]}</p>}
        {push === 'on' && (
          <div class="row-btns">
            <button class="btn" onClick={test}>
              Enviar prueba
            </button>
          </div>
        )}
      </Toggle>

      <Toggle
        title="Silenciar mientras lo uso"
        desc="Si has usado el teclado o el ratón en los últimos 5 minutos (en cualquier aplicación) y la pantalla no está bloqueada, las notificaciones llegan solo a este dispositivo; si aquí no las tienes activadas, llegan a los demás. Con esta app a la vista solo llegan las de lo que no aparece en «Pendientes» ni en «Actividad», como el aviso de un límite de Copilot. Necesita esta app abierta, aunque sea oculta o en segundo plano."
        on={presence === 'on'}
        disabled={presence !== 'on' && presence !== 'off'}
        onChange={(on) => (on ? void enablePresence() : disablePresence())}
      >
        {PRESENCE_NOTE[presence] && <p class="settings-state small">{PRESENCE_NOTE[presence]}</p>}
      </Toggle>
      <ScopeLabel scope="all" note="Las horas son las del servidor central, como las de las automatizaciones." />
      <QuietHoursSettings />
    </>
  );
}

/** Ajustes › Máquinas: the hub's machines, and how it reaches them. */
function MachineSettings() {
  // While a machine is added or edited, only its form (the same MachinesList: it stays mounted).
  const editing = !!machineEditing.value;
  return (
    <>
      <MachinesList />
      {!editing && <HubConnection />}
    </>
  );
}

/** What the hub does with Claude Code on every machine: its accounts, its machines, the account switch, the status line's limits and the window titles. */
function ClaudeCodeSettings() {
  const s = hubSettings.value;
  return (
    <>
      <ScopeLabel scope="all" />
      <ClaudeAccountsSettings />
      <ClaudeMachinesSettings />
      <AccountRotationSettings />
      {s && (
        <Toggle
          title="Límites en la status line"
          desc="Los límites de 5 h y semanal al final de la línea de estado de Claude Code. Desactívalo si la barra de tmux ya los muestra; en el panel siguen siempre en la franja de arriba."
          on={s.limitsInStatusLine}
          onChange={(on) => hub.send({ t: 'settings', settings: { limitsInStatusLine: on } })}
        />
      )}
      {s && (
        <Toggle
          title="Título de los agentes a partir del primer prompt"
          desc="Con el primer mensaje de cada sesión nueva de Claude Code, de Antigravity o de GitHub Copilot CLI (al empezar o tras /clear), el agente se pone un título corto con lo que le pides. También los que abre el panel con nombre propio (una automatización, un mensaje programado, un worktree o una carpeta temporal). Nunca cambia un nombre que le hayas puesto tú ni el de una tarea de Trello o GitHub. Una máquina con un kit anterior no lo hace hasta que lo actualices."
          on={s.windowTitles}
          onChange={(on) => hub.send({ t: 'settings', settings: { windowTitles: on } })}
        />
      )}
    </>
  );
}

/** Antigravity: the Gemini accounts the hub keeps, its machines, and when it warns about their limits. */
function AntigravitySettings() {
  return (
    <>
      <ScopeLabel scope="all" />
      <GeminiAccountsSettings />
      <GeminiMachinesSettings />
      <GeminiWarningSettingsCard />
    </>
  );
}

/** The hub's version, and whether it looks for new ones. */
function AboutSettings() {
  const info = updateInfo.value;
  const latest = info?.latest?.version;
  const updateState = !info?.enabled
    ? null
    : latest && newer(latest, info.current)
      ? `Hay una versión nueva: ${latest} (este servidor tiene la ${info.current}).`
      : `Al día: versión ${info.current}.`;
  return (
    <>
      <ScopeLabel scope="all" />
      {info && (
        <section class="setting">
          <h3>Versión</h3>
          <p class="dim small">
            twb {info.current}
            {info.branch && ` · rama ${info.branch}`}
            {info.released && (
              <>
                {' · '}
                <a href={info.released.url} target="_blank" rel="noreferrer">
                  notas de la versión
                </a>
              </>
            )}
          </p>
        </section>
      )}
      {info && (
        <Toggle
          title="Buscar actualizaciones"
          desc="Una vez al día el servidor central mira en GitHub si hay una versión nueva de twb, y avisa también de las máquinas cuyo kit va por detrás. No se envía ningún dato."
          on={info.enabled}
          onChange={(on) => hub.send({ t: 'updateCheck', enabled: on })}
        >
          {updateState && <p class="settings-state small">{updateState}</p>}
        </Toggle>
      )}
    </>
  );
}

/** OpenSpec, for the whole hub: one switch for every place the panel shows the changes of a repository. */
function OpenSpecSettings() {
  const s = hubSettings.value;
  if (!s) return null;
  return (
    <>
      <ScopeLabel scope="all" />
      <Toggle
        title="Mostrar OpenSpec"
        desc={
          <>
            Muestra una línea por cambio, con su barra de progreso y su revisión, en la lista, en «Pendientes» y en «Agentes»; los botones «☑» de la cabecera de un agente o terminal abierto; «Propuesta de
            &lt;cambio&gt;» y «Cambios de OpenSpec» en su menú ⋯, y la pestaña «Cambios» con el grafo de cada cambio. Las líneas y los botones solo salen en los repositorios con{' '}
            <code>.claude/ka.json</code>. Apagado, el servidor central deja de leer los cambios en las máquinas.
          </>
        }
        on={s.openspec}
        onChange={(on) => hub.send({ t: 'settings', settings: { openspec: on } })}
      />
    </>
  );
}

const MIC_MODES: [DictationButton, string][] = [
  ['hold', 'Mantener pulsado'],
  ['toggle', 'Tocar y volver a tocar'],
];

const LLM_STATE = { unset: 'sin configurar en el servidor', ok: 'responde', down: 'no responde' } as const;

/** Dictation, for the whole hub: on or off, how the transcript is cleaned up, and the glossary. */
function DictationSettings() {
  const s = hubSettings.value;
  const info = dictationInfo.value;
  const [glossary, setGlossary] = useState(s?.dictationGlossary ?? '');
  useEffect(() => setGlossary(s?.dictationGlossary ?? ''), [s?.dictationGlossary]);
  if (!s) return null;
  const set = (patch: Partial<typeof s>) => hub.send({ t: 'settings', settings: patch });
  const state = s.dictation ? (notReady(info) ?? 'Listo.') : null;
  const llm = info?.llm ?? 'unset';
  return (
    <>
      <ScopeLabel scope="all" />
      <Toggle
        title="Dictado"
        desc={
          <>
            Un botón 🎤 que flota sobre el terminal, en la esquina inferior derecha, y un atajo de teclado. Mientras hablas, el servidor central transcribe cada frase al hacer
            una pausa y la escribe en el panel, sin Enter salvo con «Enviar al terminar». Nada sale de tu red. Los modelos de voz (Parakeet v3 y el detector de pausas Silero) se
            descargan la primera vez (unos 670 MB) y ocupan alrededor de 1 GB de memoria del servidor.
          </>
        }
        on={s.dictation}
        onChange={(on) => set({ dictation: on })}
      >
        {state && <p class="settings-state small">{state}</p>}
      </Toggle>
      {s.dictation && (
        <>
          <section class="setting">
            <h3>Modo de grabación</h3>
            <p class="dim small">
              {s.dictationButton === 'toggle'
                ? 'Toca 🎤, o pulsa el atajo, para empezar a hablar, y otra vez para terminar; ✕ lo para y tira la frase que no se ha escrito aún.'
                : 'Mantén pulsado 🎤, o el atajo, mientras hablas, y suéltalo para terminar. Para descartarlo, desliza el dedo fuera del botón antes de soltar: se para y tira la frase que no se ha escrito aún.'}
            </p>
            <div class="seg" role="radiogroup" aria-label="Modo de grabación">
              {MIC_MODES.map(([id, label]) => (
                <button key={id} role="radio" aria-checked={s.dictationButton === id} class={s.dictationButton === id ? 'on' : ''} onClick={() => set({ dictationButton: id })}>
                  {label}
                </button>
              ))}
            </div>
          </section>
          <Toggle
            title="Enviar al terminar"
            desc="Al terminar de dictar, pulsa Enter después del último texto, así se envía sin tocar nada más. Solo con un agente (Claude Code, Antigravity o GitHub Copilot CLI) esperando, según el icono del panel (🤖 o ✅): mientras trabaja, si te pide un permiso o te hace una pregunta, o en un terminal, el texto se escribe sin Enter. Si no se entiende nada, no se envía nada."
            on={s.dictationSend}
            onChange={(on) => set({ dictationSend: on })}
          />
          <section class="setting">
            <h3>Atajo de teclado</h3>
            <p class="dim small">
              <kbd class="shortcut">{shortcutText(dictationShortcut())}</kbd>{' '}
              {s.dictationButton === 'toggle'
                ? 'Púlsalo una vez para empezar y otra para enviar.'
                : 'Mantenlo pulsado mientras hablas y suéltalo para enviar.'}{' '}
              Sigue el modo de grabación. Esc para el dictado y tira la frase que no se ha escrito aún.
            </p>
            <div class="row-btns">
              <button class="btn" onClick={() => (settingsTab.value = 'shortcuts')}>
                Cambiarlo en Atajos
              </button>
            </div>
          </section>
          <section class="setting">
            <h3>Limpieza</h3>
            <p class="dim small">
              Al terminar de dictar, un modelo local limpia todo lo dictado: quita las muletillas, se queda con la última versión cuando te corriges («la dos, no, la
              tres») y arregla los términos técnicos, con el glosario y lo que hay en la pantalla del panel. Con un agente (Claude Code, Antigravity o GitHub Copilot CLI), vacía su caja de texto (también lo que
              hubieras escrito antes) y escribe ahí el texto limpio, salvo que la caja tenga un adjunto (una imagen o un texto pegado largo); en un
              terminal u otro programa, lo dictado se queda tal y como se oyó.
            </p>
            <div class="seg" role="radiogroup" aria-label="Limpieza del dictado">
              <button role="radio" aria-checked={s.dictationCleanup === 'llm'} class={s.dictationCleanup === 'llm' ? 'on' : ''} onClick={() => set({ dictationCleanup: 'llm' })}>
                {info?.llmModel ?? 'Qwen3.5 4B'}
              </button>
              <button role="radio" aria-checked={s.dictationCleanup === 'none'} class={s.dictationCleanup === 'none' ? 'on' : ''} onClick={() => set({ dictationCleanup: 'none' })}>
                Sin limpieza
              </button>
            </div>
            {s.dictationCleanup === 'llm' && <p class="settings-state small">Modelo de limpieza: {LLM_STATE[llm]}.</p>}
          </section>
          {s.dictationCleanup === 'llm' && (
            <section class="setting">
              <h3>Tiempo máximo</h3>
              <p class="dim small">Lo que puede tardar la limpieza. Si pasa de ahí, el texto va tal y como se oyó. Los dictados largos necesitan más.</p>
              <div class="seg" role="radiogroup" aria-label="Tiempo máximo de la limpieza">
                {DICTATION_TIMEOUTS.map((secs) => (
                  <button key={secs} role="radio" aria-checked={s.dictationTimeout === secs} class={s.dictationTimeout === secs ? 'on' : ''} onClick={() => set({ dictationTimeout: secs })}>
                    {secs} s
                  </button>
                ))}
              </div>
            </section>
          )}
          <section class="setting">
            <h3>Glosario</h3>
            <p class="dim small">Nombres y términos que el reconocimiento suele oír mal (uno por línea): proyectos, herramientas, comandos.</p>
            <textarea
              class="glossary"
              rows={5}
              value={glossary}
              placeholder={'tmux\npnpm\nClaude Code'}
              spellcheck={false}
              autocapitalize="off"
              onInput={(e) => setGlossary(e.currentTarget.value)}
              onBlur={() => glossary !== s.dictationGlossary && set({ dictationGlossary: glossary })}
            />
          </section>
        </>
      )}
    </>
  );
}

/** The quiet schedule, for the whole hub: when no push notification goes out to any device. */
function QuietHoursSettings() {
  const s = hubSettings.value;
  const [problem, setProblem] = useState<string | null>(null);
  // The times as typed: a time field fires change on every digit, so they are saved when it loses focus.
  const [from, setFrom] = useState(s?.quietHours.from ?? '');
  const [to, setTo] = useState(s?.quietHours.to ?? '');
  useEffect(() => setFrom(s?.quietHours.from ?? ''), [s?.quietHours.from]);
  useEffect(() => setTo(s?.quietHours.to ?? ''), [s?.quietHours.to]);
  if (!s) return null;
  const q = s.quietHours;
  const save = (patch: Partial<QuietHours>) => {
    // The hub's schedule as it is now, not as this render saw it: two taps before the hub answers build on each other.
    const current = hubSettings.value;
    if (!current) return;
    const { save: quietHours, problem: why } = editQuietHours(current.quietHours, { from, to }, patch);
    setProblem(why);
    if (!quietHours) return;
    setFrom(quietHours.from);
    setTo(quietHours.to);
    // Shown here at once, before the hub sends it back to every device.
    hubSettings.value = { ...current, quietHours };
    hub.send({ t: 'settings', settings: { quietHours } });
  };
  const saveTimes = () => {
    const saved = hubSettings.value?.quietHours;
    if (from !== saved?.from || to !== saved?.to) save({ from, to });
  };
  return (
    <>
      <Toggle
        title="Horario de descanso"
        desc="Dentro del horario no se envía ninguna notificación push: ni 🙋 preguntas, 💬 permisos o ✅ tareas terminadas, ni los avisos de automatizaciones que no se han podido lanzar. Lo pendiente se sigue viendo en el panel. «Enviar prueba» llega siempre."
        on={q.enabled}
        onChange={(on) => save({ enabled: on })}
      >
        <p class="settings-state small">{describeQuietHours(q)}.</p>
      </Toggle>
      <section class="setting">
        <h3>Franja</h3>
        <p class="dim small">Si acaba antes de empezar, cruza la medianoche y cuenta para el día en que empieza: marcar el viernes con 22:00 a 08:00 silencia hasta el sábado a las 08:00.</p>
        <div class="quiet-window">
          <label>
            Desde
            <input class="text-input" type="time" value={from} required onInput={(e) => setFrom(e.currentTarget.value)} onBlur={saveTimes} />
          </label>
          <label>
            Hasta
            <input class="text-input" type="time" value={to} required onInput={(e) => setTo(e.currentTarget.value)} onBlur={saveTimes} />
          </label>
        </div>
        {problem && (
          <p class="quiet-problem small" role="alert">
            {problem}
          </p>
        )}
        <DayPicker days={q.days} label="Días de la franja" onChange={(days) => save({ days })} />
      </section>
      <section class="setting">
        <h3>Días enteros</h3>
        <p class="dim small">Silenciados de 00:00 a 24:00, diga lo que diga la franja. Por ejemplo, los fines de semana.</p>
        <DayPicker days={q.allDay} label="Días enteros" onChange={(allDay) => save({ allDay })} />
      </section>
    </>
  );
}

/** Password login only: two-step verification and the sessions. */
function AccountSettings() {
  return (
    <>
      <TwoFactorSettings />
      <section class="setting">
        <h3>Sesión</h3>
        <p class="dim small">Se cierra sola tras {auth.value?.days ?? 30} días sin abrir el panel en este dispositivo.</p>
        <div class="row-btns">
          <button class="btn" onClick={() => void logout()}>
            Cerrar sesión
          </button>
          <button class="btn" onClick={logoutEverywhere}>
            En todos los dispositivos
          </button>
        </div>
      </section>
    </>
  );
}
