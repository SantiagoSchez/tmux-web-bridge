import { useEffect, useState } from 'preact/hooks';
import { sanitizeGeminiWarning } from '../../../shared/gemini';
import type { GeminiAccount, GeminiAccountsInfo, GeminiWarningSettings } from '../../../shared/types';
import { addGeminiAccount, canSwitch, pendingTexts, pickGeminiHost, removeGeminiAccount, renameGeminiAccount, restartGeminiAgy, useGeminiAccount } from '../geminiAccounts';
import { geminiInfo, hosts, hubSettings, toast, type Dialog } from '../state';
import { hub } from '../ws';
import { Threshold } from './AccountRotation';
import { AccountsCard, MachinesCard, type AccountEntry } from './AgentAccounts';
import { openAgyHost } from './LimitsBar';
import { Select } from './Select';
import { Sheet } from './Sheet';

// Ajustes › Antigravity: the Gemini accounts the hub keeps and the machines with agy (drawn by the cards both
// agents share, AgentAccounts.tsx, fed from here), the warning thresholds, and the dialog that adds an account
// through agy's own login. The hub decides (server/src/gemini-accounts.ts, server/src/gemini-watch.ts).

/**
 * agy's login run from the panel, on a connected Linux machine with agy: Google's page opens in another
 * tab and shows a code to paste here. The hub keeps the login. agy gives up on a refused code and a code
 * only works with its own run's link, so the hub starts a new run: its error and its new link come in
 * `geminiInfo`, which this dialog reads again.
 */
export function GeminiLoginDialog({ d, close }: { d: Extract<Dialog, { kind: 'geminiLogin' }>; close: () => void }) {
  const info = geminiInfo.value;
  const runners = info?.runners ?? [];
  const meant = d.account ? info?.accounts.find((a) => a.id === d.account) : undefined;
  const [host, setHost] = useState<string | null>(null);
  const [started, setStarted] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);
  const chosen = host && runners.some((r) => r.id === host) ? host : (runners[0]?.id ?? null);
  const login = info?.login && info.login.host === chosen ? info.login : undefined;

  // The login starts on the machine picked, and again on another when it changes (the hub ends the first).
  useEffect(() => {
    if (!chosen) return;
    setStarted(null);
    setError(null);
    setRefused(false);
    setCode('');
    hub.gemini({ op: 'loginStart', host: chosen }).then(
      () => setStarted(chosen),
      (e: Error) => setError(e.message),
    );
  }, [chosen]);
  // Closing the dialog ends the login and removes its temporary home on the machine.
  useEffect(() => () => void hub.gemini({ op: 'loginCancel' }).catch(() => {}), []);

  const ready = started === chosen && !!login?.url;
  // The hub closes a login nobody finished in 15 minutes.
  const expired = started === chosen && started !== null && !login && !busy;

  const submit = async (e: Event) => {
    e.preventDefault();
    if (!ready || !code.trim() || busy) return;
    setBusy(true);
    setError(null);
    // Read before the hub answers: its broadcast may list the new account by then.
    const known = new Set((geminiInfo.value?.accounts ?? []).map((a) => a.id));
    try {
      const r = await hub.gemini<{ id: string; alias: string; email: string } | null>({ op: 'loginFinish', code: code.trim() });
      if (!r) {
        // agy refused the code: the dialog now shows agy's error and the link of a new attempt.
        setCode('');
        setRefused(true);
        setBusy(false);
        return;
      }
      close();
      if (meant && r.id !== meant.id) toast(`Has iniciado sesión con ${r.alias}, no con ${meant.alias}: se queda guardada, sin cambiar nada`, 'error');
      else toast(known.has(r.id) ? `Sesión de ${r.alias} guardada` : `Cuenta ${r.alias} añadida`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  const title = meant ? `Iniciar sesión con ${meant.alias}` : 'Añadir una cuenta de Gemini';
  if (info && !runners.length)
    return (
      <Sheet title={title} onClose={close}>
        <p class="sheet-text">Para añadir una cuenta hace falta una máquina Linux conectada con agy instalado, porque el inicio de sesión se hace allí. Ahora no hay ninguna.</p>
        <div class="sheet-actions">
          <button type="button" class="btn btn-primary" onClick={close}>
            Cerrar
          </button>
        </div>
      </Sheet>
    );
  return (
    <Sheet title={title} subtitle={meant ? meant.email : undefined} onClose={close}>
      <form class="claude-login" onSubmit={submit}>
        <ol class="claude-login-steps">
          {runners.length > 1 && (
            <li>
              Máquina en la que se hace el inicio de sesión:
              <Select
                class="text-input"
                aria-label="Máquina del inicio de sesión"
                value={chosen ?? ''}
                options={runners.map((r) => ({ value: r.id, label: r.name }))}
                onChange={setHost}
                disabled={busy}
              />
            </li>
          )}
          <li>
            Abre la página de Google e inicia sesión con {meant ? <b>{meant.email}</b> : 'la cuenta que quieras añadir'}.
            {runners.length === 1 && ` El inicio de sesión corre en ${runners[0].name}, sin tocar el agy de esa máquina.`} Si el navegador ya tiene abierta otra cuenta de Google,
            cámbiala antes o usa una ventana privada.
            <div>
              <a class={`btn btn-primary ${ready ? '' : 'disabled'}`} href={ready ? login!.url : undefined} target="_blank" rel="noopener noreferrer" aria-disabled={!ready}>
                {ready || error || expired ? 'Abrir el login de Google' : 'Preparando el enlace…'}
              </a>
            </div>
          </li>
          <li>
            Pega aquí el código que te muestra al terminar:
            <input
              class="text-input"
              value={code}
              placeholder="Código"
              autocapitalize="off"
              autocomplete="off"
              spellcheck={false}
              disabled={!ready}
              onInput={(e) => setCode(e.currentTarget.value)}
            />
          </li>
        </ol>
        {login?.error && (
          <p class="claude-login-error" role="alert">
            {refused ? `agy no ha aceptado el código: ${login.error}` : login.error}
            {refused && login.url ? ' El enlace de arriba es nuevo: ábrelo otra vez y pega el código que te dé.' : ''}
          </p>
        )}
        {expired && (
          <p class="claude-login-error" role="alert">
            El inicio de sesión se ha cerrado (a los 15 minutos sin terminarlo). Cierra este diálogo y empieza otro.
          </p>
        )}
        {error && (
          <p class="claude-login-error" role="alert">
            {error}
          </p>
        )}
        <div class="sheet-actions">
          <button type="button" class="btn" onClick={close}>
            Cancelar
          </button>
          <button type="submit" class="btn btn-primary" disabled={!ready || !code.trim() || busy}>
            {busy ? 'Comprobando…' : 'Guardar'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

/** What a machine's agy is signed in with, for the list of machines: the account's alias, «Sin sesión», or the email of an account the hub does not keep. */
function machineAccountText(m: GeminiAccountsInfo['machines'][number], accounts: GeminiAccount[]): string {
  if (m.account) return accounts.find((a) => a.id === m.account)?.alias ?? 'Sin sesión';
  return m.email ? `${m.email} · no está en el hub` : 'Sin sesión';
}

/** What a Gemini account shows and does in the card; `here` is the machine of the open agy window, if any. */
function entryOf(acc: GeminiAccount, here: string | undefined): AccountEntry {
  return {
    id: acc.id,
    alias: acc.alias,
    email: acc.email,
    plan: acc.plan,
    needsLogin: acc.needsLogin,
    usageError: acc.usageError,
    activeOn: acc.activeOn,
    pending: pendingTexts(acc).map((p) => ({ ...p, restart: { label: 'Reiniciar agy', disabled: !canSwitch(p.host), run: () => restartGeminiAgy(p.host) } })),
    useHere: here !== undefined && !acc.activeOn.includes(here) && !acc.needsLogin ? { disabled: !canSwitch(here), run: () => void useGeminiAccount(here, acc) } : undefined,
    pickHost: !acc.needsLogin && hosts.value.some((h) => !acc.activeOn.includes(h.id)) ? () => pickGeminiHost(acc, here) : undefined,
    login: { label: 'Iniciar sesión otra vez', run: () => addGeminiAccount(acc.id) },
    rename: () => renameGeminiAccount(acc),
    remove: { run: () => removeGeminiAccount(acc) },
  };
}

/** «Cuentas de Gemini»: each account with its plan, the machines on it, a switch still pending, and its actions. */
export function GeminiAccountsSettings() {
  const info = geminiInfo.value;
  const here = openAgyHost();
  return (
    <AccountsCard
      title="Cuentas de Gemini"
      intro="Las cuentas de Google con las que usas Antigravity. El hub guarda el inicio de sesión de cada una y lo escribe en una máquina cuando se lo pides. El agy que ya está corriendo en ella no lo recoge hasta reiniciarse: lo reinicias tú con «Reiniciar agy», cuando te venga bien, y cada ventana vuelve a su conversación. El hub nunca reinicia un agy ni cambia de cuenta por sí solo. Lo que ya está iniciado en una máquina se añade solo."
      entries={info?.accounts.map((acc) => entryOf(acc, here))}
      empty="El hub no guarda ninguna cuenta todavía."
      addLabel="Añadir una cuenta de Gemini"
      onAdd={() => addGeminiAccount()}
    />
  );
}

/** «Máquinas con agy»: every machine the hub found agy on, with the account its agy is signed in with. */
export function GeminiMachinesSettings() {
  const info = geminiInfo.value;
  const accounts = info?.accounts ?? [];
  return <MachinesCard title="Máquinas con agy" machines={(info?.machines ?? []).map((m) => ({ id: m.id, name: m.name, account: machineAccountText(m, accounts) }))} />;
}

/** Saves a change of the warning thresholds, shown here at once, before the hub sends it back to every device. */
function saveWarning(patch: Partial<GeminiWarningSettings>): void {
  // The hub's settings as they are now, not as a render saw them: two changes in a row build on each other.
  const current = hubSettings.value;
  if (!current) return;
  const geminiWarning = sanitizeGeminiWarning({ ...current.geminiWarning, ...patch }, current.geminiWarning);
  hubSettings.value = { ...current, geminiWarning };
  hub.send({ t: 'settings', settings: { geminiWarning } });
}

/** «Aviso de límites»: the use of a machine's Gemini 5-hour or weekly bucket from which the hub warns. */
export function GeminiWarningSettingsCard() {
  const s = hubSettings.value?.geminiWarning;
  if (!s) return null;
  return (
    <section class="setting">
      <h3>Aviso de límites</h3>
      <p class="dim small">
        Cuando la cuenta de Gemini de una máquina llega a uno de estos usos de su límite de Gemini de 5 h o semanal, el hub avisa una vez por ventana en «Actividad» y con una notificación, y ofrece pasar la máquina a la cuenta con más
        margen con un solo toque. Solo avisa: no cambia nada por sí solo. Los límites de Claude y GPT no avisan.
      </p>
      <div class="rotation-thresholds">
        <Threshold saved={s.fiveHour} label="Límite de 5 h" onSave={(fiveHour) => saveWarning({ fiveHour })} />
        <Threshold saved={s.sevenDay} label="Límite semanal" onSave={(sevenDay) => saveWarning({ sevenDay })} />
      </div>
    </section>
  );
}
