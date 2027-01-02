import { createHash } from 'node:crypto';
import { agentOf, markedAgentOf, type AgentPages, type AgentProvider, type FieldContent, type KeyStep, type PageScreen } from '../../shared/agents.js';
import { pasteSafe } from '../../shared/agent-messages.js';
import { bareLabel, rowsAbove, unblanked, type ChoicePrompt } from '../../shared/choices.js';
import type { PaneInfo, TaskPageAnswer, TaskPageUnanswered, TaskQuestion, TaskQuestionPages } from '../../shared/types.js';
import { BoardError } from './board.js';
import type { TmuxExec } from './exec.js';
import { redraw } from './host-permission.js';
import { pasteIntoPane } from './paste.js';
import { locate, readList, shownPages, type Question, type QuestionList } from './question-pages.js';
import { screenOf, type Room, type TallWindows } from './tall-window.js';

// What the hub types to answer the menu of an agent, for the notification's buttons
// (notifications.ts) and the «Agentes» board. A free answer goes step by step: nothing is typed,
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
export const COPY_MODE = 'El agente está en modo copia: no puede recibirlo ahora';
const GONE = 'La pregunta ya no está';
const CUT = 'La pregunta no cabe en la pantalla del agente, abierto en una terminal: contéstala allí';
const FAILED = 'No se ha podido dar la respuesta: revisa el agente';
const DRAFT = 'Hay algo escrito en el campo de respuesta del agente';
const FIELD_OPEN = 'El campo de respuesta está abierto en el agente: contesta allí';
const NO_TEXT = 'Esa pregunta no admite otra respuesta';
const EMPTY = 'Marca alguna opción o escribe una respuesta';
/**
 * What a page nobody answered gets when it cannot go without one: the last one of an agent with no way to
 * send the others without it, or a second one where a lone answer would reach the model without its question.
 */
const NO_ANSWER = '(sin contestar)';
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

/** What a screen of a pane asks: its menu, and the questions asked at once when it shows one of them. One of the two is there. */
interface Seen {
  asked: Asked | null;
  pages: TaskQuestionPages | null;
}

/**
 * What ties an answer to its menu: its text can be longer than a push takes. The time the agent counts
 * down in it is left out, so it stays the same one while it waits.
 */
export function fingerprintOf({ agent, prompt }: Asked): string {
  return createHash('sha256').update(agent.countdown?.without(prompt.identity) ?? prompt.identity).digest('hex');
}

/** The menu of a screen, as its agent draws it, or null. */
function menuOf(agent: AgentProvider, screen: string): Asked | null {
  const prompt = agent.parseChoices(screen);
  return prompt && { agent, prompt };
}

/** What a screen asks, `published` being the value of the pane's option of questions asked at once, or null. */
function seenOn(agent: AgentProvider, screen: string, published: string): Seen | null {
  const asked = menuOf(agent, screen);
  const pages = published ? shownPages(agent, screen, published) : null;
  return asked || pages ? { asked, pages } : null;
}

/** What tells what a screen asks from what another one does. */
const tellsApart = (seen: Seen | null | undefined) => seen && `${seen.asked && fingerprintOf(seen.asked)} ${seen.pages && `${seen.pages.fingerprint} ${seen.pages.at}`}`;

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

/** The rows of a screen: no styles, no trailing blanks. */
const textOf = (screen: string) => screen.replace(ANSI, '').split('\n').map((row) => row.trimEnd()).join('\n').trimEnd();

/** A screen as it is compared to know whether its pane still shows the same: its text, less what moves by itself. */
function still(agent: AgentProvider, screen: string): string {
  const rows = textOf(screen);
  return agent.steady?.(rows) ?? rows;
}

/** What a kept reading asks, with the time left as the screen of its pane says it now: that changes without another reading. */
function asOf(seen: Seen | null, screen: string): Seen | null {
  const asked = seen?.asked;
  if (!asked?.agent.countdown) return seen;
  const identity = asked.agent.countdown.update(asked.prompt.identity, textOf(screen));
  return { ...seen!, asked: { ...asked, prompt: { ...asked.prompt, identity } } };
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
    /** Reads the menu being answered off a screen. */
    private readonly menu: (screen: string) => ChoicePrompt | null = (screen) => agent.parseChoices(screen),
    /** The page being answered, for a refusal to name it. */
    private readonly page?: number,
  ) {}

  /** The screen with its styles, which tell a placeholder from a text, and a label from a description. */
  screen(): Promise<string> {
    return screenOf(this.exec, this.pane);
  }

  async keys(keys: readonly string[]): Promise<void> {
    if (keys.length) await this.exec.run(['send-keys', '-t', this.pane, ...keys]);
  }

  async field(): Promise<FieldContent | null> {
    return this.agent.freeAnswer?.read(await this.screen()) ?? null;
  }

  /** What `look` finds once it finds it; past the wait the answer is given up, with nothing else typed. */
  async until<T>(look: () => Promise<T | null>): Promise<T> {
    const end = Date.now() + this.timing.limit;
    for (;;) {
      const found = await look();
      if (found !== null) return found;
      if (Date.now() >= end) throw new BoardError(FAILED, 502);
      await new Promise((r) => setTimeout(r, this.timing.step));
    }
  }

  /** The same question, ticks aside, once its screen shows what `done` asks. */
  shows(asked: ChoicePrompt, done: (now: ChoicePrompt) => boolean): Promise<ChoicePrompt> {
    return this.until(async () => {
      const now = this.menu(await this.screen());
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

  /** The question's field, once it is open with what `ready` asks. */
  async open(prompt: ChoicePrompt, ready: (field: FieldContent) => boolean = () => true): Promise<FieldContent> {
    if (!(await this.field())) await this.keys(this.agent.freeAnswer!.reach(prompt));
    return this.until(async () => {
      const field = await this.field();
      return field && ready(field) ? field : null;
    });
  }

  /** Takes the «(sin contestar)» given in its row off a question with several answers. Its field holding anything else is left. */
  async untickNoAnswer(prompt: ChoicePrompt): Promise<ChoicePrompt> {
    if (!whole(await this.open(prompt), NO_ANSWER)) throw new BoardError(DRAFT, 409, this.page);
    await this.run(this.agent.multipleAnswer!.untickGiven!);
    return this.shows(prompt, (now) => !now.freeRow?.checked);
  }

  /**
   * Writes `text` in the question's field and submits it, once the field shows it. A field with another
   * text in it is left as it is; so is one that already holds it, unless it is that of a page (`typed`),
   * which submits it. In a page, «(sin contestar)» gives way to any other text.
   */
  async write(prompt: ChoicePrompt, text: string, typed?: PageTexts): Promise<void> {
    let content = await this.open(prompt);
    const empty = typed && this.agent.freeAnswer!.empty;
    if (empty && text !== NO_ANSWER && whole(content, NO_ANSWER)) {
      await this.keys(empty);
      content = await this.until(async () => {
        const field = await this.field();
        return field?.text === '' ? field : null;
      });
    }
    if (content.text !== '' && !(typed && holdsTyped(content, text, typed))) throw new BoardError(DRAFT, 409, this.page);
    if (content.text === '') {
      await pasteIntoPane(this.exec, this.pane, text, { submit: false });
      typed?.add(text);
      await this.until(async () => (holds(await this.field(), text) ? true : null));
    }
    await this.run(this.agent.freeAnswer!.submit(prompt));
  }
}

function sameQuestion(a: ChoicePrompt, b: ChoicePrompt): boolean {
  return a.question === b.question && a.choices.length === b.choices.length && a.choices.every((c, i) => c.key === b.choices[i]!.key && bareLabel(c) === bareLabel(b.choices[i]!));
}

/** Whether a field shows `text`: whole, its end, or the number of lines of a paste the agent folds. */
function holds(field: FieldContent | null, text: string): boolean {
  if (!field) return false;
  if (field.pastedLines !== undefined) return field.pastedLines === text.split('\n').length;
  const shown = unblanked(field.text);
  return shown !== '' && unblanked(text).endsWith(shown);
}

/** Whether a field shows all of `text`, not only its end nor the number of lines of a folded paste. */
function whole(field: FieldContent, text: string): boolean {
  return field.pastedLines === undefined && unblanked(field.text) === unblanked(text);
}

/**
 * Whether a field that had something written holds `text`. One that does not show the whole of it cannot
 * tell it from a text of the owner's: it counts when what it shows agrees and the hub typed that text there.
 */
function holdsTyped(field: FieldContent, text: string, typed: PageTexts): boolean {
  return whole(field, text) || (typed.has(text) && holds(field, text));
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
  if (!asked || fingerprintOf(asked) !== answer.fingerprint) throw new BoardError(GONE, 409);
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

/** What a request says of a page: its answer, that it goes without one, or that the window's is taken. */
type PageSent = TaskPageAnswer | TaskPageUnanswered | null;

/** The answer of a page, its text cleaned. */
interface Given {
  options: Set<string>;
  text: string;
}

/** The answers as the questions take them, or a BoardError. */
function givenAnswers(questions: Question[], answers: PageSent[]): (Given | TaskPageUnanswered | null)[] {
  if (answers.length !== questions.length) throw new BoardError(BAD, 400);
  return answers.map((answer, i) => {
    if (!answer) return null;
    if ('unanswered' in answer) return answer;
    const { options: offered, multiple } = questions[i]!;
    const options = new Set(answer.options);
    const text = pasteSafe(answer.text ?? '').trim();
    if ([...options].some((key) => !offered.some((_, at) => key === String(at + 1)))) throw new BoardError(BAD, 400);
    if (!text && !options.size) throw new BoardError(EMPTY, 400);
    if (!multiple && options.size + (text ? 1 : 0) !== 1) throw new BoardError(BAD, 400);
    return { options, text };
  });
}

/** The row of a menu its cursor is on, the one to answer in being the last. */
const cursorOf = (prompt: ChoicePrompt) => (prompt.freeRow?.selected ? prompt.choices.length : prompt.choices.findIndex((c) => c.selected));

/**
 * The questions asked at once, as they are answered one after another: each page is seen before its
 * keys, and the keys that send them all go only once every other one has been seen with its answer.
 */
class PageRun {
  private readonly pages: AgentPages;

  constructor(
    private readonly exec: TmuxExec,
    private readonly pane: string,
    private readonly agent: AgentProvider,
    private readonly list: QuestionList,
    private readonly timing: Timing,
    private readonly typed: TypedTexts,
  ) {
    this.pages = agent.pages!;
  }

  private typedIn(i: number): PageTexts {
    const { fingerprint } = this.list;
    return { add: (text) => this.typed.add(fingerprint, i, text), has: (text) => this.typed.has(fingerprint, i, text) };
  }

  /** What types into the page of question `i`, whose options tell its menu. */
  private typing(i: number): Typing {
    const options = this.list.questions[i]?.options ?? [];
    return new Typing(this.exec, this.pane, this.agent, this.timing, (screen) => this.pages.read(screen, options)?.prompt ?? null, i);
  }

  /** The page of question `i`, once the screen shows it and it is as `ready` asks. */
  private sees(i: number, ready: (page: PageScreen) => boolean = () => true): Promise<PageScreen> {
    const typing = this.typing(i);
    return typing.until(async () => {
      const found = locate(this.agent, await typing.screen(), this.list);
      return found?.at === i && found.page && ready(found.page) ? found.page : null;
    });
  }

  /** The step that confirms them all, once the screen shows it. */
  private seesConfirm(): Promise<string> {
    const typing = this.typing(this.list.questions.length);
    return typing.until(async () => {
      const screen = await typing.screen();
      return locate(this.agent, screen, this.list)?.at === this.list.questions.length ? screen : null;
    });
  }

  /**
   * Takes a page out of its text field, where neither the keys of the pages nor those of its options
   * work. A field that closing discards is only closed with nothing in it the owner would lose: what is
   * given already, or the `text` about to be.
   */
  private async leave(i: number, page: PageScreen, text = ''): Promise<PageScreen> {
    const typing = this.typing(i);
    const close = this.pages.closeField;
    const field = close ? await typing.field() : null;
    if (field) {
      const row = page.rows[this.list.questions[i]!.options.length];
      const given = row?.marked ? row.label.replace(/^✓ /, '') : '';
      if (field.text && !whole(field, given) && !holdsTyped(field, text, this.typedIn(i))) throw new BoardError(DRAFT, 409, i);
      await typing.keys([close!]);
      await typing.until(async () => ((await typing.field()) ? null : true));
    } else if (page.prompt) await typing.leaveField(page.prompt);
    else return page;
    return this.sees(i);
  }

  /**
   * Looks for the row of a page that shows the mark of its answer: -1 for the text of its box, null when it
   * has none. The look may move the cursor, so it hands back the page as it leaves it, to go on from.
   * `optional`: the send can do without it, so it is not taken (`unseen`) where the cursor, once moved, could
   * leave the page unreadable.
   */
  private async answered(i: number, page: PageScreen, optional: boolean): Promise<{ page: PageScreen; row: number | null; unseen?: true }> {
    const marked = (now: PageScreen) => now.rows.findIndex((r) => r.marked);
    if (!page.prompt) return { page, row: page.field?.text ? -1 : null };
    if (marked(page) >= 0) return { page, row: marked(page) };
    if (!this.pages.hidesCursorMark) return { page, row: null };
    // A box that fills the pane may be read only from its first option, and from a single option the arrow
    // goes to the row to answer in, whose field takes rows from the box. Finding it out by a wait that runs
    // out would be too late: the question may be gone by then, and no key can put the cursor back.
    if (optional && (page.fillsPane || page.prompt.choices.length === 1)) return { page, row: null, unseen: true };
    // No mark shows under the cursor: it is taken off its field, moved one row and put back.
    const typing = this.typing(i);
    const off = await this.leave(i, page);
    if (marked(off) >= 0) return { page: off, row: marked(off) };
    const at = cursorOf(off.prompt!);
    const [step, undo] = at > 0 ? ['Up', 'Down'] : ['Down', 'Up'];
    await typing.keys([step!]);
    const moved = await this.sees(i, (now) => !!now.prompt && cursorOf(now.prompt) !== at);
    await typing.keys([undo!]);
    const back = await this.sees(i, (now) => !!now.prompt && cursorOf(now.prompt) === at);
    return { page: back, row: marked(moved) >= 0 ? marked(moved) : null };
  }

  /** Gives the last page what it already has, for its keys to send them all. */
  private async again(i: number, { page, row }: { page: PageScreen; row: number }): Promise<void> {
    const { options, multiple } = this.list.questions[i]!;
    const typing = this.typing(i);
    if (!page.prompt) return typing.keys(this.pages.text!.submit);
    if (multiple) return typing.run(this.agent.multipleAnswer!.submit(await typing.leaveField(page.prompt)));
    if (row < options.length) return this.choose(i, await this.leave(i, page), String(row + 1));
    const field = await typing.open(page.prompt, (field) => field.text !== '');
    // Over «(sin contestar)» something half written may be, out of sight until now: Enter would give it.
    if (page.given === NO_ANSWER && !whole(field, NO_ANSWER)) throw new BoardError(DRAFT, 409, i);
    await typing.run(this.agent.freeAnswer!.submit(page.prompt));
  }

  /** Chooses the one answer of a page off its menu. */
  private choose(i: number, page: PageScreen, key: string): Promise<void> {
    return this.typing(i).keys(this.agent.answerKeys?.(page.prompt!, key) ?? [key]);
  }

  /** Gives a page the answer the owner sent for it. */
  private async give(i: number, shown: PageScreen, { options, text }: Given): Promise<void> {
    // Said before any key of the page: what would go to a row the hub does not know could be anything.
    if (text && shown.prompt && !shown.writeIn) throw new BoardError(NO_TEXT, 409, i);
    const page = await this.leave(i, shown, text);
    if (!page.prompt) return this.fill(i, page, text);
    const question = this.list.questions[i]!;
    if (!question.multiple) return text ? this.typing(i).write(page.prompt, text, this.typedIn(i)) : this.choose(i, page, [...options][0]!);

    const typing = this.typing(i);
    const multiple = this.agent.multipleAnswer!;
    const written = page.rows[question.options.length];
    let prompt = page.prompt;
    // Ticked in the window and not among the answers: where the tick cannot be taken off, it would go with them.
    if (!text && written?.marked) {
      if (page.given === NO_ANSWER && multiple.untickGiven) prompt = await typing.untickNoAnswer(prompt);
      else if (!multiple.dropDraft) throw new BoardError(DRAFT, 409, i);
    }
    prompt = await typing.tick(prompt, options);
    if (text) {
      // Its text already in the row and unticked, where Enter would tick it and go no further.
      const row = prompt.freeRow;
      if (multiple.dropDraft && row?.checked === false && written && whole({ text: written.label }, text)) {
        await typing.keys(multiple.toggle(prompt, row.key));
        prompt = await typing.shows(prompt, (now) => !!now.freeRow?.checked);
      }
      return typing.write(prompt, text, this.typedIn(i));
    }
    await typing.run(multiple.submit(await typing.dropDraft(await typing.leaveField(prompt))));
  }

  /** Empties the field of a page with no options that holds, whole, the text the agent proposed or «(sin contestar)», and no other. */
  private async empty(i: number, field: FieldContent): Promise<PageScreen> {
    const proposed = this.list.questions[i]!.default?.[0];
    if (!whole(field, NO_ANSWER) && !(proposed && whole(field, proposed))) throw new BoardError(DRAFT, 409, i);
    await this.typing(i).keys(this.pages.text!.empty);
    return this.sees(i, (now) => now.field?.text === '');
  }

  /** Gives a page with no options its text, over one that `empty` takes out and no other. */
  private async fill(i: number, page: PageScreen, text: string): Promise<void> {
    const typing = this.typing(i);
    const keys = this.pages.text!;
    const typed = this.typedIn(i);
    let field = page.field!;
    if (field.text && !holdsTyped(field, text, typed)) field = (await this.empty(i, field)).field!;
    if (!field.text) {
      await pasteIntoPane(this.exec, this.pane, text, { submit: false });
      typed.add(text);
      await this.sees(i, (now) => holds(now.field ?? null, text));
    }
    await typing.keys(keys.submit);
  }

  /**
   * Passes over a page the board gives no answer: the window's stays, and with none there it goes without
   * one if it was sent so. `alone`: no second answer is known, so what the page holds is looked at even on
   * the way. `names`: with nothing there, it gets «(sin contestar)» if it can be written in. Says whether
   * it keeps an answer of the window, or may, not having been looked at.
   */
  private async pass(i: number, shown: PageScreen, unanswered: TaskPageUnanswered | null, sends: boolean, alone: boolean, names: boolean): Promise<boolean> {
    const clear = unanswered?.unanswered === 'clear';
    let page = clear ? await this.clear(i, shown) : shown;
    // A page passed over on the way needs no look otherwise: whatever it holds stays. Nor does a cleared
    // one, which keeps nothing but a «(sin contestar)» given there.
    const look = (!clear || givenNoAnswer(page)) && (sends || !unanswered || alone) ? await this.answered(i, page, !!unanswered && !sends) : null;
    page = look?.page ?? page;
    const found = look && look.row !== null ? { page, row: look.row } : null;
    if (!found && !unanswered) throw unansweredPage(i);
    if (!found && !look?.unseen && names) {
      const unnamed = await this.name(i, page);
      if (!unnamed) return false;
      page = unnamed;
    }
    if (!sends) {
      await this.leave(i, page);
      await this.typing(i).keys([this.pages.forward]);
    } else if (found) await this.again(i, found);
    else await this.sendWithout(i, page);
    return !!found || !!look?.unseen;
  }

  /**
   * Gives a page with no answer «(sin contestar)», so that the model gets the question of a lone
   * answer: null once it has it. Where it cannot be written in, the page to go on with.
   */
  private async name(i: number, page: PageScreen): Promise<PageScreen | null> {
    if (!page.prompt) {
      await this.fill(i, page, NO_ANSWER);
      return null;
    }
    if (!page.writeIn) return page;
    const typing = this.typing(i);
    const typed = this.typedIn(i);
    // Something half written in the field does not show with the cursor off its row: it is opened to see.
    const field = await typing.open(page.prompt);
    if (!field.text || holdsTyped(field, NO_ANSWER, typed)) {
      await typing.write(page.prompt, NO_ANSWER, typed);
      return null;
    }
    // Something half written: a low pane does not show the page with its field open, so the cursor is
    // taken off before it is seen.
    await typing.keys(this.agent.freeAnswer!.leave!(page.prompt));
    return this.sees(i, (now) => !!now.prompt?.choices[0]?.selected);
  }

  /**
   * Takes off a page what its window holds of the answer the owner took off on the board: its ticks, or
   * the text proposed there. A «(sin contestar)» stays: it says what the board does.
   */
  private async clear(i: number, shown: PageScreen): Promise<PageScreen> {
    if (!shown.prompt) return shown.field!.text && !givenNoAnswer(shown) ? this.empty(i, shown.field!) : shown;
    const { options, multiple } = this.list.questions[i]!;
    const page = await this.leave(i, shown);
    // A text of the window, unless it is one that can be left out by unticking it.
    if (page.rows[options.length]?.marked && !givenNoAnswer(page) && !(multiple && this.agent.multipleAnswer!.dropDraft)) throw new BoardError(DRAFT, 409, i);
    if (!multiple) return page;
    const typing = this.typing(i);
    await typing.dropDraft(await typing.leaveField(await typing.tick(page.prompt!, new Set())));
    return this.sees(i);
  }

  /**
   * Sends the others from a last page with no answer, in an agent with no step that confirms them: with
   * the keys of `skip`, or with «(sin contestar)» where none gives nothing. A page that gets it to name a
   * lone answer is given it as an answer (`pass`) and never comes here.
   */
  private async sendWithout(i: number, shown: PageScreen): Promise<void> {
    const keys = this.pages.skip!(shown, this.list.questions[i]!.multiple);
    if (!keys && !shown.writeIn) throw new BoardError(`La pregunta ${i + 1} hay que contestarla: no se puede enviar sin respuesta`, 409, i);
    const page = await this.leave(i, shown);
    if (keys) return this.typing(i).keys(keys);
    await this.typing(i).write(page.prompt!, NO_ANSWER, this.typedIn(i));
  }

  /** Submits them on the step that lists them, once it says that only those sent without an answer have none. */
  private async confirm(answers: (Given | TaskPageUnanswered | null)[]): Promise<void> {
    const screen = await this.seesConfirm();
    const unanswered = this.pages.confirm!(screen, this.list.questions)!.findIndex((answered, i) => !answered && !(answers[i] && 'unanswered' in answers[i]));
    if (unanswered >= 0) throw unansweredPage(unanswered);
    // Its first option is «Submit answers».
    await pickChoice(this.exec, this.pane, { agent: this.agent, prompt: this.agent.parseChoices(screen)! }, '1', this.timing);
  }

  /** Answers them all from the page `at` the screen shows, or from the step that confirms them. */
  async run(at: number, answers: (Given | TaskPageUnanswered | null)[]): Promise<void> {
    const { length } = answers;
    for (let i = at; i > 0; i--) {
      if (i === length) await this.seesConfirm();
      else {
        const answer = answers[i];
        await this.leave(i, await this.sees(i), answer && 'text' in answer ? answer.text : undefined);
      }
      await this.typing(i).keys([this.pages.back]);
    }
    // Whether the board's only answer would reach the model without its question, until a page passed over
    // shows another one. The one that then names it is the last that can: what the window holds is known there.
    let alone = !!this.pages.loneAnswerUnnamed && answers.filter((a) => !a || !('unanswered' in a)).length === 1;
    const last = answers[length - 1];
    const naming = last && 'unanswered' in last ? length - 1 : length - 2;
    for (let i = 0; i < length; i++) {
      const page = await this.sees(i);
      const answer = answers[i];
      // With no step to confirm them, the keys of the last page send them.
      const sends = i === length - 1 && !this.pages.confirm;
      if (answer && 'options' in answer) await this.give(i, page, answer);
      // A null page is among the board's answers already.
      else if ((await this.pass(i, page, answer ?? null, sends, alone, alone && i === naming)) && answer) alone = false;
    }
    if (this.pages.confirm) await this.confirm(answers);
  }
}

/** Whether a page's window holds «(sin contestar)», in its text box or given in its row. */
const givenNoAnswer = (page: PageScreen) => (page.prompt ? page.given === NO_ANSWER : whole(page.field!, NO_ANSWER));

/** A page neither the board nor the window has an answer for, by its place from 0: it can be sent so. */
const unansweredPage = (page: number) => new BoardError(`La pregunta ${page + 1} no tiene respuesta. Contéstala, o pulsa «Enviar» otra vez para enviarla así`, 409, page, true);

/**
 * The texts the hub typed in the pages of the last list of one pane, as hashes: what tells a field that
 * does not show the whole of its text from one of the owner's.
 */
export class TypedTexts {
  private list = '';
  private readonly pages = new Map<number, string>();

  add(list: string, page: number, text: string): void {
    if (list !== this.list) this.pages.clear();
    this.list = list;
    this.pages.set(page, hashOf(text));
  }

  has(list: string, page: number, text: string): boolean {
    return list === this.list && this.pages.get(page) === hashOf(text);
  }
}

const hashOf = (text: string) => createHash('sha256').update(text).digest('hex');

/** What the hub typed in one page. */
interface PageTexts {
  add(text: string): void;
  has(text: string): boolean;
}

/**
 * Answers the questions a pane's agent asks at once, if they are still those the owner saw
 * (`fingerprint`), from whichever page the window shows. A page whose answer is null keeps the one it
 * was given in the window; with none there, a BoardError names it and nothing is sent. One sent as
 * unanswered goes so, its window's answer kept or taken off as it says; one of them may get
 * «(sin contestar)» (`NO_ANSWER`). `room`: as in `answerQuestion`.
 */
export async function answerPages(
  exec: TmuxExec,
  pane: Pick<PaneInfo, 'id' | 'agent' | 'agentMark' | 'state' | 'inMode'>,
  { fingerprint, answers }: { fingerprint: string; answers: PageSent[] },
  typed: TypedTexts,
  timing: Timing = TIMING,
  room: Room = 'own',
): Promise<void> {
  if (pane.inMode) throw new BoardError(COPY_MODE, 409);
  const agent = markedAgentOf(pane);
  if (!agent?.pages) throw new BoardError(GONE, 409);
  const [screen, , published] = await screenAndWritten(exec, pane.id);
  const list = readList(published, agent);
  const found = list?.fingerprint === fingerprint ? locate(agent, screen, list) : null;
  if (!found) await refuseCut(exec, pane, room);
  if (!list || !found) throw new BoardError(GONE, 409);
  await new PageRun(exec, pane.id, agent, list, timing, typed).run(found.at, givenAnswers(list.questions, answers));
}

/** A row that is only the rules of a box. */
const RULES = /^[\s─━╌┄╭╮╰╯├┤|]*$/;

/** What a permission asks to do: all its box says over the options. */
function permissionText(prompt: ChoicePrompt): string {
  const rows = rowsAbove(prompt).map((row) => (RULES.test(row) ? '' : row));
  const margin = Math.min(...rows.filter(Boolean).map((row) => row.length - row.trimStart().length));
  return rows
    .map((row) => row.slice(margin))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** A question's text, whole when it wraps: the rows of its paragraph, over the options. */
function questionText(prompt: ChoicePrompt): string {
  const rows = rowsAbove(prompt).map((row) => row.trim());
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
    fingerprint: fingerprintOf({ agent, prompt }),
    kind: question ? 'question' : 'permission',
    text: !question ? permissionText(prompt) : prompt.arrows ? (prompt.question ?? '') : questionText(prompt),
    options: prompt.choices.map((c) => ({ key: c.key, label: bareLabel(c), ...(c.checked === undefined ? {} : { checked: c.checked }) })),
    multiple: !!prompt.multiple,
    freeText: !!(agent.freeAnswer && prompt.freeRow),
  };
}

/** What the board shows of a pane: its menu, with the pages when there are some. */
function boardQuestion({ asked, pages }: Seen, pane: Pick<PaneInfo, 'state'>): Omit<TaskQuestion, 'pane'> {
  if (asked) {
    const question = taskQuestion(asked, pane);
    // The step that confirms them is a menu like a permission's.
    return pages ? { ...question, kind: 'question', pages } : question;
  }
  // A page with no options is no menu: the question is made from the list.
  const { text, options, multiple, freeText } = pages!.pages[pages!.at]!;
  return { fingerprint: pages!.fingerprint, kind: 'question', text, options, multiple, freeText, pages: pages! };
}

/** The last reading of a pane's menu. */
interface Reading {
  /** The screen the pane showed at its own size then, and its mark. */
  screen: string;
  /** The value its option of questions asked at once had. */
  published: string;
  mark: number | undefined;
  asked: Seen | null;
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
 * The screen of a pane, when its window last wrote and the value of its option of questions asked at
 * once, in one tmux command. That time is by the clock of the pane's machine, so it only tells that it
 * is another one; empty when tmux does not give it.
 */
async function screenAndWritten(exec: TmuxExec, pane: string): Promise<[screen: string, written: string, published: string]> {
  const out = await exec.run(['display-message', '-p', '-t', pane, '#{window_activity} #{@agent_questions}', ';', 'capture-pane', '-p', '-e', '-J', '-t', pane]);
  const end = out.indexOf('\n');
  const [written = '', ...published] = out.slice(0, end).split(' ');
  return [out.slice(end + 1), written, published.join(' ')];
}

/** The questions of the panes, read while some board shows them: one capture for the devices that ask at once. */
export class QuestionReader {
  private readonly entries = new Map<string, { at: number; done: boolean; question: Promise<Omit<TaskQuestion, 'pane'> | null | undefined> }>();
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
    // One still running is shared however old: on a loaded machine the others ask long after it began.
    if (held && (!held.done || this.now() - held.at < FRESH_MS)) return held.question;
    const question: Promise<Omit<TaskQuestion, 'pane'> | null | undefined> = this.menu(host, exec, pane)
      .then(
        (seen) => seen && boardQuestion(seen, pane),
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
    const entry = { at: this.now(), done: false, question };
    this.entries.set(key, entry);
    void question.then(() => (entry.done = true));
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
  private async menu(host: string, exec: TmuxExec, pane: Pick<PaneInfo, 'id' | 'agent' | 'agentMark' | 'state' | 'since'>): Promise<Seen | null> {
    const key = `${host} ${pane.id}`;
    const kept = this.readings.get(key);
    if (kept && this.now() - kept.wanted > UNWATCHED_MS) this.readings.delete(key);
    else if (kept) kept.wanted = this.now();
    const agent = markedAgentOf(pane);
    if (!agent) return null;
    // While a window is tall, and a moment after, the screen is not the one of the pane's own size.
    const held = this.windows.holds(host, pane.id);
    const [screen, written, published] = await screenAndWritten(exec, pane.id);
    const own = !held && !this.windows.holds(host, pane.id);
    const last = this.readings.get(key);
    const before = last?.mark === pane.since ? last : undefined;
    // Its input box and no menu: nothing is asked, so nothing is cut, and what it asks next is read anew.
    if (own && !seenOn(agent, screen, published) && agent.readBox(screen) !== null) {
      this.readings.delete(key);
      return null;
    }
    /** Whether the screen moved after a reading with no question, and has stopped. */
    let stopped = false;
    if (before) {
      if (!own) return asOf(before.asked, screen);
      const now = still(agent, screen);
      const changed = before.screen !== now || before.published !== published;
      if (before.written?.at !== written) before.written = { at: written, since: this.now() };
      if (before.baseline === undefined) before.baseline = written;
      // A low pane can show the same rows for another question: its window wrote, and has stopped.
      const wrote = !!before.asked && !changed && written !== before.baseline && this.now() - before.written.since >= FRESH_MS;
      if (!changed && !wrote && before.sure) return asOf(before.asked, screen);
      if (before.polled.screen !== now) before.polled = { screen: now, since: this.now() };
      // Not a look right after another, as two devices give: a command at work has not moved yet then.
      stopped = !before.asked && changed && this.now() - before.polled.since >= FRESH_MS;
      // A change is looked into at once the first time.
      if (!stopped && this.now() - before.at < retryAfter(changed || wrote ? before.times - 1 : before.times)) return asOf(before.asked, screen);
    }
    /** The reading kept of a window made tall. */
    let made: Reading | undefined;
    const menu = await this.windows.hold(host, exec, pane.id, async (room, tall) => {
      const drawn = tall ? await screenOf(exec, pane.id) : null;
      const read = drawn === null ? null : seenOn(agent, drawn, published);
      // A terminal may have come to the window while it was read.
      const roomAfter = tall ? await tall.room() : room;
      const low = tall?.low ?? (own ? screen : undefined);
      const asked = roomAfter === 'tall' ? read : seenOn(agent, low ?? screen, published);
      // A terminal that goes leaves the window as low as it was: it is then made tall.
      if ((roomAfter !== 'tall' && roomAfter !== 'own') || low === undefined) {
        this.readings.delete(key);
        return asked;
      }
      const same = before && tellsApart(before.asked) === tellsApart(asked);
      // With its input box and no menu, in a tall window it drew, the agent asks nothing for sure.
      const nothingAsked = !!tall?.drawn && drawn !== null && !read && agent.readBox(drawn) !== null;
      // Otherwise what stopped moving may be a question not read yet: its waits start over.
      const times = !tall ? 0 : same && (!stopped || nothingAsked) ? before.times + 1 : 1;
      const sure = !tall || (asked !== null && (tall.drawn || times >= SURE_AFTER));
      const shown = still(agent, low);
      const reading: Reading = { screen: shown, published, mark: pane.since, asked, sure, times, at: this.now(), polled: { screen: shown, since: this.now() }, wanted: this.now() };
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
