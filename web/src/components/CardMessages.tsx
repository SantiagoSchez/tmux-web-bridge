import { useId } from 'preact/hooks';
import { plainMessage } from '../../../shared/board-messages';
import type { AgentMessage, BoardTask } from '../../../shared/types';
import { askedMessages } from '../taskBoard';
import { AskDecisions, OPENS } from './AgentAsks';
import { IconMessage } from './icons';

// The messages between agents on the board, as the card and the detail of one of their ends show
// them (spec board-agent-messages).

/**
 * A message of the agent that waits for the owner: who it writes to, the start of its text and the
 * decisions.
 */
function AskedMessage({ message }: { message: AgentMessage }) {
  const head = useId();
  return (
    <div class="tb-asked" role="group" aria-labelledby={head}>
      <p class="tb-asked-head" id={head}>
        <IconMessage />
        <span>
          Quiere escribir a <b>{message.to.windowName}</b>
        </span>
      </p>
      {message.opens && <p class="tb-asked-opens">{OPENS[message.opens]}</p>}
      <p class="tb-asked-text">{plainMessage(message.text)}</p>
      <AskDecisions ask={message} />
    </div>
  );
}

/** Each message of a task's agent that waits for the owner, the oldest first. */
export function AskedMessages({ t }: { t: BoardTask }) {
  return (
    <>
      {(askedMessages.value.get(t.id) ?? []).map((m) => (
        <AskedMessage key={m.id} message={m} />
      ))}
    </>
  );
}
