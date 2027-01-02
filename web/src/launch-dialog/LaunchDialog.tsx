import { effect } from '@preact/signals';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { addedNotices } from '../../../shared/board';
import { keptMemory, taskRequest, type LaunchAction, type LaunchDestination, type LaunchDialogInit } from '../../../shared/launch-dialog';
import type { TaskAddResult } from '../../../shared/types';
import { worktreeNameProblem } from '../../../shared/worktree';
import { AgentPicker } from '../components/AgentPicker';
import { LaunchPlaceFields, LaunchSkipPermissions, LaunchWorktreeFields, useLaunchFields, type LaunchInit } from '../components/LaunchFields';
import { PromptField } from '../components/PromptField';
import { ActionButton } from '../components/taskActions';
import { dictationInto } from '../recorder';
import { openDropdown } from '../state';
import { ClientError, init, post, request } from './client';
import { useDialogDictation } from './dictation';
import { pageSource } from './source';

/** Whether a key writes a character where it lands: AltGr's do, and the dead key an accent starts with. */
const writes = (ev: KeyboardEvent) =>
  (ev.key.length === 1 || ev.key === 'Dead') && (ev.getModifierState('AltGraph') || !(ev.ctrlKey || ev.metaKey || ev.altKey));

/**
 * The focus of the dialog just opened, on its first field: at `init`, once the client has given the
 * frame the focus. WebKit ignores that in a frame of another origin until something in it is
 * pressed, though its keys arrive: with nothing focused, the first key that writes takes the focus
 * there during its `keydown`, and the character lands in the field.
 */
function useOpeningFocus(card: { current: HTMLElement | null }) {
  const field = () => card.current?.querySelector<HTMLElement>('textarea, [role="combobox"]');
  useLayoutEffect(() => field()?.focus(), []);
  useLayoutEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if ((document.activeElement ?? document.body) === document.body && writes(ev)) field()?.focus();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
}

/**
 * Escape and Ctrl+Enter (⌘+Enter) wherever the focus is, ahead of the drop-downs, to which Enter
 * opens their list. Escape is always taken: left to the browser, one pressed with nothing focused
 * would also close the client's modal dialog. It closes the open list, else the dialog, then on the
 * key's release: with the frame gone on the press, the release would reach the client's page. One
 * press does one of the two: the repeats of a key held down do nothing.
 */
function useDialogKeys(close: () => void, run: () => void) {
  const now = useRef({ close, run });
  now.current = { close, run };
  useEffect(() => {
    let leaving = false;
    const onDown = (ev: KeyboardEvent) => {
      const list = openDropdown.peek();
      if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        if (ev.repeat) return;
        // Each press decides anew: the release of an earlier one may have gone to another window.
        leaving = !list;
        list?.();
      } else if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey) && !list) {
        ev.preventDefault();
        ev.stopPropagation();
        now.current.run();
      }
    };
    const onUp = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape' || !leaving) return;
      leaving = false;
      now.current.close();
    };
    addEventListener('keydown', onDown, true);
    addEventListener('keyup', onUp, true);
    return () => {
      removeEventListener('keydown', onDown, true);
      removeEventListener('keyup', onUp, true);
    };
  }, []);
}

/**
 * Tells the client when something opens and when nothing is left open, for the back button of its
 * phone: a list, a sheet, or a dictation from the press that starts it.
 */
function useListSaid() {
  useEffect(() => {
    let was = false;
    return effect(() => {
      const list = openDropdown.value;
      const open = !!(dictationInto.value || list);
      if (open !== was) post({ type: 'list', open });
      was = open;
    });
  }, []);
}

/** Why something failed, with the button the client gives for it. */
function Said({ class: cls, text, action }: { class: string; text: string; action?: LaunchAction }) {
  return (
    <div class={cls} role="alert">
      <p>{text}</p>
      {action && (
        <button type="button" class="btn btn-primary" onClick={() => post({ type: 'action', id: action.id })}>
          {action.label}
        </button>
      )}
    </div>
  );
}

/** A task of the dialog has no name, and no place until the client says what it kept. */
const INIT: LaunchInit = { named: false };

/** The veil over the client's page and, on it, the dialog's card. */
function Dialog({ given }: { given: LaunchDialogInit }) {
  // The mode is the first `init`'s: what the dialog asks for and offers does not change while it is open.
  const [page] = useState(() => ({ ...pageSource(given.mode === 'destination'), destination: given.mode === 'destination' }));
  const { destination } = page;
  const f = useLaunchFields(INIT, page.source);
  const context = page.context.value;
  const card = useRef<HTMLDivElement>(null);
  /** The worktree's name once the owner has typed it; until then, the item's. */
  const [typedName, setTypedName] = useState<string>();
  const [adding, setAdding] = useState<'now' | 'queue'>();
  const [refusal, setRefusal] = useState<ClientError>();
  /** The owner left with a task on its way: what comes of it goes to the client. */
  const left = useRef(false);
  useOpeningFocus(card);
  useListSaid();
  // The 🎤 needs the three of them: the client's word, the hub's dictation and a browser with a microphone.
  const offered = !destination && given.microphone === true && navigator.mediaDevices ? context?.dictation : undefined;
  const dictation = useDialogDictation({ value: f.prompt, setValue: f.setPrompt, offered });

  // The item's prompt arrives after the field: what was typed meanwhile stays, after it.
  useEffect(() => {
    const prompt = context?.item.prompt;
    if (prompt) f.setPrompt((typed) => [prompt, typed].filter(Boolean).join('\n'));
  }, [context]);

  const name = (typedName ?? context?.item.worktree ?? '').trim();
  const problem = f.worktreeOn ? worktreeNameProblem(name) : null;
  const target = f.finalTarget;
  // A new worktree with its name is something to do; its base is undefined until the branches are read.
  const ready = !!context && !!target && (destination || ((!!f.prompt.trim() || f.worktreeOn) && !problem && (!f.worktreeOn || f.base !== undefined)));

  function close() {
    // With a task on its way the client may keep the frame, hidden: nothing else would discard it.
    dictation.drop();
    left.current = !!adding;
    post({ type: 'close', pending: left.current });
  }

  /** What the client keeps of a task, or of a destination, on the folder chosen. */
  const kept = (worktree: boolean, skipPermissions: boolean) =>
    keptMemory(context!.memory, { host: f.hostId, target: target!, name: f.row!.name, agent: f.agent, worktree, base: f.finalBase, skipPermissions });

  async function add(run: 'now' | 'queue') {
    // Also by Ctrl+Enter: a prompt still being dictated is not launched.
    if (destination || adding || !ready || dictationInto.peek()) return;
    setAdding(run);
    setRefusal(undefined);
    const hostName = f.place!.hostName;
    try {
      const result = await request<TaskAddResult>({
        what: 'add',
        request: taskRequest({
          host: f.hostId,
          target,
          prompt: f.prompt.trim(),
          skipPermissions: f.skip,
          agent: f.agent,
          run,
          ...(f.worktreeOn && { worktree: name, base: f.finalBase }),
        }),
        remember: kept(f.worktree, f.skip),
      });
      // One started while the task was on its way: the dialog is over.
      dictation.drop();
      post({ type: 'done', notices: addedNotices(result, hostName) });
    } catch (err) {
      const failed = err as ClientError;
      if (left.current) post({ type: 'done', notices: [{ text: failed.message, kind: 'error' }] });
      else setRefusal(failed);
      setAdding(undefined);
    }
  }

  function save() {
    if (!ready) return;
    const saved: LaunchDestination = {
      host: f.hostId,
      hostName: f.place!.hostName,
      target,
      name: f.row!.name,
      agent: f.agent,
      remember: kept(context.memory.worktree, context.memory.skipPermissions),
    };
    post({ type: 'done', notices: [], saved });
  }

  useDialogKeys(close, () => void add('now'));

  const subtitle = context?.item.subtitle ?? given.subtitle;
  const failure = page.failure.value ?? refusal;
  return (
    <div class="ld-veil" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div class="ld-card" role="dialog" aria-modal="true" aria-label={given.title} ref={card}>
        <div class="ld-head">
          <h2>{given.title}</h2>
          {subtitle && <p class="dim small">{subtitle}</p>}
        </div>
        {given.notice && <Said class="ld-notice small" text={given.notice.text} action={given.notice.action} />}
        {!destination && (
          <PromptField label="Prompt" rows={4} value={f.prompt} onChange={f.setPrompt} dictation={dictation} describedBy={given.promptHelp ? 'ld-help' : undefined}>
            {given.promptHelp && (
              <p id="ld-help" class="ld-help dim small">
                {given.promptHelp}
              </p>
            )}
            {offered && (
              <p class={`ld-said small ${dictation.said?.error ? 'error' : 'dim'}`} role="status">
                {dictation.said?.text}
              </p>
            )}
          </PromptField>
        )}
        <LaunchPlaceFields f={f} foldersWhere="Ajustes › Carpetas de twb" />
        <div class="folder-name">
          <span class="dim small">Agente</span>
          <AgentPicker value={f.agent} onChange={f.setAgent} />
        </div>
        {!destination && context && (
          <>
            <LaunchWorktreeFields
              f={f}
              label="En un worktree nuevo"
              remembered={context.memory.place?.base}
              name={
                <div class="folder-name">
                  <label class="folder-name">
                    <span class="dim small">Worktree (y rama)</span>
                    <input class="text-input mono" value={typedName ?? context.item.worktree ?? ''} spellcheck={false} autocomplete="off" onInput={(e) => setTypedName(e.currentTarget.value)} />
                  </label>
                  {problem && <p class="settings-state small">{problem}</p>}
                </div>
              }
            />
            <LaunchSkipPermissions f={f} label="Saltar permisos" />
          </>
        )}
        {failure && <Said class="ld-error settings-state small" text={failure.message} action={failure.action} />}
        <div class="sheet-actions">
          <button type="button" class="btn" onClick={close}>
            Cancelar
          </button>
          {destination ? (
            <ActionButton action="save" class="btn-primary" disabled={!ready} onClick={save} />
          ) : (
            <>
              <ActionButton action="queue" label={adding === 'queue' ? 'Añadiendo…' : undefined} disabled={!ready || !!adding || dictation.waiting} onClick={() => void add('queue')} />
              <ActionButton action="run" class="btn-primary" label={adding === 'now' ? 'Lanzando…' : undefined} disabled={!ready || !!adding || dictation.waiting} onClick={() => void add('now')} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Nothing until the client's `init`, then the dialog. */
export function LaunchDialog() {
  const given = init.value;
  return given && <Dialog given={given} />;
}
