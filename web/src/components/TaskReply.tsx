import { useRef } from 'preact/hooks';
import { TASK_TEXT_MAX } from '../../../shared/board';
import type { BoardTask, TaskQuestion } from '../../../shared/types';
import { draftOf, editDraft } from '../taskDrafts';
import { answerTask, clearReplyError, replyErrors, sending, taskQuestions, writeToTask, type ReplyError } from '../taskReplies';
import { IconPencil } from './icons';
import { isSave } from './Scratchpads';
import { ActionButton } from './taskActions';
import type { TaskView } from './TaskCard';

// What the owner says to a task's agent: the answer to its question, on the card and in the
// detail, and «Escríbele algo» at the foot of the detail. Enter sends and Shift+Enter is a new
// line, as in the notes.

/** Whether the task's agent asks its owner something. While it does, there is no «Escríbele algo». */
export const asksOwner = (view: TaskView) => view.state === 'question' || view.state === 'permission';

/** The pane a text goes to: the one the card speaks for, or with its window gone the task's own, which the hub refuses saying why. */
const paneOf = (t: BoardTask, view: TaskView) => view.found?.pane?.id ?? t.window?.pane ?? '';

/** What the agent of a task asks and what the owner answers it with. Nothing when there is nothing to tell. */
export function TaskAsk({ t, view }: { t: BoardTask; view: TaskView }) {
  if (t.column !== 'doing') return null;
  const asking = asksOwner(view);
  // Its window is still marked as asking: there may be something of it to look at there.
  const answered = view.state === 'answered';
  const q = asking ? taskQuestions.value[t.id] : undefined;
  const draft = draftOf(t.id);
  const busy = sending.value.has(t.id);
  const error = replyErrors.value[t.id];
  const told = error?.from === 'answer' ? error : undefined;
  /** An answer half written, its box closed or not, whose question no longer takes it: it stays, to be sent as a text or copied. */
  const orphan = !!draft.answer.trim() && (asking ? q !== undefined && !q?.freeText : true);
  if (q === undefined && !answered && !orphan && !told) return null;
  return (
    <div class="tb-ask">
      {answered && <WindowButton view={view} />}
      {q === null && (
        <>
          <p class="tb-ask-note">No se puede leer desde aquí lo que pregunta: contesta en la terminal.</p>
          <WindowButton view={view} />
        </>
      )}
      {q && <Question t={t} view={view} q={q} />}
      {orphan && (
        <div class="tb-own orphan">
          <p class="tb-ask-note">Tu respuesta sin enviar</p>
          <ReplyBox t={t} from="answer" label="Tu respuesta sin enviar" placeholder="Tu respuesta" onSend={asking ? undefined : () => writeToTask(t.id, paneOf(t, view), 'answer')} />
          <div class="tb-ask-acts">
            <ActionButton action="remove" label="Descartar" disabled={busy} onClick={() => editDraft(t.id, { answer: '', answering: false })} />
            {!asking && <ActionButton action="send" class="btn-primary" disabled={busy} onClick={() => writeToTask(t.id, paneOf(t, view), 'answer')} />}
          </div>
        </div>
      )}
      {busy && (
        <p class="tb-ask-note" role="status">
          Enviando…
        </p>
      )}
      {told && <Refusal error={told} view={view} />}
    </div>
  );
}

function Question({ t, view, q }: { t: BoardTask; view: TaskView; q: TaskQuestion }) {
  const draft = draftOf(t.id);
  const busy = sending.value.has(t.id);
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
    editDraft(t.id, { answering: false });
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
                  editDraft(t.id, { ticks: { fingerprint: q.fingerprint, keys } });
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
              clearReplyError(t.id);
              editDraft(t.id, { answering: true });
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
      {!q.freeText && q.kind === 'question' && <WindowButton view={view} />}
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

/** The box for a text of one of the task's two drafts. */
function ReplyBox({
  t,
  from,
  label,
  placeholder,
  onSend,
  onEscape,
  boxRef,
}: {
  t: BoardTask;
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
      value={draftOf(t.id)[from]}
      onInput={(e) => {
        clearReplyError(t.id);
        editDraft(t.id, { [from]: e.currentTarget.value });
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
function WindowButton({ view }: { view: TaskView }) {
  if (!view.openWindow) return null;
  return (
    <div class="tb-ask-acts">
      <ActionButton action="window" onClick={view.openWindow} />
    </div>
  );
}

/** Why the hub did not take it. */
function Refusal({ error, view }: { error: ReplyError; view: TaskView }) {
  return (
    <>
      <p class="tb-ask-error" role="alert">
        {error.message}
      </p>
      {error.window && <WindowButton view={view} />}
    </>
  );
}

/** «Escríbele algo»: a text for the agent of a task in Doing, at the foot of its detail while it asks nothing (`asksOwner`). */
export function TaskWrite({ t, view, agent }: { t: BoardTask; view: TaskView; agent?: string }) {
  const busy = sending.value.has(t.id);
  const error = replyErrors.value[t.id];
  const send = () => writeToTask(t.id, paneOf(t, view), 'message');
  return (
    <div class="tb-write">
      {error?.from === 'message' && <Refusal error={error} view={view} />}
      <div class="tb-write-row">
        <ReplyBox t={t} from="message" label={`Escribir a ${agent ?? 'su agente'}`} placeholder="Escríbele algo" onSend={send} />
        <ActionButton action="send" class="btn-primary" disabled={busy || !draftOf(t.id).message.trim()} onClick={send} />
      </div>
    </div>
  );
}
