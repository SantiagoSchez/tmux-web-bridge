import { createHash } from 'node:crypto';
import { agentOf, markedAgentOf, type AgentProvider, type FieldContent, type KeyStep } from '../../shared/agents.js';
import { pasteSafe } from '../../shared/agent-messages.js';
import type { Choice, ChoicePrompt } from '../../shared/choices.js';
import type { PaneInfo, TaskQuestion } from '../../shared/types.js';
import { BoardError } from './board.js';
import type { TmuxExec } from './exec.js';
import { redraw } from './host-permission.js';
import { pasteIntoPane } from './paste.js';
import { screenOf, type Room, type TallWindows } from './tall-window.js';

// What the hub types to answer the menu of an agent, for the notification's buttons
// (notifications.ts) and the «Tareas» board. A free answer goes step by step: nothing is typed,
// and above all nothing submitted, until the screen shows what the step before was for.

/** How long a screen is given to show what a key did, and how often it is read meanwhile. */
export interface Timing {
  step: number;
  limit: number;
}

const TIMING: Timing = { step: 100, limit: 4000 };
/** A question read for the board is served as is until this old: every device polls it. */
const FRESH_MS = 1500;
/**
 * How long a menu is given to show: a hook can mark a pane before it does, and the next question of
 * several takes a moment to be drawn.
 */
const DRAWN_MS = 3000;
/** A pane not read for this long was not being looked at: every board polls it every few seconds. */
const UNWATCHED_MS = 10_000;
/** A question a window made tall has given this many times running is taken as whole. */
const SURE_AFTER = 3;
/** The wait before a window is made tall again, after it gave the same that many times running: 2 s, then doubling. */
const retryAfter = (times: number): number => (times > 0 ? Math.min(1000 * 2 ** times, 30_000) : 0);

/** tmux takes what is typed into a pane in copy mode for itself. */
export const COPY_MODE = 'La ventana está en modo copia: no puede recibirlo ahora';
const GONE = 'La pregunta ya no está';
const CUT = 'La pregunta no cabe en su ventana, abierta en una terminal: contéstala allí';
const FAILED = 'No se ha podido dar la respuesta: revisa la ventana';
const DRAFT = 'Hay algo escrito en el campo de respuesta de la ventana';
const FIELD_OPEN = 'El campo de respuesta está abierto en la ventana: contesta allí';
const NO_TEXT = 'Esa pregunta no admite otra respuesta';
const EMPTY = 'Marca alguna opción o escribe una respuesta';
const BAD = 'petición inválida';

/** The panes something is being typed into, so two answers, or an answer and a message, never interleave. */
export class PaneLocks {
  private readonly held = new Set<string>();

  /** What gives the pane back, or null while someone else types into it. */
  take(host: string, pane: string): (() => void) | null {
    const key = `${host} ${pane}`;
    if (this.held.has(key)) return null;
    this.held.add(key);
    return () => void this.held.delete(key);
  }
}

/** A menu and the agent that draws it. */
export interface Asked {
  agent: AgentProvider;
  prompt: ChoicePrompt;
}

/** What ties an answer to its menu: its text can be longer than a push takes. */
export function fingerprintOf(prompt: ChoicePrompt): string {
  return createHash('sha256').update(prompt.identity).digest('hex');
}

/** The menu of a screen, as its agent draws it, or null. */
function menuOf(agent: AgentProvider, screen: string): Asked | null {
  const prompt = agent.parseChoices(screen);
  return prompt && { agent, prompt };
}

/** The menu a pane shows as its agent draws it, or null. */
export async function readQuestion(exec: TmuxExec, pane: Pick<PaneInfo, 'id' | 'agent' | 'agentMark' | 'state'>): Promise<Asked | null> {
  const agent = markedAgentOf(pane);
  return agent && menuOf(agent, await screenOf(exec, pane.id));
}

/**
 * For a pane that shows no menu: refuses, saying where to answer, when it is low and a terminal shows
 * its window, which is then not made tall. Its input box shows once nothing is asked.
 */
export async function refuseCut(exec: TmuxExec, pane: Pick<PaneInfo, 'id' | 'agent' | 'agentMark' | 'state'>, room: Room): Promise<void> {
  const agent = room === 'shown' ? markedAgentOf(pane) : null;
  if (!agent) return;
  const screen = await screenOf(exec, pane.id).catch(() => null);
  if (screen !== null && agent.readBox(screen) === null) throw new BoardError(CUT, 409);
}

const ANSI = /\x1b(?:\[[0-9;:?]*[A-Za-z]|\][^\x07\x1b]*(?:\x07|\x1b\\)|.)/g;

/** A screen as it is compared to know whether its pane still shows the same: no styles, no trailing blanks, nothing that moves by itself. */
function still(agent: AgentProvider, screen: string): string {
  const rows = screen.replace(ANSI, '').split('\n').map((row) => row.trimEnd()).join('\n').trimEnd();
  return agent.steady?.(rows) ?? rows;
}

/**
 * Whether a pane marked as asking asks nothing any more, as after a refused permission, which no hook
 * of an agent tells: at two looks its screen shows no menu and does show the input box. A pane marked
 * just now is not looked at; one without `since` had the mark when the hub first saw it.
 */
export async function asksNothing(exec: TmuxExec, pane: Pick<PaneInfo, 'id' | 'agent' | 'since'>, pause = redraw): Promise<boolean> {
  const agent = agentOf(pane);
  if (!agent || (pane.since && Date.now() - pane.since < DRAWN_MS)) return false;
  const look = async () => {
    const screen = await screenOf(exec, pane.id);
    return !agent.parseChoices(screen) && agent.readBox(screen) !== null;
  };
  if (!(await look())) return false;
  await pause();
  return look();
}

/** The pane one answer is typed into, and its waits. */
class Typing {
  constructor(
    private readonly exec: TmuxExec,
    private readonly pane: string,
    private readonly agent: AgentProvider,
    private readonly timing: Timing,
  ) {}

  /** The screen with its styles, which tell a placeholder from a text, and a label from a description. */
  private screen(): Promise<string> {
    return screenOf(this.exec, this.pane);
  }

  async keys(keys: readonly string[]): Promise<void> {
    if (keys.length) await this.exec.run(['send-keys', '-t', this.pane, ...keys]);
  }

  async field(): Promise<FieldContent | null> {
    return this.agent.freeAnswer?.read(await this.screen()) ?? null;
  }

  /** What `look` finds once it finds it; past the wait the answer is given up, with nothing else typed. */
  private async until<T>(look: () => Promise<T | null>): Promise<T> {
    const end = Date.now() + this.timing.limit;
    for (;;) {
      const found = await look();
      if (found !== null) return found;
      if (Date.now() >= end) throw new BoardError(FAILED, 502);
      await new Promise((r) => setTimeout(r, this.timing.step));
    }
  }

  /** The same question, ticks aside, once its screen shows what `done` asks. */
  private shows(asked: ChoicePrompt, done: (now: ChoicePrompt) => boolean): Promise<ChoicePrompt> {
    return this.until(async () => {
      const now = this.agent.parseChoices(await this.screen());
      return now && sameQuestion(asked, now) && done(now) ? now : null;
    });
  }

  /** Takes the cursor off the question's field, where a number pressed would be typed in it. */
  async leaveField(prompt: ChoicePrompt): Promise<ChoicePrompt> {
    const leave = this.agent.leaveField?.(prompt);
    if (!leave) return prompt;
    await this.keys(leave.keys);
    return this.shows(prompt, leave.left);
  }

  /** Enter on an option that takes a note, whose number only put the cursor on it, once the screen shows it there. */
  async sendNote(asked: ChoicePrompt): Promise<void> {
    const now = await this.shows(asked, (now) => !!now.note?.selected);
    // Written before and left out of sight: it shows once the cursor is back.
    if (now.note!.written) throw new BoardError(DRAFT, 409);
    await this.keys(['Enter']);
  }

  /** Ticks and unticks until the boxes are those of `wanted`, each seen before the next. */
  async tick(asked: ChoicePrompt, wanted: ReadonlySet<string>): Promise<ChoicePrompt> {
    let prompt = asked;
    for (const { key, checked } of asked.choices) {
      const want = wanted.has(key);
      if (!!checked === want) continue;
      await this.keys(this.agent.multipleAnswer!.toggle(prompt, key));
      prompt = await this.shows(asked, (now) => now.choices.some((c) => c.key === key && !!c.checked === want));
    }
    return prompt;
  }

  /** Keeps a draft left in the question's field out of an answer that says nothing there. */
  async dropDraft(prompt: ChoicePrompt): Promise<ChoicePrompt> {
    const keys = this.agent.multipleAnswer?.dropDraft?.(prompt) ?? [];
    if (!keys.length) return prompt;
    await this.keys(keys);
    return this.shows(prompt, (now) => !now.freeRow?.checked);
  }

  async run(steps: KeyStep[]): Promise<void> {
    for (const { keys, when } of steps) {
      if (when) await this.until(async () => (when(await this.screen()) ? true : null));
      await this.keys(keys);
    }
  }

  /** Writes `text` in the question's field and submits it, once the field shows it. */
  async write(prompt: ChoicePrompt, text: string): Promise<void> {
    const free = this.agent.freeAnswer!;
    let content = await this.field();
    if (!content) {
      await this.keys(free.reach(prompt));
      content = await this.until(() => this.field());
    }
    if (content.text !== '') throw new BoardError(DRAFT, 409);
    await pasteIntoPane(this.exec, this.pane, text, { submit: false });
    await this.until(async () => (holds(await this.field(), text) ? true : null));
    await this.run(free.submit(prompt));
  }
}

const bareLabel = (c: Choice) => c.label.replace(/^\[.\]\s*/, '');

function sameQuestion(a: ChoicePrompt, b: ChoicePrompt): boolean {
  return a.question === b.question && a.choices.length === b.choices.length && a.choices.every((c, i) => c.key === b.choices[i]!.key && bareLabel(c) === bareLabel(b.choices[i]!));
}

const bare = (text: string) => text.replace(/\s+/g, '');

/** Whether a field shows `text`: whole, its end, or the number of lines of a paste the agent folds. */
function holds(field: FieldContent | null, text: string): boolean {
  if (!field) return false;
  if (field.pastedLines !== undefined) return field.pastedLines === text.split('\n').length;
  const shown = bare(field.text);
  return shown !== '' && bare(text).endsWith(shown);
}

/** Whether no option can be picked now: the field is open and what is pressed would go into it. */
async function fieldHoldsTheMenu(asked: Asked, typing: Typing): Promise<boolean> {
  return !!asked.agent.freeAnswer?.holdsTheMenu && (await typing.field()) !== null;
}

/**
 * Chooses option `key` of the menu `asked` was read from. Throws a BoardError, with nothing chosen,
 * when it cannot be picked from where the cursor is.
 */
export async function pickChoice(exec: TmuxExec, pane: string, asked: Asked, key: string, timing: Timing = TIMING): Promise<void> {
  const typing = new Typing(exec, pane, asked.agent, timing);
  if (await fieldHoldsTheMenu(asked, typing)) throw new BoardError(FIELD_OPEN, 409);
  const note = asked.prompt.note?.key === key ? asked.prompt.note : null;
  // A note half written there is not the owner's answer: Enter would send it.
  if (note?.written) throw new BoardError(DRAFT, 409);
  const prompt = await typing.leaveField(asked.prompt);
  await typing.keys(asked.agent.answerKeys?.(prompt, key) ?? [key]);
  if (note) await typing.sendNote(prompt);
}

/**
 * Gives the answer the owner sent from the board to the question its pane shows, if it is still the
 * one they saw (`fingerprint`): an option or a text, or for several answers every option ticked, a
 * text or both. Throws a BoardError saying why when it does not. `room`: what the pane was given to
 * draw the question in (`TallWindows.hold`), which all of this runs in.
 */
export async function answerQuestion(
  exec: TmuxExec,
  pane: Pick<PaneInfo, 'id' | 'agent' | 'agentMark' | 'state' | 'inMode'>,
  answer: { fingerprint: string; options?: string[]; text?: string },
  timing: Timing = TIMING,
  room: Room = 'own',
): Promise<void> {
  if (pane.inMode) throw new BoardError(COPY_MODE, 409);
  const asked = await readQuestion(exec, pane);
  if (!asked) await refuseCut(exec, pane, room);
  if (!asked || fingerprintOf(asked.prompt) !== answer.fingerprint) throw new BoardError(GONE, 409);
  const { agent, prompt } = asked;
  const text = pasteSafe(answer.text ?? '').trim();
  const options = new Set(answer.options);
  if ([...options].some((key) => !prompt.choices.some((c) => c.key === key))) throw new BoardError(BAD, 400);
  if (text && !(agent.freeAnswer && prompt.freeRow)) throw new BoardError(NO_TEXT, 409);
  if (!text && !options.size) throw new BoardError(EMPTY, 400);
  const typing = new Typing(exec, pane.id, agent, timing);

  if (!prompt.multiple) {
    if (options.size + (text ? 1 : 0) !== 1) throw new BoardError(BAD, 400);
    if (text) return typing.write(prompt, text);
    return pickChoice(exec, pane.id, asked, [...options][0]!, timing);
  }

  const multiple = agent.multipleAnswer;
  if (!multiple) throw new BoardError(FAILED, 502);
  const changes = prompt.choices.some((c) => !!c.checked !== options.has(c.key));
  if (changes && (await fieldHoldsTheMenu(asked, typing))) throw new BoardError(FIELD_OPEN, 409);
  // Its row is ticked: what is written there would be lost under the new text, or sent with it.
  if (text && prompt.freeRow?.checked) throw new BoardError(DRAFT, 409);
  let now = await typing.tick(changes ? await typing.leaveField(prompt) : prompt, options);
  if (text) return typing.write(now, text);
  // Nothing is sent from the field: Enter there sends what is written in it.
  now = await typing.dropDraft(await typing.leaveField(now));
  await typing.run(multiple.submit(now));
}

const OPTION_ONE = /^[\s│┃|❯›>]*1[.)](?= |$)/;
/** The sides of a box's rows, and a row that is only its rules. */
const SIDES = /^\s*[│┃]|[│┃]\s*$/g;
const RULES = /^[\s─━╌┄╭╮╰╯├┤|]*$/;
/** A row still between two sides once those of the menu's box are off: Copilot boxes the command inside it. */
const BOXED_TWICE = /^\s*[│┃].*[│┃]\s*$/;

/** A row without the sides of the boxes around it. */
function unboxed(row: string): string {
  const inner = row.replace(SIDES, '');
  return BOXED_TWICE.test(inner) ? inner.replace(SIDES, '') : inner;
}

/** The rows of a menu's box over its first option, without the box itself. */
function above(prompt: ChoicePrompt): string[] {
  const rows = prompt.identity.split('\n');
  let first = rows.length - 1;
  while (first >= 0 && !OPTION_ONE.test(rows[first]!)) first--;
  return rows.slice(0, Math.max(0, first)).map((row) => unboxed(row).trimEnd());
}

/** What a permission asks to do: all its box says over the options. */
function permissionText(prompt: ChoicePrompt): string {
  const rows = above(prompt).map((row) => (RULES.test(row) ? '' : row));
  const margin = Math.min(...rows.filter(Boolean).map((row) => row.length - row.trimStart().length));
  return rows
    .map((row) => row.slice(margin))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** A question's text, whole when it wraps: the rows of its paragraph, over the options. */
function questionText(prompt: ChoicePrompt): string {
  const rows = above(prompt).map((row) => row.trim());
  let end = rows.length;
  while (end && !rows[end - 1]) end--;
  let start = end;
  while (start && rows[start - 1]) start--;
  const paragraph = rows.slice(start, end).join(' ');
  const last = prompt.question ?? '';
  return last && paragraph.endsWith(last) ? paragraph : last;
}

/** A menu as the board shows it. */
export function taskQuestion({ agent, prompt }: Asked, pane: Pick<PaneInfo, 'state'>): Omit<TaskQuestion, 'pane'> {
  // Copilot lists a question's options without numbers: its text is read with them.
  const question = !!(prompt.freeRow || prompt.multiple || prompt.arrows) || pane.state !== 'attention';
  return {
    fingerprint: fingerprintOf(prompt),
    kind: question ? 'question' : 'permission',
    text: !question ? permissionText(prompt) : prompt.arrows ? (prompt.question ?? '') : questionText(prompt),
    options: prompt.choices.map((c) => ({ key: c.key, label: bareLabel(c), ...(c.checked === undefined ? {} : { checked: c.checked }) })),
    multiple: !!prompt.multiple,
    freeText: !!(agent.freeAnswer && prompt.freeRow),
  };
}

/** The last reading of a pane's menu. */
interface Reading {
  /** The screen the pane showed at its own size then, and its mark. */
  screen: string;
  mark: number | undefined;
  asked: Asked | null;
  /** Whether it is whole. With no menu, or from a screen not seen to be drawn again, it may not be. */
  sure: boolean;
  /** How many readings running in a tall window have given the same. */
  times: number;
  at: number;
  /** The screen at its own size as last polled, and since when it has shown it. */
  polled: { screen: string; since: number };
  /**
   * When its window had written last once it was back at its size and drawn: what the hub sees when it
   * looks then, or else the next poll.
   */
  baseline?: string;
  /** What the polls since the reading have said of when it wrote last, and since when they say it. */
  written?: { at: string; since: number };
  /** When the pane was last asked about. */
  wanted: number;
}

/**
 * The screen of a pane and when its window last wrote, in one tmux command. That time is by the clock
 * of the pane's machine, so it only tells that it is another one; empty when tmux does not give it.
 */
async function screenAndWritten(exec: TmuxExec, pane: string): Promise<[screen: string, written: string]> {
  const out = await exec.run(['display-message', '-p', '-t', pane, '#{window_activity}', ';', 'capture-pane', '-p', '-e', '-J', '-t', pane]);
  const end = out.indexOf('\n');
  return [out.slice(end + 1), out.slice(0, end)];
}

/** The questions of the panes, read while some board shows them: one capture for the devices that ask at once. */
export class QuestionReader {
  private readonly entries = new Map<string, { at: number; question: Promise<Omit<TaskQuestion, 'pane'> | null | undefined> }>();
  /** Whether each pane asks nothing, kept as long as its question. */
  private readonly nothing = new Map<string, { at: number; answer: Promise<boolean | undefined> }>();
  /** Since when each pane has shown no menu that can be read, and the mark it had then. */
  private readonly unread = new Map<string, { from: number; last: number; mark: number | undefined }>();
  private readonly readings = new Map<string, Reading>();

  constructor(
    private readonly windows: TallWindows,
    private readonly now: () => number = Date.now,
  ) {}

  /**
   * The question of a pane; null when its screen cannot be read as one, and undefined while it has not
   * been so for long enough to say it: its menu may be about to be drawn.
   */
  read(host: string, exec: TmuxExec, pane: Pick<PaneInfo, 'id' | 'agent' | 'agentMark' | 'state' | 'since'>): Promise<Omit<TaskQuestion, 'pane'> | null | undefined> {
    const key = `${host} ${pane.id}`;
    const held = this.entries.get(key);
    if (held && this.now() - held.at < FRESH_MS) return held.question;
    const question: Promise<Omit<TaskQuestion, 'pane'> | null | undefined> = this.menu(host, exec, pane)
      .then(
        (asked) => asked && taskQuestion(asked, pane),
        // A machine that does not answer shows no question.
        () => null,
      )
      .then((read) => {
        if (read) {
          this.unread.delete(key);
          return read;
        }
        let unread = this.unread.get(key);
        // A pane marked again is at another question, and one nobody looked at for a while may be drawing its menu again.
        if (!unread || unread.mark !== pane.since || this.now() - unread.last > UNWATCHED_MS) {
          this.unread.set(key, (unread = { from: this.now(), last: this.now(), mark: pane.since }));
        }
        unread.last = this.now();
        if (this.now() - unread.from >= DRAWN_MS) return null;
        // Not kept for the next one who asks: the menu may be drawn by then.
        if (this.entries.get(key)?.question === question) this.entries.delete(key);
        return undefined;
      });
    this.entries.set(key, { at: this.now(), question });
    return question;
  }

  /**
   * The menu of a pane, whole. Its window is made tall to read it again only when its mark is another
   * one, when its screen changes, or while the last reading may not be whole, and the last two ever
   * less often while they give the same. After a reading with no question, a screen that changes and
   * then stays is read without that wait: in a pane with no room for the input box, only movement
   * tells a running command from the next question. Never while it shows its input box and no menu.
   * The next permission can leave the same low screen: a reading of a pane nobody has asked about for a
   * while is read again, and so is one whose window wrote and then stopped, by the waits of a screen
   * that changed.
   */
  private async menu(host: string, exec: TmuxExec, pane: Pick<PaneInfo, 'id' | 'agent' | 'agentMark' | 'state' | 'since'>): Promise<Asked | null> {
    const key = `${host} ${pane.id}`;
    const kept = this.readings.get(key);
    if (kept && this.now() - kept.wanted > UNWATCHED_MS) this.readings.delete(key);
    else if (kept) kept.wanted = this.now();
    const agent = markedAgentOf(pane);
    if (!agent) return null;
    // While a window is tall, and a moment after, the screen is not the one of the pane's own size.
    const held = this.windows.holds(host, pane.id);
    const [screen, written] = await screenAndWritten(exec, pane.id);
    const own = !held && !this.windows.holds(host, pane.id);
    const last = this.readings.get(key);
    const before = last?.mark === pane.since ? last : undefined;
    // Its input box and no menu: nothing is asked, so nothing is cut, and what it asks next is read anew.
    if (own && !agent.parseChoices(screen) && agent.readBox(screen) !== null) {
      this.readings.delete(key);
      return null;
    }
    /** Whether the screen moved after a reading with no question, and has stopped. */
    let stopped = false;
    if (before) {
      if (!own) return before.asked;
      const now = still(agent, screen);
      const changed = before.screen !== now;
      if (before.written?.at !== written) before.written = { at: written, since: this.now() };
      if (before.baseline === undefined) before.baseline = written;
      // A low pane can show the same rows for another question: its window wrote, and has stopped.
      const wrote = !!before.asked && !changed && written !== before.baseline && this.now() - before.written.since >= FRESH_MS;
      if (!changed && !wrote && before.sure) return before.asked;
      if (before.polled.screen !== now) before.polled = { screen: now, since: this.now() };
      // Not a look right after another, as two devices give: a command at work has not moved yet then.
      stopped = !before.asked && changed && this.now() - before.polled.since >= FRESH_MS;
      // A change is looked into at once the first time.
      if (!stopped && this.now() - before.at < retryAfter(changed || wrote ? before.times - 1 : before.times)) return before.asked;
    }
    /** The reading kept of a window made tall. */
    let made: Reading | undefined;
    const menu = await this.windows.hold(host, exec, pane.id, async (room, tall) => {
      const drawn = tall ? await screenOf(exec, pane.id) : null;
      const read = drawn === null ? null : menuOf(agent, drawn);
      // A terminal may have come to the window while it was read.
      const roomAfter = tall ? await tall.room() : room;
      const low = tall?.low ?? (own ? screen : undefined);
      const asked = roomAfter === 'tall' ? read : menuOf(agent, low ?? screen);
      // A terminal that goes leaves the window as low as it was: it is then made tall.
      if ((roomAfter !== 'tall' && roomAfter !== 'own') || low === undefined) {
        this.readings.delete(key);
        return asked;
      }
      const same = before && (before.asked && fingerprintOf(before.asked.prompt)) === (asked && fingerprintOf(asked.prompt));
      // With its input box and no menu, in a tall window it drew, the agent asks nothing for sure.
      const nothingAsked = !!tall?.drawn && drawn !== null && !read && agent.readBox(drawn) !== null;
      // Otherwise what stopped moving may be a question not read yet: its waits start over.
      const times = !tall ? 0 : same && (!stopped || nothingAsked) ? before.times + 1 : 1;
      const sure = !tall || (asked !== null && (tall.drawn || times >= SURE_AFTER));
      const shown = still(agent, low);
      const reading: Reading = { screen: shown, mark: pane.since, asked, sure, times, at: this.now(), polled: { screen: shown, since: this.now() }, wanted: this.now() };
      this.readings.set(key, reading);
      // One that gives the same question leaves that time to the next poll: a program slow to draw itself
      // would otherwise pass, each time, for one that asked something else.
      if (tall && !same) made = reading;
      return asked;
    });
    // Not waited for: the question is read, and the window is back.
    if (made) void this.lookBack(host, exec, pane.id, made);
    return menu;
  }

  /**
   * Gives a reading when its window had written last once it was back at its size and drawn, with no
   * poll to wait for: another question that is there by the next one is then told apart.
   */
  private async lookBack(host: string, exec: TmuxExec, pane: string, reading: Reading): Promise<void> {
    await this.windows.drawnBack(host, pane);
    reading.baseline = await exec.run(['display-message', '-p', '-t', pane, '#{window_activity}']).then(
      (out) => out.trim(),
      () => undefined,
    );
  }

  /**
   * What `asksNothing` says of a pane, looked at once for the devices that ask at once; undefined when
   * its screen could not be read, which says nothing about it.
   */
  asksNothing(host: string, exec: TmuxExec, pane: Pick<PaneInfo, 'id' | 'agent' | 'since'>): Promise<boolean | undefined> {
    const key = `${host} ${pane.id}`;
    const held = this.nothing.get(key);
    if (held && this.now() - held.at < FRESH_MS) return held.answer;
    const answer = asksNothing(exec, pane).catch(() => undefined);
    this.nothing.set(key, { at: this.now(), answer });
    return answer;
  }

  /** After something was typed into the pane: what it showed is old. */
  forget(host: string, pane: string): void {
    this.entries.delete(`${host} ${pane}`);
    this.nothing.delete(`${host} ${pane}`);
    this.unread.delete(`${host} ${pane}`);
    this.readings.delete(`${host} ${pane}`);
  }
}
