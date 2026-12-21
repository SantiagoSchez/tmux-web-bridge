import type { GeminiAccount } from '../../shared/types';
import { dialog, geminiInfo, hosts, toast, type MenuItem } from './state';
import { hub } from './ws';

// The Gemini accounts of Antigravity the hub keeps: switching a machine's agy to one, and their
// menu. The hub decides (server/src/gemini-accounts.ts); a switch writes the login at once and
// restarts the machine's agy once none of its panes is working.

function hostName(id: string): string {
  return hosts.value.find((h) => h.id === id)?.name ?? id;
}

/** A pane a pending switch waits for, as the owner knows it: its window's name, else its id. */
function paneName(hostId: string, paneId: string): string {
  const host = hosts.value.find((h) => h.id === hostId);
  for (const session of host?.sessions ?? [])
    for (const window of session.windows) if (window.panes.some((p) => p.id === paneId)) return `«${window.name}»`;
  return paneId;
}

/** What each pending switch to the account waits for, one sentence per machine; empty when none is pending. */
export function pendingTexts(acc: GeminiAccount): string[] {
  return acc.pending.map((p) => {
    const name = hostName(p.host);
    return p.waiting.length
      ? `${name}: el cambio espera a que ${p.waiting.length === 1 ? 'termine' : 'terminen'} ${p.waiting.map((id) => paneName(p.host, id)).join(', ')}`
      : `${name}: reiniciando su agy`;
  });
}

/** Whether a machine can be switched now: connected. */
function canSwitch(hostId: string): boolean {
  return hosts.value.find((h) => h.id === hostId)?.status === 'ok';
}

/**
 * Makes `acc` the account of the machine's agy. The hub writes its login at once and restarts the
 * machine's agy when none of its panes is working: until then the switch is pending, which the
 * toast says.
 */
export async function useGeminiAccount(hostId: string, acc: Pick<GeminiAccount, 'id' | 'alias'>): Promise<void> {
  try {
    await hub.gemini({ op: 'switch', id: acc.id, host: hostId });
    const pending = geminiInfo.value?.accounts.find((a) => a.id === acc.id)?.pending.some((p) => p.host === hostId);
    toast(pending ? `${hostName(hostId)} pasará a ${acc.alias} cuando termine su agy` : `${hostName(hostId)} usa ahora ${acc.alias}`);
  } catch (err) {
    toast((err as Error).message, 'error');
  }
}

/** Opens the dialog that adds an account (or, with `account`, another login of one the hub keeps). */
export function addGeminiAccount(account?: string): void {
  dialog.value = { kind: 'geminiLogin', account };
}

export function renameGeminiAccount(acc: GeminiAccount): void {
  dialog.value = {
    kind: 'prompt',
    title: 'Cambiar el nombre de la cuenta',
    label: acc.email,
    value: acc.alias,
    confirm: 'Guardar',
    onSubmit: (alias) => {
      if (!alias.trim() || alias === acc.alias) return;
      hub.gemini({ op: 'rename', id: acc.id, alias: alias.trim() }).catch((e: Error) => toast(e.message, 'error'));
    },
  };
}

/** Asks first: the hub forgets the login at once, and the machines on the account keep theirs. */
export function removeGeminiAccount(acc: GeminiAccount): void {
  dialog.value = {
    kind: 'confirm',
    title: `¿Quitar ${acc.alias}?`,
    message: `El hub olvida su inicio de sesión (${acc.email}). Las máquinas que la usan siguen con su agy iniciado con ella. Para volver a tenerla en el hub habrá que añadirla otra vez.`,
    confirm: 'Quitar',
    danger: true,
    onSubmit: () =>
      void hub.gemini({ op: 'remove', id: acc.id }).then(
        () => toast(`${acc.alias} quitada del hub`),
        (e: Error) => toast(e.message, 'error'),
      ),
  };
}

/** The machines that do not use the account yet, to pick one; the open window's machine comes first. */
export function pickGeminiHost(acc: GeminiAccount, here?: string): void {
  const free = hosts.value.filter((h) => !acc.activeOn.includes(h.id));
  dialog.value = {
    kind: 'menu',
    title: `Usar ${acc.alias} en…`,
    items: [...free.filter((h) => h.id === here), ...free.filter((h) => h.id !== here)].map((h) => ({
      label: h.id === here ? `${h.name} (esta ventana)` : h.name,
      icon: h.id === here ? '●' : '○',
      disabled: !canSwitch(h.id),
      run: () => void useGeminiAccount(h.id, acc),
    })),
  };
}

/**
 * An account's menu: where it is in use and any switch still pending, «Usar aquí» (the open window's
 * machine) or on another machine, another login of it, a new name, and removing it.
 */
export function geminiAccountMenu(acc: GeminiAccount, here?: string): void {
  const items: MenuItem[] = [];
  if (here !== undefined && !acc.activeOn.includes(here) && !acc.needsLogin)
    items.push({ label: `Usar aquí (${hostName(here)})`, icon: '●', disabled: !canSwitch(here), run: () => void useGeminiAccount(here, acc) });
  if (!acc.needsLogin && hosts.value.some((h) => !acc.activeOn.includes(h.id) && h.id !== here)) items.push({ label: 'Usar en otra máquina…', icon: '○', run: () => pickGeminiHost(acc, here) });
  items.push(
    { label: 'Iniciar sesión otra vez', icon: '↻', run: () => addGeminiAccount(acc.id) },
    { label: 'Cambiar nombre', icon: '✎', run: () => renameGeminiAccount(acc) },
    { label: 'Quitar del hub', icon: '✕', danger: true, run: () => removeGeminiAccount(acc) },
  );
  const pending = pendingTexts(acc);
  const top = (
    <>
      <div class="account-hosts">
        <span class="account-hosts-label">{acc.activeOn.length ? 'En uso en' : 'Sin usar en ninguna máquina'}</span>
        {acc.activeOn.map((id) => (
          <span key={id} class={`pill ${id === here ? 'pill-alert' : ''}`}>
            {hostName(id)}
          </span>
        ))}
      </div>
      {pending.map((t) => (
        <p key={t} class="account-warning">
          ⏳ {t}
        </p>
      ))}
      {acc.needsLogin && <p class="account-warning">⚠ Su inicio de sesión ya no vale: inicia sesión otra vez.</p>}
      {acc.usageError && !acc.needsLogin && <p class="account-warning">⚠ No se pudo leer su cuota: {acc.usageError}</p>}
    </>
  );
  dialog.value = { kind: 'menu', title: acc.alias, subtitle: `${acc.email}${acc.plan ? ` · ${acc.plan}` : ''}`, top, items };
}
