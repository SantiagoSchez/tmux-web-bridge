import { agentRules, dialog, hosts } from '../state';
import type { AgentRule, AgentSpace } from '../../../shared/types';
import { hub } from '../ws';

// Settings › Mensajes entre agentes: the rules «Permitir siempre» saved, each letting the agents of
// two spaces message each other without asking, both ways, and «Revocar» to take one back.

/** A space with its machine's name, as the panel shows it. */
function spaceName(s: AgentSpace): string {
  const machine = hosts.value.find((h) => h.id === s.host)?.name ?? s.host;
  return `«${s.space}» de ${machine}`;
}

function revoke(rule: AgentRule): void {
  dialog.value = {
    kind: 'confirm',
    title: '¿Revocar la regla?',
    message: `Los mensajes entre ${spaceName(rule.a)} y ${spaceName(rule.b)} volverán a esperar a que los aceptes.`,
    confirm: 'Revocar',
    danger: true,
    onSubmit: () => hub.send({ t: 'agentRuleRevoke', id: rule.id }),
  };
}

export function AgentRules() {
  const rules = agentRules.value;
  return (
    <>
      <section class="setting">
        <p class="dim small">
          Los agentes (Claude Code, Antigravity o GitHub Copilot CLI) de tus máquinas pueden escribirse entre ellos con la orden <code>twb-agent.sh</code> del kit. Cada mensaje espera en «Pendientes» a que lo aceptes o lo
          rechaces; con «Permitir siempre», los de esos dos espacios pasan sin preguntar, en los dos sentidos, y si la ventana de destino no está abierta, twb la abre también sin preguntar. Aquí están esas reglas.
        </p>
      </section>
      {rules === null ? (
        <p class="dim pad">Cargando…</p>
      ) : rules.length === 0 ? (
        <p class="dim pad">Ninguna regla: cada mensaje entre agentes espera a que lo aceptes.</p>
      ) : (
        rules.map((r) => (
          <section class="setting" key={r.id}>
            <div class="setting-row">
              <div class="setting-text">
                <h3>
                  {spaceName(r.a)} y {spaceName(r.b)}
                </h3>
                <p class="dim small">Desde el {new Date(r.createdAt).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
              </div>
              <button class="btn btn-danger" onClick={() => revoke(r)}>
                Revocar
              </button>
            </div>
          </section>
        ))
      )}
    </>
  );
}
