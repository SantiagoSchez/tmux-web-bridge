import { useEffect, useState } from 'preact/hooks';
import type { AgentDecision, AgentMessage, AgentRef, AgentWindowOpening } from '../../../shared/types';
import { agentMessages, dialog } from '../state';
import { ago } from '../time';
import { hub } from '../ws';
import { IconCheck, IconClose, IconShieldCheck } from './icons';
import { Sheet } from './Sheet';

// A message between two agents that waits for the owner: its card, in «Pendientes» and, on the phone, in the sheet
// the strip under the terminal opens.

/** A message longer than this, in characters or lines, shows cut until «Ver todo». */
const MESSAGE_CUT = { chars: 280, lines: 5 };

/** What accepting a message makes twb open. */
const OPENS: Record<AgentWindowOpening, string> = { new: 'Ventana nueva: se abrirá al aceptar', again: 'Se cerró: se volverá a abrir al aceptar' };

/** One end of a message in words, always with its machine. */
export function endName(r: AgentRef, separator = ' · '): string {
  return [`máquina ${r.hostName}`, `espacio ${r.space}`, `ventana ${r.windowName}`].join(separator);
}

/** Opens a waiting message's card over what shows. The focus leaves the terminal, so no key reaches it from behind the sheet. */
export function openAgentMessage(id: number): void {
  (document.activeElement as HTMLElement | null)?.blur();
  dialog.value = { kind: 'agentMessage', id };
}

/** Who sends a message to whom, its text and the owner's decision. `whole`: the text is never cut. */
export function AgentMessageCard({ message: m, whole }: { message: AgentMessage; whole?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const long = !whole && (m.text.length > MESSAGE_CUT.chars || m.text.split('\n').length > MESSAGE_CUT.lines);
  const decide = (decision: AgentDecision) => hub.send({ t: 'agentDecide', id: m.id, decision });
  return (
    <div class="card agent-card">
      <span class="card-icon" aria-hidden="true">
        📨
      </span>
      <div class="card-body">
        <span class="card-title">
          {m.replyTo !== undefined ? `Respuesta al mensaje ${m.replyTo}` : 'Mensaje'}
          {' '}
          <span class="agent-age">· {ago(m.at)}</span>
        </span>
        <dl class="agent-ends">
          <dt>De</dt>
          <dd>{endName(m.from)}</dd>
          <dt>Para</dt>
          <dd>{endName(m.to)}</dd>
        </dl>
        {m.opens && <span class="agent-opens">{OPENS[m.opens]}</span>}
        <span class={`agent-text ${long && !expanded ? 'cut' : ''}`}>{m.text}</span>
        {long && (
          <button class="link-btn agent-more" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
            {expanded ? 'Ver menos' : 'Ver todo'}
          </button>
        )}
      </div>
      {/* Beside the icon and the text they would not fit in one row on a phone: they take the card's whole width. */}
      <span class="agent-btns">
        <button class="btn agent-accept" onClick={() => decide('accept')}>
          <IconCheck />
          Aceptar
        </button>
        <button class="btn agent-reject" onClick={() => decide('reject')}>
          <IconClose size={18} />
          Rechazar
        </button>
        <button class="btn agent-always" onClick={() => decide('always')} title={`Acepta este mensaje y los de «${m.from.space}» y «${m.to.space}», en los dos sentidos, sin preguntar`}>
          <IconShieldCheck />
          Permitir siempre
        </button>
      </span>
    </div>
  );
}

/** The card of one waiting message in a sheet, which closes by itself once the message is decided, here or elsewhere. */
export function AgentMessageDialog({ id, close }: { id: number; close: () => void }) {
  const message = agentMessages.value.find((m) => m.id === id && m.status === 'pending');
  const gone = !message;
  useEffect(() => {
    if (gone) close();
  }, [gone]);
  if (!message) return null;
  return (
    <Sheet title="Mensaje entre agentes" onClose={close}>
      <AgentMessageCard message={message} whole />
    </Sheet>
  );
}
