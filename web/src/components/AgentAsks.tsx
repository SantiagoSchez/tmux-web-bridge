import type { ComponentChildren } from 'preact';
import { useEffect, useId, useState } from 'preact/hooks';
import { fromAutomation, senderName, thirdDecision } from '../../../shared/agent-messages';
import { agentById } from '../../../shared/agents';
import type { AgentDecision, AgentLaunch, AgentMessage, AgentWindowOpening, MessageSender } from '../../../shared/types';
import { agentAsks, dialog } from '../state';
import { ago } from '../time';
import { hub } from '../ws';
import { IconCheck, IconClose, IconShieldCheck } from './icons';
import { Sheet } from './Sheet';

// What an agent asks that waits for the owner, a message to another agent or the launch of one: its card, in
// «Pendientes» and, on the phone, in the sheet the strip under the terminal opens.

export type AgentAsk = AgentMessage | AgentLaunch;

export const isMessage = (a: AgentAsk): a is AgentMessage => 'to' in a;

/** A text longer than this, in characters or lines, shows cut until «Ver todo». */
const TEXT_CUT = { chars: 280, lines: 5 };

/** What accepting a message makes twb open. */
export const OPENS: Record<AgentWindowOpening, string> = { new: 'Agente nuevo: se abrirá al aceptar', again: 'Se cerró: se volverá a abrir al aceptar' };

/** One end of a message or a launch in words: an agent always with its machine, an automation by its name. */
export function endName(r: MessageSender, separator = ' · '): string {
  if (fromAutomation(r)) return `automatización «${r.name}»`;
  return [`máquina ${r.hostName}`, `espacio ${r.space}`, `agente ${r.windowName}`].join(separator);
}

/** What a button that opens a waiting card is called. */
export function askLabel(a: AgentAsk): string {
  return isMessage(a)
    ? `Mensaje de ${endName(a.from, ', ')} para ${endName(a.to, ', ')}`
    : `Lanzamiento de «${a.title}» en la máquina ${a.hostName}, pedido por ${endName(a.from, ', ')}`;
}

/** Opens a waiting card over what shows. The focus leaves the terminal, so no key reaches it from behind the sheet. */
export function openAgentAsk(id: number): void {
  (document.activeElement as HTMLElement | null)?.blur();
  dialog.value = { kind: 'agentAsk', id };
}

/** A message's text or a launch's prompt. `whole`: it is never cut. */
function AskText({ text, whole }: { text: string; whole?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const long = !whole && (text.length > TEXT_CUT.chars || text.split('\n').length > TEXT_CUT.lines);
  return (
    <>
      <span class={`agent-text ${long && !expanded ? 'cut' : ''}`}>{text}</span>
      {long && (
        <button class="link-btn agent-more" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
          {expanded ? 'Ver menos' : 'Ver todo'}
        </button>
      )}
    </>
  );
}

/**
 * The owner's decisions on a message or a launch, wherever one waits. The third one (thirdDecision) is
 * «Permitir siempre», between two spaces, or «Permitir a su equipo», for what opens a window, with what
 * it allows over the buttons.
 */
export function AskDecisions({ ask }: { ask: AgentAsk }) {
  const note = useId();
  const third = thirdDecision(ask);
  const decide = (decision: AgentDecision) => hub.send({ t: 'agentDecide', id: ask.id, decision });
  return (
    <span class="agent-decisions">
      {third === 'team' && (
        <span class="agent-allows" id={note}>
          «Permitir a su equipo»: «{senderName(ask.from)}» podrá abrir agentes y escribirse con ellos sin preguntarte, hasta que su tarjeta pase a Hechas.
        </span>
      )}
      <span class="agent-btns">
        <button type="button" class="btn agent-accept" onClick={() => decide('accept')}>
          <IconCheck />
          Aceptar
        </button>
        <button type="button" class="btn agent-reject" onClick={() => decide('reject')}>
          <IconClose size={18} />
          Rechazar
        </button>
        <button
          type="button"
          class="btn agent-always"
          onClick={() => decide(third)}
          aria-describedby={third === 'team' ? note : undefined}
          title={isMessage(ask) && !fromAutomation(ask.from) && third === 'always' ? `Acepta este mensaje y los de «${ask.from.space}» y «${ask.to.space}», en los dos sentidos, sin preguntar` : undefined}
        >
          <IconShieldCheck />
          {third === 'team' ? 'Permitir a su equipo' : 'Permitir siempre'}
        </button>
      </span>
    </span>
  );
}

/** The frame of a card: who asks what, and the owner's decisions. */
function AskCard({ ask, icon, title, children }: { ask: AgentAsk; icon: string; title: string; children: ComponentChildren }) {
  return (
    <div class="card agent-card">
      <span class="card-icon" aria-hidden="true">
        {icon}
      </span>
      <div class="card-body">
        <span class="card-title">
          {title}
          {' '}
          <span class="agent-age">· {ago(ask.at)}</span>
        </span>
        {children}
      </div>
      {/* Beside the icon and the text they would not fit in one row on a phone: they take the card's whole width. */}
      <AskDecisions ask={ask} />
    </div>
  );
}

/** Why twb chose the machine of a launch asked with `auto`. */
function chosenWhy({ running, waiting, limit, cpu, mem }: NonNullable<AgentLaunch['chosen']>): string {
  const load = [`${running} de ${limit} en curso`, `${waiting} en espera`];
  if (cpu !== undefined) load.push(`CPU ${Math.round(cpu)} %`);
  if (mem !== undefined) load.push(`memoria ${Math.round(mem)} %`);
  return `twb ha elegido esta máquina: ${load.join(', ')}`;
}

/** Who sends a message to whom, or who launches what and where, with the owner's decision. */
export function AgentAskCard({ ask, whole }: { ask: AgentAsk; whole?: boolean }) {
  if (isMessage(ask))
    return (
      <AskCard ask={ask} icon="📨" title={ask.replyTo !== undefined ? `Respuesta al mensaje ${ask.replyTo}` : 'Mensaje'}>
        <dl class="agent-ends">
          <dt>De</dt>
          <dd>{endName(ask.from)}</dd>
          <dt>Para</dt>
          <dd>{endName(ask.to)}</dd>
        </dl>
        {ask.opens && <span class="agent-opens">{OPENS[ask.opens]}</span>}
        <AskText text={ask.text} whole={whole} />
      </AskCard>
    );
  return (
    <AskCard ask={ask} icon="🤖" title="Lanzar un agente">
      <dl class="agent-ends">
        <dt>De</dt>
        <dd>{endName(ask.from)}</dd>
        <dt>Máquina</dt>
        <dd>{ask.hostName}</dd>
        {ask.space && (
          <>
            <dt>Espacio</dt>
            <dd>{ask.space}</dd>
          </>
        )}
        <dt>Carpeta</dt>
        <dd>{ask.folder}</dd>
        {ask.worktree && (
          <>
            <dt>Worktree</dt>
            <dd>{ask.base ? `${ask.worktree}, desde ${ask.base}` : ask.worktree}</dd>
          </>
        )}
        <dt>Agente</dt>
        <dd>{agentById(ask.agent)?.name ?? ask.agent}</dd>
      </dl>
      {ask.chosen && <span class="agent-opens">{chosenWhy(ask.chosen)}</span>}
      <span class="agent-opens agent-title">{ask.title}</span>
      <AskText text={ask.prompt} whole={whole} />
    </AskCard>
  );
}

/** The card of one waiting message or launch in a sheet, which closes by itself once it is decided, here or elsewhere. */
export function AgentAskDialog({ id, close }: { id: number; close: () => void }) {
  const ask = agentAsks.value.find((a) => a.id === id);
  const gone = !ask;
  useEffect(() => {
    if (gone) close();
  }, [gone]);
  if (!ask) return null;
  return (
    <Sheet title={isMessage(ask) ? 'Mensaje entre agentes' : 'Lanzamiento de un agente'} onClose={close}>
      <AgentAskCard ask={ask} whole />
    </Sheet>
  );
}
