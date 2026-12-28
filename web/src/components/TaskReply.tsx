import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { otherWaits, paneKey, talkPane, TASK_TEXT_MAX } from '../../../shared/board';
import { answeredInWindow, anyAnswered, firstPage, missingPages, nextMissingPage, pageAnswer, pageDraft, type PageDraft } from '../../../shared/page-answers';
import type { BoardTask, TaskQuestion, TaskQuestionPages } from '../../../shared/types';
import { finePointer } from '../prefs';
import { asksNothing } from '../taskBoard';
import { draftOf, draftsOf, dropText, editDraft, editPages, pageTexts, setText, textOf, type DraftText } from '../taskDrafts';
import { answerPages, answerTask, clearReplyError, replyErrors, sending, taskQuestions, writeToTask, type ReplyError } from '../taskReplies';
import { IconCheck, IconNext, IconPencil, IconPrevious } from './icons';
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
  const drafted = draftsOf(t.id).filter(({ pane, draft }) => {
    const q = taskQuestions.value[paneKey(t.id, pane)];
    return (
      draft.answer.trim() ||
      pageTexts(draft).length ||
      (where === 'detail' && draft.message.trim()) ||
      // Ticks and the answers of pages count while the questions they are for are there.
      (draft.ticks && q?.fingerprint === draft.ticks.fingerprint) ||
      (q?.pages && Object.keys(draft.pages?.[q.pages.fingerprint]?.answers ?? {}).length)
    );
  });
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
  const orphan = !!draft.answer.trim() && (asking ? q !== undefined && (!q?.freeText || !!q.pages) : true);
  /** The texts of pages whose questions are no longer the ones asked. */
  const stale = asking && q === undefined ? [] : pageTexts(draft).filter(({ list }) => list !== q?.pages?.fingerprint && list !== sending.value.get(key));
  const left: DraftText[] = [...(orphan ? (['answer'] as const) : []), ...stale];
  /** What was written for agents that are no longer in the window. The card never shows the texts of «Escríbele algo». */
  const lost = talk.gone.flatMap((pane) => {
    const kept = draftOf(t.id, pane);
    const texts: DraftText[] = talk.where === 'detail' ? ['answer', 'message'] : ['answer'];
    return [...texts.filter((from) => textOf(kept, from).trim()), ...pageTexts(kept)].map((from) => ({ pane, from }));
  });
  if (q === undefined && !answered && !left.length && !lost.length && !told) return null;
  return (
    <div class="tb-ask">
      {answered && <WindowButton open={open} />}
      {q === null && (
        <>
          <p class="tb-ask-note">No se puede leer desde aquí lo que pregunta: contesta en la terminal.</p>
          <WindowButton open={open} />
        </>
      )}
      {q && (q.pages ? <Pages key={`${key} ${q.pages.fingerprint}`} t={t} talk={talk} q={q} asked={q.pages} /> : <Question key={key} t={t} talk={talk} q={q} />)}
      {left.map((from) => (
        <Orphan key={textKey(from)} t={t} pane={to} from={from} asking={asking} busy={busy} />
      ))}
      {busy && <Sending />}
      {told && <Refusal error={told} open={open} />}
      {lost.map(({ pane, from }) => (
        <Unsent key={`${pane} ${textKey(from)}`} t={t} talk={talk} kept={pane} from={from} />
      ))}
    </div>
  );
}

const textKey = (from: DraftText) => (typeof from === 'string' ? from : `${from.list} ${from.page}`);

/** A text of an answer that what is asked no longer takes: it stays, to be sent as a text or copied. */
function Orphan({ t, pane, from, asking, busy }: { t: BoardTask; pane: string; from: DraftText; asking: boolean; busy: boolean }) {
  const send = () => writeToTask(t.id, pane, from);
  return (
    <div class="tb-own orphan">
      <p class="tb-ask-note">Tu respuesta sin enviar</p>
      <ReplyBox
        t={t}
        pane={pane}
        value={textOf(draftOf(t.id, pane), from)}
        onText={(text) => setText(t.id, pane, from, text)}
        label="Tu respuesta sin enviar"
        placeholder="Tu respuesta"
        onSend={asking ? undefined : send}
      />
      <div class="tb-ask-acts">
        <ActionButton action="remove" label="Descartar" disabled={busy} onClick={() => dropText(t.id, pane, from)} />
        {!asking && <ActionButton action="send" class="btn-primary" disabled={busy} onClick={send} />}
      </div>
    </div>
  );
}

/** A text whose agent is no longer in the window: it stays, to be sent to the one talked to now or discarded. */
function Unsent({ t, talk, kept, from }: { t: BoardTask; talk: Talk; kept: string; from: DraftText }) {
  const key = paneKey(t.id, kept);
  const busy = sending.value.has(key);
  const error = replyErrors.value[key];
  const what = from === 'message' ? 'Tu texto sin enviar' : 'Tu respuesta sin enviar';
  const send = () => writeToTask(t.id, talk.to, from, kept);
  return (
    <div class="tb-own orphan">
      <p class="tb-ask-note">
        {what}: su agente ya no está.{!talk.asking && ` «Enviar» ${from === 'message' ? 'lo' : 'la'} manda al otro de esta ventana.`}
      </p>
      <ReplyBox
        t={t}
        pane={kept}
        rows={from === 'message' ? 1 : 2}
        value={textOf(draftOf(t.id, kept), from)}
        onText={(text) => setText(t.id, kept, from, text)}
        label={what}
        placeholder={what}
        onSend={talk.asking ? undefined : send}
      />
      <div class="tb-ask-acts">
        <ActionButton action="remove" label="Descartar" disabled={busy} onClick={() => dropText(t.id, kept, from)} />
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
  const own = useOwnBox();
  const close = () => {
    own.closing();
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
          <OtherButton
            buttonRef={own.button}
            disabled={busy}
            onClick={() => {
              own.opening();
              clearReplyError(t.id, q.pane);
              editDraft(t.id, q.pane, { answering: true });
            }}
          />
        )}
      </div>
      {writing && (
        <div class="tb-own closable">
          <ReplyBox
            t={t}
            pane={q.pane}
            value={draft.answer}
            onText={(answer) => editDraft(t.id, q.pane, { answer })}
            label={`Tu respuesta a: ${q.text}`}
            placeholder="Tu respuesta"
            onSend={respond}
            onEscape={close}
            boxRef={own.box}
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
 * Questions asked at once, a page each. What is marked and written stays on this device until
 * «Enviar» gives them all.
 */
function Pages({ t, talk, q, asked }: { t: BoardTask; talk: Talk; q: TaskQuestion; asked: TaskQuestionPages }) {
  const { pane } = q;
  const list = asked.fingerprint;
  const draft = draftOf(t.id, pane).pages?.[list];
  const busy = sending.value.has(paneKey(t.id, pane));
  const count = asked.pages.length;
  const at = draft?.page ?? firstPage(asked, draft);
  const page = asked.pages[at]!;
  const held = pageDraft(asked, draft, at);
  const marked = pageAnswer(asked, draft, at)?.options ?? [];
  const missing = missingPages(asked, draft).length;
  const choice = page.options.length > 0;
  // A text already written stays in sight when the page stops offering one.
  const writing = !choice || held.writing;
  const name = `${at + 1}/${count}${page.header ? ` · ${page.header}` : ''}`;
  const root = useRef<HTMLDivElement>(null);
  const own = useOwnBox();
  /** The page a key or a press on this card went to: it is announced, and takes the focus. */
  const [moved, setMoved] = useState<number>();
  const stepped = useRef(false);

  // The page in sight is kept from the start: what is answered in the window does not move it.
  useEffect(() => {
    if (draft?.page === undefined) editPages(t.id, pane, list, (p) => ({ ...p, page: p.page ?? at }));
  }, [draft?.page]);

  useLayoutEffect(() => {
    if (!stepped.current) return;
    stepped.current = false;
    const find = (selector: string) => root.current?.querySelector<HTMLElement>(selector);
    // A text box takes it only with a mouse: on a touch screen it would raise the keyboard.
    const first = find('.tb-opts input, .tb-opts button') ?? (finePointer.value ? find('textarea') : null);
    (first ?? find('.tb-pages button:not(:disabled)'))?.focus({ preventScroll: true });
  }, [at]);

  /** Leaves the answers and, with `to`, goes to that page. */
  const keep = (answers: Record<number, PageDraft | undefined>, to: number) => {
    if (to !== at) {
      stepped.current = true;
      setMoved(to);
    }
    editPages(t.id, pane, list, (p) => ({ ...p, page: to, answers }));
  };
  const go = (to: number) => keep(draft?.answers ?? {}, to);
  /** Changes what this page holds; `onward` goes on to the next one with no answer. */
  const change = (part: Partial<PageDraft>, onward = false) => {
    clearReplyError(t.id, pane);
    const answers = { ...draft?.answers, [at]: { ...held, ...part } };
    keep(answers, onward ? nextMissingPage(asked, { answers }, at) : at);
  };
  const send = () => answerPages(t.id, pane, asked);
  /** Enter in a box: sends them all, or goes on while some have no answer. */
  const enter = () => {
    if (!missing) send();
    else if (pageAnswer(asked, draft, at)) go(nextMissingPage(asked, draft, at));
  };
  const close = () => {
    own.closing();
    change({ writing: false });
  };

  return (
    <div ref={root} class="tb-asked">
      {asked.message && <p class="tb-ask-message">{asked.message}</p>}
      <div class="tb-pages">
        <button type="button" class="icon-btn" aria-label="Pregunta anterior" title="Pregunta anterior" disabled={busy || at === 0} onClick={() => go(at - 1)}>
          <IconPrevious />
        </button>
        <span class="tb-pages-name">{name}</span>
        <button type="button" class="icon-btn" aria-label="Pregunta siguiente" title="Pregunta siguiente" disabled={busy || at === count - 1} onClick={() => go(at + 1)}>
          <IconNext />
        </button>
      </div>
      <p class="visually-hidden" role="status">
        {moved === at ? `${name}. ${page.text}` : ''}
      </p>
      <p class="tb-ask-text question">{page.text}</p>
      {answeredInWindow(asked, draft, at) && <p class="tb-ask-note">Contestada en la ventana</p>}
      {choice && (
        <div key={`options ${at}`} class="tb-opts" role="group" aria-label={page.text}>
          {page.options.map((o) =>
            page.multiple ? (
              <label key={o.key} class="tb-opt">
                <input
                  type="checkbox"
                  checked={marked.includes(o.key)}
                  disabled={busy}
                  onChange={(e) => {
                    const options = page.options.map((x) => x.key).filter((key) => (key === o.key ? e.currentTarget.checked : held.options.includes(key)));
                    change({ options });
                  }}
                />
                <kbd>{o.key}</kbd>
                <span>{o.label}</span>
              </label>
            ) : (
              <button key={o.key} type="button" class="tb-opt" aria-pressed={marked.includes(o.key)} disabled={busy} onClick={() => change({ options: [o.key], writing: false }, true)}>
                <kbd>{o.key}</kbd>
                <span>{o.label}</span>
                {marked.includes(o.key) && <IconCheck />}
              </button>
            ),
          )}
          {page.freeText && !writing && (
            <OtherButton
              buttonRef={own.button}
              disabled={busy}
              onClick={() => {
                own.opening();
                change({ writing: true });
              }}
            />
          )}
        </div>
      )}
      {writing && (
        <div key={`box ${at}`} class={`tb-own ${choice ? 'closable' : ''}`}>
          <ReplyBox
            t={t}
            pane={pane}
            value={held.text}
            onText={(text) => change({ text, writing: choice })}
            disabled={busy}
            label={`Tu respuesta a: ${page.text}`}
            placeholder="Tu respuesta"
            enterHint={missing ? 'next' : 'send'}
            onSend={enter}
            onEscape={choice ? close : undefined}
            boxRef={own.box}
          />
        </div>
      )}
      <div class="tb-ask-acts">
        {missing > 0 && <p class="tb-ask-note tb-missing">{missing === 1 ? 'Falta 1 pregunta' : `Faltan ${missing} preguntas`}</p>}
        {writing && choice && <ActionButton action="close" label="Cancelar" disabled={busy} onClick={close} />}
        <ActionButton action="send" class="btn-primary" disabled={busy || !anyAnswered(asked, draft)} onClick={send} />
      </div>
      {!page.freeText && <WindowButton open={talk.view.openWindow} />}
    </div>
  );
}

/** The focus of the box that «Otra respuesta…» opens: it takes it when opened here, and gives it back to its button. */
function useOwnBox() {
  const opened = useRef(false);
  const closed = useRef(false);
  return {
    opening: () => (opened.current = true),
    closing: () => (closed.current = true),
    box: (el: HTMLTextAreaElement | null) => {
      if (el && opened.current) {
        opened.current = false;
        el.focus();
      }
    },
    button: (el: HTMLButtonElement | null) => {
      if (el && closed.current) {
        closed.current = false;
        el.focus({ preventScroll: true });
      }
    },
  };
}

function OtherButton({ buttonRef, disabled, onClick }: { buttonRef: (el: HTMLButtonElement | null) => void; disabled: boolean; onClick: () => void }) {
  return (
    <button ref={buttonRef} type="button" class="tb-opt" disabled={disabled} onClick={onClick}>
      <span class="tb-opt-icon">
        <IconPencil />
      </span>
      <span>Otra respuesta…</span>
    </button>
  );
}

/**
 * Brings the buttons under a box into view with it. In a short screen, as with the keyboard up, the
 * browser reveals only the line being typed, and a box that grows pushes them out of sight.
 */
function showActions(box: HTMLTextAreaElement): void {
  (box.nextElementSibling ?? box.parentElement?.nextElementSibling)?.scrollIntoView({ block: 'nearest' });
}

/** The box for a text of a draft of a task's pane. */
function ReplyBox({
  t,
  pane,
  value,
  onText,
  rows = 2,
  disabled,
  label,
  placeholder,
  enterHint = 'send',
  onSend,
  onEscape,
  boxRef,
}: {
  t: BoardTask;
  pane: string;
  value: string;
  onText: (text: string) => void;
  rows?: number;
  disabled?: boolean;
  label: string;
  placeholder: string;
  enterHint?: 'send' | 'next';
  onSend?: () => void;
  onEscape?: () => void;
  boxRef?: (el: HTMLTextAreaElement | null) => void;
}) {
  return (
    <textarea
      ref={boxRef}
      class="text-input"
      rows={rows}
      maxLength={TASK_TEXT_MAX}
      aria-label={label}
      placeholder={placeholder}
      enterkeyhint={enterHint}
      disabled={disabled}
      value={value}
      onInput={(e) => {
        clearReplyError(t.id, pane);
        onText(e.currentTarget.value);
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
        <ReplyBox
          t={t}
          pane={talk.to}
          rows={1}
          value={draftOf(t.id, talk.to).message}
          onText={(message) => editDraft(t.id, talk.to, { message })}
          label={`Escribir a ${agent ?? 'su agente'}`}
          placeholder="Escríbele algo"
          onSend={send}
        />
        <ActionButton action="send" class="btn-primary" disabled={busy || !draftOf(t.id, talk.to).message.trim()} onClick={send} />
      </div>
    </div>
  );
}
