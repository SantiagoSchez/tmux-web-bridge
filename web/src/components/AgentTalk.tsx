// The conversation of two agents on the «Agentes» board: what the card's agent and another one wrote
// to each other, over the right side of the board, and over the whole screen on a phone.

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { agentById } from '../../../shared/agents';
import { fromAutomation, senderName } from '../../../shared/agent-messages';
import { conversations, endTask, mailHold, messageStart, stillOpens } from '../../../shared/board-messages';
import type { AgentConversation, AgentMessage, BoardTask, MessageSender } from '../../../shared/types';
import { api } from '../api';
import { dictating } from '../dictation';
import { prefs } from '../prefs';
import { agentMail, agentMessages, dialog, hosts, paletteOpen, sheet, spacePaletteOf, taskLayer, tasks, taskTalk, type TaskTalk } from '../state';
import { ago } from '../time';
import { AskDecisions, endName, OPENS } from './AgentAsks';
import { IconClose } from './icons';
import { Markdown } from './Markdown';
import { Mascot } from './Mascot';
import { dropdownOpen } from './Select';
import { focusAgain } from './TaskCard';
import { cardOrRow } from './TaskDetail';

/** A text taller than this, in pixels, shows cut until «Ver entero»; the cut one is 230 (styles.css). */
const LONG_PX = 290;

/** What is left over the start of the last message when the conversation opens on it. */
const ABOVE_PX = 12;

/** How a message ended, or why one accepted has not got there; null for a delivered or a waiting one. */
function outcome(message: AgentMessage, all: readonly BoardTask[]): string | null {
  const why = message.reason ? ` · ${message.reason}` : '';
  switch (message.status) {
    case 'rejected':
      // Nobody decides on one from an automation: it is withdrawn as the automation is paused or deleted.
      return fromAutomation(message.from) ? `Anulado${why}` : 'Rechazado';
    case 'expired':
      return message.decidedAt === undefined ? 'Caducó sin decidir' : `Caducó${why}`;
    case 'failed':
      return `No se pudo entregar${why}`;
    case 'accepted':
    case 'delivering':
      return mailHold({ ...message, status: message.status, opens: stillOpens(message) }, endTask(all, message.to), hosts.value.find((h) => h.id === message.to.host));
    default:
      return null;
  }
}

/** The mascot of one end of a message, as an ornament that names its agent; an automation has none. */
function EndMascot({ end }: { end: MessageSender }) {
  if (!prefs.value.mascots || fromAutomation(end)) return null;
  const agent = end.agent ?? 'claude';
  return (
    <span class="tb-talk-mascot" role="img" aria-label={agentById(agent)?.name}>
      <span aria-hidden="true">
        <Mascot agent={agent} state="rest" palette={spacePaletteOf(end.space)} still />
      </span>
    </span>
  );
}

/** The Markdown of a message, cut while it is long unless it shows `whole`. */
function Text({ text, whole }: { text: string; whole: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [long, setLong] = useState(false);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const seen = new ResizeObserver(() => setLong(box.current!.offsetHeight > LONG_PX));
    seen.observe(box.current!);
    return () => seen.disconnect();
  }, []);
  const cuts = long && !whole;
  return (
    <>
      <div class={`tb-talk-text ${cuts && !open ? 'cut' : ''}`}>
        <div ref={box}>
          <Markdown text={text} imagesAsLinks />
        </div>
      </div>
      {cuts && (
        <button type="button" class="tb-talk-more" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Ver menos' : 'Ver entero'}
        </button>
      )}
    </>
  );
}

/** One message: the one of the card's agent (`mine`) at the right, the other's at the left. */
function Said({ message, mine, answers, waits }: { message: AgentMessage; mine: boolean; answers?: AgentMessage; waits: boolean }) {
  const ended = outcome(message, tasks.value);
  const held = waits || message.status === 'accepted' || message.status === 'delivering';
  return (
    <li class={`tb-talk-row ${mine ? 'mine' : ''}`} data-id={message.id}>
      <EndMascot end={message.from} />
      <div class={`tb-talk-bubble ${held ? 'held' : ''}`}>
        <p class="tb-talk-head" title={endName(message.from)}>
          <b>{senderName(message.from)}</b>
          <span>{ago(message.at)}</span>
        </p>
        {answers && <p class="tb-talk-answers">Responde a: {messageStart(answers.text).text}</p>}
        {waits && message.opens && <p class="tb-msg-opens">{OPENS[message.opens]}</p>}
        <Text text={message.text} whole={waits} />
        {waits ? <AskDecisions ask={message} /> : ended && <p class="tb-talk-outcome">{ended}</p>}
      </div>
    </li>
  );
}

/**
 * The messages the hub keeps with the card `id` at one end: read when it opens and again when the
 * ones on the board that touch the card change. It keeps what it read when the card leaves the
 * board, which the hub no longer answers for.
 */
function useConversation(id: string, onBoard: boolean) {
  const all = tasks.value;
  const touching = [...agentMail.value, ...agentMessages.value]
    .filter((m) => [m.from, m.to].some((end) => endTask(all, end)?.id === id))
    .map((m) => `${m.id} ${m.status} ${m.waiting ?? ''}`)
    .sort()
    .join('\n');
  const [messages, setMessages] = useState<AgentMessage[]>();
  const [failed, setFailed] = useState(false);
  const [again, setAgain] = useState(0);
  const asked = useRef(0);
  const answered = useRef(0);
  useEffect(() => {
    if (!onBoard) return;
    const turn = ++asked.current;
    // An answer that arrives after that of a later question is dropped.
    const newer = () => turn > answered.current && (answered.current = turn) > 0;
    api<AgentConversation>(`/api/tasks/${encodeURIComponent(id)}/messages`).then(
      (answer) => {
        if (!newer()) return;
        setMessages(answer.messages);
        setFailed(false);
      },
      () => newer() && setFailed(true),
    );
  }, [id, touching, again]);
  return { messages, failed: failed && onBoard, retry: () => setAgain(again + 1) };
}

/**
 * The scroll of the conversation: it opens at the start of the last message and stays there while
 * it is drawn, until the owner touches it. A new message is followed by one who has not, or who
 * sees the end of the one that was last; reading further up, nothing moves.
 */
function useLastInView(shown: string | undefined, last: number | undefined) {
  const list = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLOListElement>(null);
  const follows = useRef(true);
  const before = useRef<{ shown?: string; last?: number }>({});
  const toLast = () => {
    const row = content.current!.lastElementChild;
    if (row) list.current!.scrollTop += row.getBoundingClientRect().top - list.current!.getBoundingClientRect().top - ABOVE_PX;
  };
  useLayoutEffect(() => {
    if (last === undefined) return;
    const prior = before.current;
    before.current = { shown, last };
    if (prior.last === undefined || prior.shown !== shown) follows.current = true;
    else if (prior.last === last) return;
    else if (!follows.current) {
      const was = content.current!.querySelector(`[data-id="${prior.last}"]`);
      follows.current = !!was && was.getBoundingClientRect().bottom <= list.current!.getBoundingClientRect().bottom;
    }
    if (follows.current) toLast();
  }, [shown, last]);
  // Its Markdown is drawn after it, and a long text is then cut: both move what is under them.
  useLayoutEffect(() => {
    const seen = new ResizeObserver(() => follows.current && toLast());
    seen.observe(content.current!);
    seen.observe(list.current!);
    return () => seen.disconnect();
  }, []);
  // The owner's hand, and not the scroll it causes: the browser scrolls too as what it shows is drawn.
  const hold = () => (follows.current = false);
  return { list, content, hands: { onWheel: hold, onTouchStart: hold, onPointerDown: hold, onKeyDown: hold } };
}

/** Closed by Escape before what is under it, unless something is over it. */
function useEscape() {
  // As soon as it shows: under it, the detail already leaves the key to it.
  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || dropdownOpen() || dialog.value || sheet.value || paletteOpen.value || taskLayer.value || dictating.value) return;
      if (document.querySelector('.sheet-backdrop, .limit-tip')) return;
      // The detail under it hears the key too, when it opened after the conversation.
      e.stopImmediatePropagation();
      taskTalk.value = null;
    };
    addEventListener('keydown', onKey, true);
    return () => removeEventListener('keydown', onKey, true);
  }, []);
}

/**
 * Takes the focus when it opens, and gives it back when it closes: to the message it was opened
 * from, wherever it is drawn by then, or to the card when that message has gone. Closed for a detail
 * that opens, it leaves the focus in the detail.
 */
function useFocus(talk: TaskTalk) {
  const root = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const opener = useRef(talk.from);
  if (talk.from) opener.current = talk.from;
  const last = useRef(talk);
  last.current = talk;
  useEffect(() => close.current?.focus({ preventScroll: true }), [talk.from]);
  useLayoutEffect(
    () => () => {
      const { gaveWay } = last.current;
      // Another conversation took its place, or the owner had gone somewhere else.
      if (taskTalk.peek() || (!gaveWay && document.activeElement !== document.body && !root.current?.contains(document.activeElement))) return;
      requestAnimationFrame(() => {
        // Wherever the browser left it on the press; a detail that was under takes it no other way.
        if (gaveWay) return document.querySelector<HTMLElement>('.tb-detail-close')?.focus({ preventScroll: true });
        const from = opener.current;
        const { asked, mail } = from?.dataset ?? {};
        const drawn = from?.isConnected ? from : document.querySelector<HTMLElement>(asked ? `.tb [data-asked="${asked}"]` : `.tb [data-mail="${mail}"]`);
        const back = drawn ?? cardOrRow(talk.task);
        if (back) focusAgain(back);
      });
    },
    [],
  );
  return { root, close };
}

export function AgentTalk({ talk }: { talk: TaskTalk }) {
  const all = tasks.value;
  const onBoard = all.find((t) => t.id === talk.task);
  const card = useRef(onBoard);
  if (onBoard) card.current = onBoard;
  const task = card.current;
  const { messages, failed, retry } = useConversation(talk.task, !!onBoard);
  const list = messages && task ? conversations(messages, task, all) : [];
  // The one shown is followed by its messages: its key changes when the other's card leaves the board.
  const kept = useRef<{ other?: string; ids: Set<number> }>({ ids: new Set() });
  if (kept.current.other !== talk.other) kept.current = { other: talk.other, ids: new Set() };
  const chosen = list.find((c) => c.messages.some((m) => kept.current.ids.has(m.message.id))) ?? list.find((c) => c.key === talk.other) ?? list[0];
  if (chosen) kept.current.ids = new Set(chosen.messages.map((m) => m.message.id));

  const scroll = useLastInView(talk.other, chosen?.messages.at(-1)!.message.id);
  const focus = useFocus(talk);
  useEscape();

  const name = task?.window?.windowName ?? task?.origin.title ?? '';
  // An automation has no card to lose.
  const gone = [...(onBoard ? [] : [name]), ...(chosen && !chosen.task && !fromAutomation(chosen.end) ? [chosen.end.windowName] : [])];
  return (
    <div ref={focus.root} class="tb-talk" role="dialog" aria-labelledby="tb-talk-of tb-talk-name">
      <div class="tb-talk-bar">
        <div class="tb-talk-title">
          <span id="tb-talk-of">{list.length > 1 ? 'Conversaciones de' : 'Conversación de'}</span>
          <h2 id="tb-talk-name">{name}</h2>
        </div>
        <button ref={focus.close} type="button" class="icon-btn" aria-label="Cerrar la conversación" title="Cerrar" onClick={() => (taskTalk.value = null)}>
          <IconClose />
        </button>
      </div>
      {list.length > 1 && (
        <nav class="tb-talk-others scroll-x" aria-label="Con quién">
          {list.map((c) => (
            <button key={c.key} type="button" aria-pressed={c === chosen} title={endName(c.end)} onClick={() => (taskTalk.value = { task: talk.task, other: c.key })}>
              <EndMascot end={c.end} />
              <span>{senderName(c.end)}</span>
            </button>
          ))}
        </nav>
      )}
      {gone.map((who) => (
        <p key={who} class="tb-talk-note">
          «{who}» ya no está en el tablero.
        </p>
      ))}
      <div ref={scroll.list} class="tb-talk-list scroll" {...scroll.hands}>
        <ol ref={scroll.content}>
          {chosen?.messages.map(({ message, mine }, i) => (
            <Said
              key={message.id}
              message={message}
              mine={mine}
              answers={message.replyTo === chosen.messages[i - 1]?.message.id ? undefined : chosen.messages.find((m) => m.message.id === message.replyTo)?.message}
              // Decided on another device, its buttons leave before the hub is asked again.
              waits={message.status === 'pending' && agentMessages.value.some((m) => m.id === message.id)}
            />
          ))}
        </ol>
        {!messages && !failed && <p class="dim">Cargando…</p>}
        {messages && !chosen && <p class="dim">No queda ningún mensaje.</p>}
      </div>
      {failed && (
        <div class="tb-talk-failed" role="alert">
          <p>No se pudieron leer los mensajes.</p>
          <button type="button" class="btn" onClick={retry}>
            Reintentar
          </button>
        </div>
      )}
    </div>
  );
}
