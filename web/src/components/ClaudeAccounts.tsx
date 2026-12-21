import type { ClaudeAccount } from '../../../shared/types';
import { addAccount, loginAccount, mislabelledWarning, pickHost, removalBlocked, removeAccount, renameAccount, spareLabel, useAccount } from '../accounts';
import { accountsInfo, hosts, hubSettings, machinesInfo } from '../state';
import { setRotationHost } from './AccountRotation';
import { AccountsCard, MachinesCard, type AccountEntry } from './AgentAccounts';
import { openClaudeHost } from './LimitsBar';

// Ajustes › Claude Code: the Claude accounts the hub keeps and the machines with Claude Code, drawn by the cards
// both agents share (AgentAccounts.tsx). This is their adapter: what a Claude account shows and does, with the
// operations the strip's account menu already sends (accounts.tsx). The hub decides (server/src/accounts.ts).

/** What a Claude account shows and does in the card; `here` is the machine of the open window, if any. */
function entryOf(acc: ClaudeAccount, here: string | undefined): AccountEntry {
  const switching = accountsInfo.value?.switching ?? [];
  const spare = spareLabel(acc.spare);
  const mislabelled = mislabelledWarning(acc);
  return {
    id: acc.id,
    alias: acc.alias,
    email: acc.email,
    plan: acc.plan,
    spare: spare ? { count: acc.spare, words: spare } : undefined,
    needsLogin: acc.needsLogin,
    usageError: acc.usageError,
    warnings: mislabelled ? [mislabelled] : undefined,
    activeOn: acc.activeOn,
    useHere: here !== undefined && !acc.activeOn.includes(here) && !acc.needsLogin ? { disabled: switching.includes(here), run: () => void useAccount(here, acc) } : undefined,
    pickHost: hosts.value.some((h) => !acc.activeOn.includes(h.id)) ? () => pickHost(acc, here) : undefined,
    login: { label: acc.needsLogin ? 'Iniciar sesión otra vez' : 'Añadir una sesión de esta cuenta', run: () => loginAccount(acc) },
    rename: () => renameAccount(acc),
    remove: { disabled: removalBlocked(acc), run: () => void removeAccount(acc) },
  };
}

/** «Cuentas de Claude»: each account with its plan, its spare logins, the machines on it and its actions. */
export function ClaudeAccountsSettings() {
  const info = accountsInfo.value;
  const here = openClaudeHost();
  return (
    <AccountsCard
      title="Cuentas de Claude"
      intro="Las cuentas de Claude Code que el hub guarda. El número junto a una cuenta dice cuántos inicios de sesión libres tiene guardados: con uno, el hub la pasa a una máquina sin que tengas que iniciar sesión otra vez, y sin reiniciar los Claude Code que ya están corriendo en ella. Cada cuenta, con sus límites, sale también en la franja de arriba."
      entries={info?.list.map((acc) => entryOf(acc, here))}
      empty="El hub no guarda ninguna cuenta todavía."
      addLabel="Añadir una cuenta de Claude"
      onAdd={addAccount}
    />
  );
}

/** «Máquinas con Claude Code»: every machine with the account its Claude Code is on, and its automatic-switch switch. */
export function ClaudeMachinesSettings() {
  const info = accountsInfo.value;
  const machines = machinesInfo.value?.list ?? [];
  const rotation = hubSettings.value?.accountRotation;
  return (
    <MachinesCard
      title="Máquinas con Claude Code"
      intro="La cuenta con la que está iniciado el Claude Code de cada máquina. El interruptor activa en ella el cambio automático de cuenta."
      machines={machines.map((m) => {
        const on = rotation?.hosts.includes(m.id) ?? false;
        const id = info?.hosts[m.id];
        return {
          id: m.id,
          name: m.name,
          account: (id && info?.list.find((a) => a.id === id)?.alias) || 'Sin sesión',
          end: rotation && <button class={`switch ${on ? 'on' : ''}`} role="switch" aria-checked={on} aria-label={`Cambio automático de cuenta en ${m.name}`} onClick={() => setRotationHost(m.id, !on)} />,
        };
      })}
    />
  );
}
