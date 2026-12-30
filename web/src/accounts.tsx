import type { AccountRemovalOutcome, AccountRemovalStep, ClaudeAccount } from '../../shared/types';
import { accountsInfo, dialog, hosts, toast, type MenuItem } from './state';
import { hub } from './ws';

// The Claude accounts the hub keeps: switching a machine to one, and their menu.

function hostName(id: string): string {
  return hosts.value.find((h) => h.id === id)?.name ?? id;
}

/**
 * Why an account has a ⚠ when a machine's statusline published another account's
 * limits under it (the hub keeps those out of the strip); undefined if none did.
 */
export function mislabelledWarning(acc: ClaudeAccount): string | undefined {
  const on = acc.mislabelledOn;
  if (!on.length) return undefined;
  const names = on.map(hostName).join(' · ');
  return on.length === 1
    ? `Un Claude de ${names} ha publicado con esta cuenta los límites de otra: seguramente sigue con la anterior. Si no se corrige con su próximo mensaje, reinícialo.`
    : `Claudes de ${names} han publicado con esta cuenta los límites de otra: seguramente siguen con la anterior. Si no se corrige con su próximo mensaje, reinícialos.`;
}

/**
 * Makes `acc` the account of the machine's Claude Code (the running ones pick it up
 * on their own). Without a spare login of it, it asks for one first and switches after.
 */
export async function useAccount(hostId: string, acc: ClaudeAccount): Promise<void> {
  try {
    await hub.account({ op: 'switch', account: acc.id, host: hostId });
    toast(`${hostName(hostId)} usa ahora ${acc.alias}`);
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === 'needsLogin') {
      toast(`Para usar ${acc.alias} también en ${hostName(hostId)} hace falta otro inicio de sesión con ella`);
      dialog.value = { kind: 'claudeLogin', host: hostId, account: acc.id };
    } else toast(e.message, 'error');
  }
}

/** Adds an account (or another login of one) with a Claude login made from the panel. */
export function addAccount(): void {
  dialog.value = { kind: 'claudeLogin' };
}

export function renameAccount(acc: ClaudeAccount): void {
  dialog.value = {
    kind: 'prompt',
    title: 'Renombrar la cuenta',
    label: acc.email,
    value: acc.alias,
    confirm: 'Guardar',
    onSubmit: (alias) => {
      if (!alias || alias === acc.alias) return;
      hub.account({ op: 'rename', account: acc.id, alias }).catch((e: Error) => toast(e.message, 'error'));
    },
  };
}

function aliasOf(id: string | undefined): string {
  return accountsInfo.value?.list.find((a) => a.id === id)?.alias ?? id ?? '';
}

/** What removing the account will do to one machine on it, in words. */
function stepText(s: AccountRemovalStep): string {
  const name = hostName(s.host);
  if (s.action === 'switch') return `${name}: pasará a ${aliasOf(s.to)}`;
  if (s.action === 'logout') return `${name}: se le cerrará la sesión de Claude Code, porque no queda otra cuenta con una sesión libre`;
  return `${name}: está desconectada; cuando se conecte pasará a otra cuenta con una sesión libre, o se le cerrará la sesión si no queda ninguna`;
}

/** What removing the account did to one machine on it, in words. */
function outcomeText(o: AccountRemovalOutcome): string {
  const name = hostName(o.host);
  if (o.did === 'switched') return `${name}: ahora con ${aliasOf(o.to)}`;
  if (o.did === 'loggedOut') return `${name}: sesión de Claude Code cerrada`;
  if (o.did === 'pending') return `${name}: la dejará cuando se conecte`;
  return `${name}: no se ha podido cambiar (${o.error ?? 'error desconocido'}); se intentará otra vez`;
}

/**
 * Asks the hub what removing the account would do to each machine on it, and confirms
 * with that list. The hub plans again when it removes, and the toast says what it did.
 */
export async function removeAccount(acc: ClaudeAccount): Promise<void> {
  let plan: AccountRemovalStep[];
  try {
    plan = await hub.account<AccountRemovalStep[]>({ op: 'removePlan', account: acc.id });
  } catch (err) {
    toast((err as Error).message, 'error');
    return;
  }
  const forget = `El hub olvida sus inicios de sesión guardados (${acc.email}). Para volver a usarla habrá que iniciar sesión otra vez.`;
  dialog.value = {
    kind: 'confirm',
    title: `¿Quitar ${acc.alias}?`,
    message: plan.length ? `${forget} Las máquinas que la usan la dejan:` : forget,
    points: plan.map(stepText),
    confirm: 'Quitar',
    danger: true,
    onSubmit: () =>
      void hub.account<AccountRemovalOutcome[]>({ op: 'remove', account: acc.id }).then(
        (out) => {
          toast(`${acc.alias} quitada del hub`);
          for (const o of out) toast(outcomeText(o), o.did === 'failed' ? 'error' : 'info');
        },
        (e: Error) => toast(e.message, 'error'),
      ),
  };
}

/** Whether a machine can be switched now: connected and not already switching. */
function canSwitch(hostId: string): boolean {
  const h = hosts.value.find((x) => x.id === hostId);
  return h?.status === 'ok' && !(accountsInfo.value?.switching ?? []).includes(hostId);
}

/**
 * The machines that do not use the account yet, to pick one: a list only this step
 * needs. The open window's machine comes first.
 */
export function pickHost(acc: ClaudeAccount, here?: string): void {
  const free = hosts.value.filter((h) => !acc.activeOn.includes(h.id));
  dialog.value = {
    kind: 'menu',
    title: `Usar ${acc.alias} en…`,
    items: [...free.filter((h) => h.id === here), ...free.filter((h) => h.id !== here)].map((h) => ({
      label: h.id === here ? `${h.name} (la que estás viendo)` : h.name,
      icon: h.id === here ? '●' : '○',
      disabled: !canSwitch(h.id),
      run: () => void useAccount(h.id, acc),
    })),
  };
}

/** Opens the Claude login for one more login of the account, or a new one when every login of it stopped working. */
export function loginAccount(acc: ClaudeAccount): void {
  dialog.value = { kind: 'claudeLogin', account: acc.id };
}

/** Whether removing the account has to wait: a machine on it is being switched, and removing it moves those machines first. */
export function removalBlocked(acc: ClaudeAccount): boolean {
  return acc.activeOn.some((h) => (accountsInfo.value?.switching ?? []).includes(h));
}

/** The spare logins the hub keeps of an account, in words; undefined when it keeps none. */
export function spareLabel(n: number): string | undefined {
  if (n <= 0) return undefined;
  return n === 1 ? '1 sesión libre' : `${n} sesiones libres`;
}

/**
 * An account's menu: where it is in use (as tags, however many machines there are),
 * switching a machine to it (picked in a second step), and rename, one more login of
 * it (or a new one when every login stopped working), remove. A new account is added
 * from Ajustes › Claude Code.
 */
export function accountMenu(acc: ClaudeAccount, here?: string): void {
  const items: MenuItem[] = [];
  if (hosts.value.some((h) => !acc.activeOn.includes(h.id))) items.push({ label: 'Usar en una máquina…', icon: '○', run: () => pickHost(acc, here) });
  const login = () => loginAccount(acc);
  items.push(
    acc.needsLogin ? { label: 'Iniciar sesión otra vez', icon: '↻', run: login } : { label: 'Añadir una sesión de esta cuenta', icon: '＋', run: login },
    { label: 'Renombrar', icon: '✎', run: () => renameAccount(acc) },
    // Removing it moves the machines on it first: not while one of them is already being switched.
    { label: 'Quitar del hub', icon: '✕', danger: true, disabled: removalBlocked(acc), run: () => void removeAccount(acc) },
  );
  const words = spareLabel(acc.spare);
  const spare = words ? ` · ${words}` : '';
  const mislabelled = mislabelledWarning(acc);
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
      {mislabelled && <p class="account-warning">⚠ {mislabelled}</p>}
    </>
  );
  dialog.value = { kind: 'menu', title: acc.alias, subtitle: `${acc.email}${acc.plan ? ` · ${acc.plan}` : ''}${spare}`, top, items };
}
