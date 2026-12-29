import { agentRules, agentTeams, dialog, hosts, tasks } from '../state';
import type { AgentRule, AgentSpace, AgentTeam } from '../../../shared/types';
import { hub } from '../ws';

// Settings › Mensajes entre agentes: the team permissions «Permitir a su equipo» gave, the rules
// «Permitir siempre» saved, each letting the agents of two spaces message each other without asking,
// both ways, and «Revocar» to take one back.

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

function revokeTeam(team: AgentTeam): void {
  dialog.value = {
    kind: 'confirm',
    title: '¿Revocar el permiso?',
    message: `Lo próximo que «${team.names.windowName}» quiera abrir o escribir a sus agentes volverá a esperar a que lo aceptes. Los agentes que ya abrió siguen en marcha.`,
    confirm: 'Revocar',
    danger: true,
    onSubmit: () => hub.send({ t: 'agentTeamRevoke', id: team.id }),
  };
}

/** How many agents of the board an orchestrator opened: by its card or, for one with none, by its window. */
function openedBy({ task, host, names }: AgentTeam): number {
  return tasks.value.filter(({ parent: p }) => p && (task ? p.task === task : p.host === host && p.space === names.space && p.windowName === names.windowName)).length;
}

function Team({ team }: { team: AgentTeam }) {
  const count = openedBy(team);
  return (
    <section class="setting">
      <div class="setting-row">
        <div class="setting-text">
          <h3>«{team.names.windowName}»</h3>
          <p class="dim small">
            Espacio «{team.names.space}» de {team.names.hostName} · {count === 1 ? '1 agente abierto' : `${count} agentes abiertos`} · desde el{' '}
            {new Date(team.createdAt).toLocaleString('es-ES', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>
        <button class="btn btn-danger" aria-label={`Revocar el permiso de «${team.names.windowName}»`} onClick={() => revokeTeam(team)}>
          Revocar
        </button>
      </div>
    </section>
  );
}

export function AgentRules() {
  const rules = agentRules.value;
  const teams = agentTeams.value;
  return (
    <>
      <section class="setting">
        <p class="dim small">
          Los agentes (Claude Code, Antigravity o GitHub Copilot CLI) de tus máquinas pueden escribirse entre ellos con la orden <code>twb-agent.sh</code> del kit. Cada mensaje, y cada agente que uno quiera lanzar, espera
          en «Pendientes» a que lo aceptes o lo rechaces; con «Permitir siempre», los mensajes de esos dos espacios pasan sin preguntar, en los dos sentidos, y si la ventana de destino no está abierta, twb la abre también sin
          preguntar. Con «Permitir a su equipo», un agente abre otros y se escribe con ellos sin preguntar. Aquí están esos permisos.
        </p>
      </section>
      {teams.length > 0 && (
        <>
          <h3 class="settings-block-title">Equipos</h3>
          {teams.map((team) => (
            <Team key={team.id} team={team} />
          ))}
          <h3 class="settings-block-title">Reglas entre espacios</h3>
        </>
      )}
      {rules === null ? (
        <p class="dim pad">Cargando…</p>
      ) : rules.length === 0 ? (
        <p class="dim pad">{teams.length ? 'Ninguna regla.' : 'Ninguna regla: cada mensaje entre agentes espera a que lo aceptes.'}</p>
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
