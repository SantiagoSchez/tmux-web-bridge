import { useRef } from 'preact/hooks';
import { otherWaits, paneKey, talkPane, TASK_TEXT_MAX } from '../../../shared/board';
import type { BoardTask, TaskQuestion } from '../../../shared/types';
import { asksNothing } from '../taskBoard';
import { draftOf, draftsOf, editDraft } from '../taskDrafts';
import { answerTask, clearReplyError, replyErrors, sending, taskQuestions, writeToTask, type ReplyError } from '../taskReplies';
import { IconPencil } from './icons';
import { isSave } from './Scratchpads';
import { ActionButton } from './taskActions';
import { taskView, type TaskView } from './TaskCard';

// What the owner says to a task's agent: the answer to its question, on the card and in the
// detail, and «Escríbele algo» at the foot of the detail. Enter sends and Shift+Enter is a new
// line, as in the notes. A window can have several agents: each box writes for one (design D21).

/** Whether the task's state is one that asks its owner something. */
const asksOwner = (view: TaskView) => view.state === 'question' || view.state === 'permission';

/**
 * Who the card or the detail of a task talks to (talkPane), and the task as that agent has it
 * (`view`). The card is held on an agent by what it draws itself, an answer half written or ticked;
 * the detail also by a text of «Escríbele algo» and by the finished turn it has been showing, which
 * it gives in `finished` and gets back to remember in the same field.
 */
export function talkOf(t: BoardTask, view: TaskView, where: 'card' | 'detail', finished?: string) {
  const drafted = draftsOf(t.id).filter(
    ({ pane, draft }) =>
      draft.answer.trim() ||
      (where === 'detail' && draft.message.trim()) ||
      // Ticks count while the question they are for is there.
      (draft.ticks && taskQuestions.value[paneKey(t.id, pane)]?.fingerprint === draft.ticks.fingerprint),
  );
  const talk = talkPane(t, view.host, drafted.map((d) => d.pane), finished);
  const { pane, to, gone } = talk;
  const shown = pane && pane.id !== view.found?.pane?.id ? taskView(t, pane.id) : view;
  return {
    where,
    pane,
    to,
    gone,
    finished: talk.finished,
    view: shown,
    /** While it asks, there is no «Escríbele algo». */
    asking: asksOwner(shown),
    /** What another agent of the window waits for. */
    other: pane && otherWaits(t, view.host, pane.id, asksNothing.value),
  };
}

export type Talk = ReturnType<typeof talkOf>;

/** What a card or a detail says when another agent of the window than the one it shows waits. */
export const OTHER_WAITS = {
  question: 'Otro agente de esta ventana te pregunta',
  permission: 'Otro agente de esta ventana te pide permiso',
  finished: 'Otro agente de esta ventana ha terminado su turno',
};

/** What the agent of a task asks and what the owner answers it with. Nothing when there is nothing to tell. */
export function TaskAsk({ t, talk }: { t: BoardTask; talk: Talk }) {
  if (t.column !== 'doing') return null;
  const { to, asking } = talk;
  const open = talk.view.openWindow;
  // Its window is still marked as asking: there may be something of it to look at there.
  const answered = talk.view.state === 'answered';
  const key = paneKey(t.id, to);
  // With no agent to see in a window marked as asking, there is no question to read.
  const q = !asking ? undefined : talk.pane ? taskQuestions.value[key] : null;
  const draft = draftOf(t.id, to);
  const busy = sending.value.has(key);
  const error = replyErrors.value[key];
  const told = error?.from === 'answer' ? error : undefined;
  /** An answer half written, its box closed or not, whose question no longer takes it: it stays, to be sent as a text or copied. */
  const orphan = !!draft.answer.trim() && (asking ? q !== undefined && !q?.freeText : true);
  /** What was written for agents that are no longer in the window. The card never shows the texts of «Escríbele algo». */
  const lost = talk.gone.flatMap((pane) =>
    (talk.where === 'detail' ? (['answer', 'message'] as const) : (['answer'] as const)).flatMap((from) => (draftOf(t.id, pane)[from].trim() ? [{ pane, from }] : [])),
  );
  if (q === undefined && !answered && !orphan && !lost.length && !told) return null;
  return (
    <div class="tb-ask">
      {answered && <WindowButton open={open} />}
      {q === null && (
        <>
          <p class="tb-ask-note">No se puede leer desde aquí lo que pregunta: contesta en la terminal.</p>
          <WindowButton open={open} />
        </>
      )}
      {q && <Question key={key} t={t} talk={talk} q={q} />}
      {orphan && (
        <div class="tb-own orphan">
          <p class="tb-ask-note">Tu respuesta sin enviar</p>
          <ReplyBox t={t} pane={to} from="answer" label="Tu respuesta sin enviar" placeholder="Tu respuesta" onSend={asking ? undefined : () => writeToTask(t.id, to, 'answer')} />
          <div class="tb-ask-acts">
            <ActionButton action="remove" label="Descartar" disabled={busy} onClick={() => editDraft(t.id, to, { answer: '', answering: false })} />
            {!asking && <ActionButton action="send" class="btn-primary" disabled={busy} onClick={() => writeToTask(t.id, to, 'answer')} />}
          </div>
        </div>
      )}
      {busy && <Sending />}
      {told && <Refusal error={told} open={open} />}
      {lost.map(({ pane, from }) => (
        <Unsent key={`${pane} ${from}`} t={t} talk={talk} kept={pane} from={from} />
      ))}
    </div>
  );
}

/** A text whose agent is no longer in the window: it stays, to be sent to the one talked to now or discarded. */
function Unsent({ t, talk, kept, from }: { t: BoardTask; talk: Talk; kept: string; from: ReplyError['from'] }) {
  const key = paneKey(t.id, kept);
  const busy = sending.value.has(key);
  const error = replyErrors.value[key];
  const what = from === 'answer' ? 'Tu respuesta sin enviar' : 'Tu texto sin enviar';
  const send = () => writeToTask(t.id, talk.to, from, kept);
  return (
    <div class="tb-own orphan">
      <p class="tb-ask-note">
        {what}: su agente ya no está.{!talk.asking && ` «Enviar» ${from === 'answer' ? 'la' : 'lo'} manda al otro de esta ventana.`}
      </p>
      <ReplyBox t={t} pane={kept} from={from} label={what} placeholder={what} onSend={talk.asking ? undefined : send} />
      <div class="tb-ask-acts">
        <ActionButton action="remove" label="Descartar" disabled={busy} onClick={() => editDraft(t.id, kept, from === 'answer' ? { answer: '', answering: false } : { message: '' })} />
        {!talk.asking && <ActionButton action="send" class="btn-primary" disabled={busy} onClick={send} />}
      </div>
      {busy && <Sending />}
      {error && <Refusal error={error} open={talk.view.openWindow} />}
    </div>
  );
}

function Sending() {
  return (
    <p class="tb-ask-note" role="status">
      Enviando…
    </p>
  );
}

function Question({ t, talk, q }: { t: BoardTask; talk: Talk; q: TaskQuestion }) {
  const draft = draftOf(t.id, q.pane);
  const busy = sending.value.has(paneKey(t.id, q.pane));
  const ticks = draft.ticks?.fingerprint === q.fingerprint ? draft.ticks.keys : q.options.filter((o) => o.checked).map((o) => o.key);
  const writing = q.freeText && draft.answering;
  const text = writing ? draft.answer.trim() : '';
  const respond = () => {
    if (q.multiple) {
      if (ticks.length || text) answerTask(t.id, q, { options: ticks, ...(text ? { text: draft.answer } : {}) });
    } else if (text) answerTask(t.id, q, { text: draft.answer });
  };
  /** The box was opened here: it takes the focus, and gives it back to its button. */
  const opened = useRef(false);
  const closed = useRef(false);
  const close = () => {
    closed.current = true;
    editDraft(t.id, q.pane, { answering: false });
  };
  return (
    <>
      <p class={`tb-ask-text ${q.kind}`}>{q.text}</p>
      <div class="tb-opts" role="group" aria-label={q.text}>
        {q.options.map((o) =>
          q.multiple ? (
            <label key={o.key} class="tb-opt">
              <input
                type="checkbox"
                checked={ticks.includes(o.key)}
                disabled={busy}
                onChange={(e) => {
                  const keys = q.options.map((x) => x.key).filter((key) => (key === o.key ? e.currentTarget.checked : ticks.includes(key)));
                  editDraft(t.id, q.pane, { ticks: { fingerprint: q.fingerprint, keys } });
                }}
              />
              <kbd>{o.key}</kbd>
              <span>{o.label}</span>
            </label>
          ) : (
            <button key={o.key} type="button" class="tb-opt" disabled={busy} onClick={() => answerTask(t.id, q, { options: [o.key] })}>
              <kbd>{o.key}</kbd>
              <span>{o.label}</span>
            </button>
          ),
        )}
        {q.freeText && !writing && (
          <button
            ref={(el) => {
              if (el && closed.current) {
                closed.current = false;
                el.focus({ preventScroll: true });
              }
            }}
            type="button"
            class="tb-opt"
            disabled={busy}
            onClick={() => {
              opened.current = true;
              clearReplyError(t.id, q.pane);
              editDraft(t.id, q.pane, { answering: true });
            }}
          >
            <span class="tb-opt-icon">
              <IconPencil />
            </span>
            <span>Otra respuesta…</span>
          </button>
        )}
      </div>
      {writing && (
        <div class="tb-own">
          <ReplyBox
            t={t}
            pane={q.pane}
            from="answer"
            label={`Tu respuesta a: ${q.text}`}
            placeholder="Tu respuesta"
            onSend={respond}
            onEscape={close}
            boxRef={(el) => {
              if (el && opened.current) {
                opened.current = false;
                el.focus();
              }
            }}
          />
        </div>
      )}
      {(writing || q.multiple) && (
        <div class="tb-ask-acts">
          {writing && <ActionButton action="close" label="Cancelar" onClick={close} />}
          <ActionButton action="send" label={q.multiple ? undefined : 'Responder'} class="btn-primary" disabled={busy || (!text && !(q.multiple && ticks.length))} onClick={respond} />
        </div>
      )}
      {/* A field the hub does not know is filled in the terminal. */}
      {!q.freeText && q.kind === 'question' && <WindowButton open={talk.view.openWindow} />}
    </>
  );
}

/**
 * Brings the buttons under a box into view with it. In a short screen, as with the keyboard up, the
 * browser reveals only the line being typed, and a box that grows pushes them out of sight.
 */
function showActions(box: HTMLTextAreaElement): void {
  (box.nextElementSibling ?? box.parentElement?.nextElementSibling)?.scrollIntoView({ block: 'nearest' });
}

/** The box for a text of one of the two drafts of a task's pane. */
function ReplyBox({
  t,
  pane,
  from,
  label,
  placeholder,
  onSend,
  onEscape,
  boxRef,
}: {
  t: BoardTask;
  pane: string;
  from: ReplyError['from'];
  label: string;
  placeholder: string;
  onSend?: () => void;
  onEscape?: () => void;
  boxRef?: (el: HTMLTextAreaElement | null) => void;
}) {
  return (
    <textarea
      ref={boxRef}
      class="text-input"
      rows={from === 'answer' ? 2 : 1}
      maxLength={TASK_TEXT_MAX}
      aria-label={label}
      placeholder={placeholder}
      enterkeyhint="send"
      value={draftOf(t.id, pane)[from]}
      onInput={(e) => {
        clearReplyError(t.id, pane);
        editDraft(t.id, pane, { [from]: e.currentTarget.value });
        showActions(e.currentTarget);
      }}
      onFocus={(e) => {
        const box = e.currentTarget;
        // The keyboard comes up after the focus, and makes the screen shorter. The focus alone shows nothing:
        // a card that changes place takes it back, which must not move the board.
        const onResize = () => showActions(box);
        addEventListener('resize', onResize);
        box.addEventListener('blur', () => removeEventListener('resize', onResize), { once: true });
      }}
      onKeyDown={(e) => {
        if (onSend && isSave(e)) {
          e.preventDefault();
          onSend();
        } else if (onEscape && e.key === 'Escape') {
          e.stopPropagation();
          onEscape();
        }
      }}
    />
  );
}

/** «Ver ventana», while the window is there. */
function WindowButton({ open }: { open?: () => void }) {
  if (!open) return null;
  return (
    <div class="tb-ask-acts">
      <ActionButton action="window" onClick={open} />
    </div>
  );
}

/** Why the hub did not take it. */
function Refusal({ error, open }: { error: ReplyError; open?: () => void }) {
  return (
    <>
      <p class="tb-ask-error" role="alert">
        {error.message}
      </p>
      {error.window && <WindowButton open={open} />}
    </>
  );
}

/** «Escríbele algo»: a text for the agent of a task in Doing, at the foot of its detail while it asks nothing (`Talk.asking`). */
export function TaskWrite({ t, talk, agent }: { t: BoardTask; talk: Talk; agent?: string }) {
  const key = paneKey(t.id, talk.to);
  const busy = sending.value.has(key);
  const error = replyErrors.value[key];
  const send = () => writeToTask(t.id, talk.to, 'message');
  return (
    <div class="tb-write">
      {error?.from === 'message' && <Refusal error={error} open={talk.view.openWindow} />}
      <div class="tb-write-row">
        <ReplyBox t={t} pane={talk.to} from="message" label={`Escribir a ${agent ?? 'su agente'}`} placeholder="Escríbele algo" onSend={send} />
        <ActionButton action="send" class="btn-primary" disabled={busy || !draftOf(t.id, talk.to).message.trim()} onClick={send} />
      </div>
    </div>
  );
}
