import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { fromAutomation, senderName } from '../../../shared/agent-messages';
import { mailHold, messageStart } from '../../../shared/board-messages';
import type { AgentMail, AgentMessage, BoardTask } from '../../../shared/types';
import { hosts } from '../state';
import { askedMessages, openTalk, receivedMessages } from '../taskBoard';
import { ago } from '../time';
import { AskDecisions, OPENS } from './AgentAsks';
import { IconMessage } from './icons';

// The messages between agents on the board, as the card, the row of a team and the detail of one of
// their ends show them (spec board-agent-messages). A press on one opens the conversation.

/**
 * The start of a message's text, in the lines its place gives it, and «Leer entero ›» when that is
 * not all of it: it does not fit, or it was cut before (`cut`).
 */
function Excerpt({ text, cut }: { text: string; cut?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [clipped, setClipped] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current!;
    // Read without the clamp: WebKit says nothing of what a clamp leaves out. An observer reads it
    // when the layout is made, again on a new width, and a card that is not drawn says nothing.
    const observer = new ResizeObserver(() => {
      el.dataset.whole = '';
      const whole = el.scrollHeight;
      delete el.dataset.whole;
      setClipped(whole > el.clientHeight + 1);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [text]);
  return (
    <>
      <span class="tb-msg-text" ref={ref}>
        {text}
      </span>
      {(clipped || cut) && <span class="tb-msg-more">Leer entero ›</span>}
    </>
  );
}

/**
 * A message of the agent that waits for the owner: who it writes to, the start of its text and the
 * decisions.
 */
function AskedMessage({ t, message }: { t: BoardTask; message: AgentMessage }) {
  const head = useId();
  return (
    <div class="tb-msg-ask" role="group" aria-labelledby={head}>
      <button type="button" class="tb-msg-open" data-asked={message.id} onClick={(e) => openTalk(t.id, message.to, e.currentTarget)}>
        <span class="tb-msg-head" id={head}>
          <IconMessage />
          <span>
            Quiere escribir a <b>{message.to.windowName}</b>
          </span>
        </span>
        {message.opens && <span class="tb-msg-opens">{OPENS[message.opens]}</span>}
        <Excerpt {...messageStart(message.text)} />
      </button>
      <AskDecisions ask={message} />
    </div>
  );
}

/** Each message of a task's agent that waits for the owner, the oldest first. */
export function AskedMessages({ t }: { t: BoardTask }) {
  return (
    <>
      {(askedMessages.value.get(t.id) ?? []).map((m) => (
        <AskedMessage key={m.id} t={t} message={m} />
      ))}
    </>
  );
}

/** A message the agent received: its sender, when it got there or what holds it, and its start. */
function Received({ t, mail, inRow }: { t: BoardTask; mail: AgentMail; inRow?: boolean }) {
  const hold = mailHold(mail, t, hosts.value.find((h) => h.id === mail.to.host));
  return (
    // `data-of`: under a row, a press on it holds that agent too (TaskCard.tsx).
    <button type="button" class={`tb-msg ${hold === null ? '' : 'held'}`} data-of={inRow ? t.id : undefined} data-mail={mail.id} onClick={(e) => openTalk(t.id, mail.from, e.currentTarget)}>
      <span class="tb-msg-head">
        <IconMessage />
        <span class="tb-msg-who">
          De {fromAutomation(mail.from) && 'la automatización '}
          <b>{senderName(mail.from)}</b>
        </span>
        <span class="tb-msg-when">{hold ?? ago(mail.endedAt ?? mail.at)}</span>
      </span>
      <Excerpt text={mail.text} cut={mail.cut} />
    </button>
  );
}

/** The last message a task's agent received, while the hub shows it; `inRow` under its row in a team. */
export function LastMessage({ t, inRow }: { t: BoardTask; inRow?: boolean }) {
  const mail = receivedMessages.value.get(t.id);
  return mail ? <Received t={t} mail={mail} inRow={inRow} /> : null;
}
