// The conversation of two agents on the «Agentes» board (spec board-agent-messages): pressing one of
// their messages opens what they wrote to each other, over the board and over the task's detail.

import type { Locator, Page } from '@playwright/test';
import { senderName } from '../../shared/agent-messages';
import type { AgentMessage } from '../../shared/types';
import { openBoard } from './board-fleet';
import { expect, test, type Fleet, type Panel } from './panel';
import { accepted, carrying, mail, message, shop, writing } from './shop-fleet';

const cardOf = (page: Page, id: string) => page.locator(`.tb-card[data-task="${id}"]`);
const received = (page: Page, id: string) => cardOf(page, id).locator(':scope > button.tb-msg');
const hit = (page: Page, id: string) => cardOf(page, id).locator(':scope > .tb-card-hit');
const conversation = (page: Page, of = 'tests') => page.getByRole('dialog', { name: new RegExp(`^Conversaci(ón|ones) de ${of}$`) });
const rows = (of: Locator) => of.locator('.tb-talk-row');
const list = (of: Locator) => of.locator('.tb-talk-list');
const close = (of: Locator) => of.getByRole('button', { name: 'Cerrar la conversación' });
const decisions = (of: Locator) => of.locator('.agent-btns .btn');
const others = (of: Locator) => of.getByRole('navigation', { name: 'Con quién' }).getByRole('button');
const scrolled = (of: Locator) => list(of).evaluate((el) => el.scrollTop);

/** A message delivered: the higher its id, the later it was sent. */
function said(fleet: Fleet, id: number, from: string, to: string, text: string, more: Partial<AgentMessage> = {}): AgentMessage {
  const at = Date.now() - (60 - id) * 60_000;
  return message(fleet, id, from, to, { text, at, status: 'delivered', decidedAt: at, endedAt: at, ...more });
}

/** A text of `n` paragraphs. */
const paragraphs = (n: number, about = 'El carro suma bien') => Array.from({ length: n }, (_, i) => `${about}, punto ${i + 1}.`).join('\n\n');

/** A text of about 6,000 characters. */
const HUGE = paragraphs(120, 'Los avisos del pago llegan dos veces');

/** A phone shows one column at a time: the one of «tests», «En reposo», is brought into view. */
async function toRest(page: Page): Promise<void> {
  if (page.viewportSize()!.width < 900) await page.getByRole('tab', { name: /^En reposo/ }).click();
}

/** The board of the shop with the message «tests» received last on its card, and what the hub answers for its conversation. */
async function opened(panel: Panel, page: Page, messages: (fleet: Fleet) => AgentMessage[], fleet = shop()): Promise<Fleet & ReturnType<typeof shop>> {
  const shown = carrying(fleet, mail(fleet, 4, 'checkout', 'tests'));
  panel.talks.tests = messages(shown);
  await openBoard(panel, page, shown);
  await toRest(page);
  await received(page, 'tests').click();
  return shown;
}

const four = (fleet: Fleet) => [
  said(fleet, 1, 'checkout', 'tests', '¿Me pasas **las pruebas** del carro?'),
  said(fleet, 2, 'tests', 'checkout', `Ahí van.\n\n${paragraphs(8)}`, { replyTo: 1 }),
  said(fleet, 3, 'checkout', 'tests', `Gracias. ![la captura](https://shop.test/c.png)\n\n${paragraphs(8)}`),
  said(fleet, 4, 'checkout', 'tests', 'Ya está todo en verde.'),
];

test.describe('a message opens whole', () => {
  test('from the card of the one that received it, and not the detail of the agent', async ({ panel, page }) => {
    await opened(panel, page, four);

    await expect(conversation(page)).toBeVisible();
    await expect(rows(conversation(page))).toHaveCount(4);
    await expect(page.locator('.tb-detail')).toHaveCount(0);
    expect(panel.read).toEqual(['tests']);
  });

  test('from the card of the one that waits for the owner to send it', async ({ panel, page }) => {
    const fleet = shop();
    const sent = message(fleet, 7, 'checkout', 'tests');
    panel.talks.checkout = [sent];
    await openBoard(panel, page, writing(fleet, sent));
    await cardOf(page, 'checkout').locator('.tb-msg-open').click();

    await expect(rows(conversation(page, 'checkout'))).toHaveCount(1);
    await expect(page.locator('.tb-detail')).toHaveCount(0);
  });
});

test.describe('the conversation', () => {
  test.use({ viewport: { width: 1200, height: 520 } });

  test('shows the oldest first, its own at the right and the other’s at the left, each with its mascot, window, time and Markdown', async ({ panel, page }) => {
    await opened(panel, page, four);
    const talk = conversation(page);

    await expect(rows(talk)).toContainText(['¿Me pasas', 'Ahí van.', 'Gracias.', 'Ya está todo en verde.']);
    const frame = (await list(talk).boundingBox())!;
    for (const [i, from] of ['checkout', 'tests', 'checkout', 'checkout'].entries()) {
      const row = rows(talk).nth(i);
      await expect(row.locator('.tb-talk-head b')).toHaveText(from);
      await expect(row.locator('.tb-talk-head')).toContainText(`hace ${60 - (i + 1)} min`);
      await expect(row.getByRole('img', { name: /Claude/ })).toHaveCount(1);
      const bubble = (await row.locator('.tb-talk-bubble').boundingBox())!;
      const left = bubble.x - frame.x;
      const right = frame.x + frame.width - bubble.x - bubble.width;
      expect(from === 'tests' ? right < left : left < right, `side of message ${i + 1}`).toBe(true);
    }
    await expect(rows(talk).first().locator('.markdown strong')).toHaveText('las pruebas');
    await expect(talk.locator('.markdown img')).toHaveCount(0);
    await expect(talk.getByRole('link', { name: 'la captura' })).toHaveCount(1);
  });

  test('opens with the last one in view', async ({ panel, page }) => {
    await opened(panel, page, four);
    const talk = conversation(page);

    await expect(rows(talk).last()).toBeInViewport({ ratio: 1 });
    await expect(rows(talk).first()).not.toBeInViewport();
  });

  test('opens at the start of a last one taller than the view', async ({ panel, page }) => {
    // The one that waits shows whole.
    const fleet = shop();
    const sent = said(fleet, 7, 'checkout', 'tests', paragraphs(20), { status: 'pending', decidedAt: undefined, endedAt: undefined });
    panel.talks.checkout = [said(fleet, 1, 'tests', 'checkout', paragraphs(10)), sent];
    await openBoard(panel, page, writing(fleet, sent));
    await cardOf(page, 'checkout').locator('.tb-msg-open').click();
    const talk = conversation(page, 'checkout');

    await expect(rows(talk).last()).toContainText('punto 20');
    await expect
      .poll(async () => (await rows(talk).last().boundingBox())!.y - (await list(talk).boundingBox())!.y)
      .toBeGreaterThanOrEqual(0);
    expect((await rows(talk).last().boundingBox())!.y - (await list(talk).boundingBox())!.y).toBeLessThan(40);
  });

  test('has no buttons to choose with only one other', async ({ panel, page }) => {
    await opened(panel, page, four);

    await expect(rows(conversation(page))).toHaveCount(4);
    await expect(conversation(page).getByRole('navigation')).toHaveCount(0);
  });

  test('has a button for each of several others, the latest first, with the one it was opened from chosen', async ({ panel, page }) => {
    await opened(panel, page, (fleet) => [said(fleet, 1, 'checkout', 'tests', 'Del carro'), said(fleet, 2, 'tests', 'docs', 'De la guía'), said(fleet, 3, 'docs', 'tests', 'Vista la guía')]);
    const talk = conversation(page);

    await expect(others(talk)).toHaveText(['docs', 'checkout']);
    await expect(others(talk).nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expect(others(talk).nth(0)).toHaveAttribute('aria-pressed', 'false');
    await expect(rows(talk)).toContainText(['Del carro']);

    await others(talk).nth(0).click();
    await expect(others(talk).nth(0)).toHaveAttribute('aria-pressed', 'true');
    await expect(rows(talk)).toContainText(['De la guía', 'Vista la guía']);
    await expect(rows(talk)).toHaveCount(2);
  });

  test('says what an answer answers only when it is not the one above', async ({ panel, page }) => {
    await opened(panel, page, (fleet) => [
      said(fleet, 1, 'checkout', 'tests', '**Primera** pregunta, la del carro'),
      said(fleet, 2, 'checkout', 'tests', 'Segunda pregunta'),
      said(fleet, 3, 'tests', 'checkout', 'A la primera: sí', { replyTo: 1 }),
      said(fleet, 4, 'checkout', 'tests', 'Vale', { replyTo: 3 }),
      // Of a launch, or of a message the hub no longer keeps.
      said(fleet, 5, 'tests', 'checkout', 'A otra cosa', { replyTo: 90 }),
    ]);
    const talk = conversation(page);

    await expect(rows(talk).nth(2).locator('.tb-talk-answers')).toHaveText('Responde a: Primera pregunta, la del carro');
    await expect(rows(talk)).toHaveCount(5);
    await expect(talk.locator('.tb-talk-answers')).toHaveCount(1);
  });

  test('cuts a long message, which «Ver entero» shows whole', async ({ panel, page }) => {
    await opened(panel, page, (fleet) => [said(fleet, 1, 'checkout', 'tests', HUGE), said(fleet, 2, 'tests', 'checkout', 'Visto')]);
    const long = rows(conversation(page)).first();
    const height = async () => (await long.boundingBox())!.height;

    const more = long.getByRole('button', { name: 'Ver entero' });
    await expect(more).toHaveAttribute('aria-expanded', 'false');
    expect(await height()).toBeLessThan(330);
    await more.click();
    expect(await height()).toBeGreaterThan(2000);
    const less = long.getByRole('button', { name: 'Ver menos' });
    await expect(less).toHaveAttribute('aria-expanded', 'true');
    await less.click();
    expect(await height()).toBeLessThan(330);
    await expect(rows(conversation(page)).last().getByRole('button')).toHaveCount(0);
  });

  test('shows whole the one that waits, with its decisions under the text', async ({ panel, page }) => {
    const fleet = shop();
    const sent = said(fleet, 7, 'checkout', 'tests', HUGE, { status: 'pending', decidedAt: undefined, endedAt: undefined });
    panel.talks.checkout = [sent];
    await openBoard(panel, page, writing(fleet, sent));
    await cardOf(page, 'checkout').locator('.tb-msg-open').click();
    const row = rows(conversation(page, 'checkout'));

    await expect(decisions(row)).toHaveText(['Aceptar', 'Rechazar', 'Permitir siempre']);
    await expect(row).toContainText('punto 120');
    await expect(row.getByRole('button', { name: 'Ver entero' })).toHaveCount(0);
    expect((await row.boundingBox())!.height).toBeGreaterThan(2000);
    const text = (await row.locator('.markdown').boundingBox())!;
    expect((await row.locator('.agent-btns').boundingBox())!.y).toBeGreaterThanOrEqual(text.y + text.height);

    await row.getByRole('button', { name: 'Aceptar' }).click();
    await expect.poll(() => panel.messages('agentDecide')).toEqual([{ t: 'agentDecide', id: 7, decision: 'accept' }]);
  });

  test('says under the one that waits that accepting it opens its window', async ({ panel, page }) => {
    const fleet = shop();
    const sent = message(fleet, 7, 'checkout', 'tests', { opens: 'again' });
    panel.talks.checkout = [sent];
    await openBoard(panel, page, writing(fleet, sent));
    await cardOf(page, 'checkout').locator('.tb-msg-open').click();
    const row = rows(conversation(page, 'checkout'));

    await expect(row).toContainText('Se cerró: se volverá a abrir al aceptar');
    await expect(decisions(row)).toHaveText(['Aceptar', 'Rechazar', 'Permitir a su equipo']);
  });

  test('says how the ones that did not get there ended, and why one accepted has not yet', async ({ panel, page }) => {
    const fleet = shop({ tests: 'question' });
    await opened(
      panel,
      page,
      (shown) => [
        said(shown, 1, 'checkout', 'tests', 'Uno', { status: 'rejected' }),
        said(shown, 2, 'checkout', 'tests', 'Dos', { status: 'expired', decidedAt: undefined, reason: 'Nadie lo aceptó en 24 horas' }),
        said(shown, 3, 'checkout', 'tests', 'Tres', { status: 'expired', reason: 'No se pudo entregar en 24 horas' }),
        said(shown, 4, 'checkout', 'tests', 'Cuatro', { status: 'failed', failure: 'several', reason: 'Hay más de un agente con ese nombre' }),
        said(shown, 5, 'checkout', 'tests', 'Cinco', { status: 'accepted', endedAt: undefined }),
      ],
      fleet,
    );
    const talk = conversation(page);

    await expect(talk.locator('.tb-talk-outcome')).toHaveText([
      'Rechazado',
      'Caducó sin decidir',
      'Caducó · No se pudo entregar en 24 horas',
      'No se pudo entregar · Hay más de un agente con ese nombre',
      'Le llegará cuando le contestes',
    ]);
    await expect(decisions(talk)).toHaveCount(0);
  });

  test('says of one from an automation that it was withdrawn, and why', async ({ panel, page }) => {
    await opened(panel, page, (shown) => [
      said(shown, 1, 'checkout', 'tests', 'Sigue', { from: { automation: 'a1', name: 'Seguir' }, by: 'automation', status: 'rejected', reason: 'Se pausó antes de entregar el mensaje' }),
    ]);

    await expect(conversation(page).locator('.tb-talk-outcome')).toHaveText(['Anulado · Se pausó antes de entregar el mensaje']);
  });

  test('says why one accepted has not got there as its card does, its window found after all', async ({ panel, page }) => {
    const fleet = shop();
    // It keeps the `opens` it was taken with, and has its pane with no `openedAt`: twb opened nothing.
    panel.talks.tests = [said(fleet, 7, 'checkout', 'tests', 'Un recado para tests', { status: 'accepted', endedAt: undefined, opens: 'again' })];
    // As the hub sends it to the board, without that `opens`.
    await openBoard(panel, page, carrying(fleet, accepted(fleet, 7, 'checkout', 'tests')));
    await toRest(page);
    await expect(received(page, 'tests')).toContainText('Le llegará enseguida');

    await received(page, 'tests').click();
    await expect(rows(conversation(page)).locator('.tb-talk-outcome')).toHaveText('Le llegará enseguida');
  });
});

test.describe('the conversation while open', () => {
  test.use({ viewport: { width: 1200, height: 520 } });

  /** The hub now keeps these too, and the board shows the last one. */
  function arrives(panel: Panel, fleet: Fleet, ...more: AgentMessage[]): void {
    panel.talks.tests = [...(panel.talks.tests as AgentMessage[]), ...more];
    panel.show(carrying(fleet, mail(fleet, more.at(-1)!.id, senderName(more.at(-1)!.from), more.at(-1)!.to.windowName)));
  }

  test('follows a new message', async ({ panel, page }) => {
    const fleet = await opened(panel, page, four);
    const talk = conversation(page);
    await expect(rows(talk).last()).toBeInViewport({ ratio: 1 });

    arrives(panel, fleet, said(fleet, 9, 'tests', 'checkout', `Hecho el pago.\n\n${paragraphs(3)}`));
    await expect(rows(talk)).toHaveCount(5);
    await expect(rows(talk).last()).toBeInViewport({ ratio: 1 });
  });

  test('does not move what is read above when a new one arrives', async ({ panel, page }) => {
    const fleet = await opened(panel, page, four);
    const talk = conversation(page);
    await expect(rows(talk).last()).toBeInViewport({ ratio: 1 });
    await list(talk).hover();
    await page.mouse.wheel(0, -3000);
    await expect.poll(() => scrolled(talk)).toBe(0);

    arrives(panel, fleet, said(fleet, 9, 'tests', 'checkout', 'Hecho el pago.'));
    await expect(rows(talk)).toHaveCount(5);
    expect(await scrolled(talk)).toBe(0);
    await expect(rows(talk).first()).toBeInViewport();
  });

  test('takes the decisions away when the one that waits expires, and says so', async ({ panel, page }) => {
    const fleet = shop();
    const sent = message(fleet, 7, 'checkout', 'tests');
    panel.talks.checkout = [sent];
    await openBoard(panel, page, writing(fleet, sent));
    await cardOf(page, 'checkout').locator('.tb-msg-open').click();
    const talk = conversation(page, 'checkout');
    await expect(decisions(talk)).toHaveCount(3);

    panel.talks.checkout = [{ ...sent, status: 'expired', endedAt: Date.now(), reason: 'Nadie lo aceptó en 24 horas' }];
    panel.show(writing(fleet));
    await expect(talk.locator('.tb-talk-outcome')).toHaveText('Caducó sin decidir');
    await expect(decisions(talk)).toHaveCount(0);
    await expect(rows(talk)).toHaveCount(1);
  });

  test('reads again for what touches its card only, and keeps the newest of two answers', async ({ panel, page }) => {
    const fleet = await opened(panel, page, four);
    const talk = conversation(page);
    await expect(rows(talk)).toHaveCount(4);

    panel.show(carrying(fleet, mail(fleet, 4, 'checkout', 'tests'), mail(fleet, 8, 'checkout', 'docs')));
    await page.waitForTimeout(300);
    expect(panel.read).toEqual(['tests']);

    let answer!: (messages: AgentMessage[]) => void;
    panel.talks.tests = new Promise((done) => (answer = done));
    panel.show(carrying(fleet, mail(fleet, 9, 'checkout', 'tests')));
    await expect.poll(() => panel.read.length).toBe(2);
    // What it had stays in view meanwhile.
    await expect(rows(talk)).toHaveCount(4);
    panel.talks.tests = [...four(fleet), said(fleet, 10, 'tests', 'checkout', 'La más reciente')];
    panel.show(carrying(fleet, mail(fleet, 10, 'tests', 'checkout'), mail(fleet, 9, 'checkout', 'tests')));
    await expect(rows(talk)).toHaveCount(5);

    const late = page.waitForResponse((r) => r.url().endsWith('/api/tasks/tests/messages'));
    answer(four(fleet));
    await (await late).finished();
    await page.waitForTimeout(100);
    await expect(rows(talk)).toHaveCount(5);
  });

  test('says that the other is not on the board any more', async ({ panel, page }) => {
    await opened(panel, page, four, shop({}, ['checkout']));
    const talk = conversation(page);

    await expect(rows(talk)).toHaveCount(4);
    await expect(rows(talk).first().locator('.tb-talk-head b')).toHaveText('checkout');
    await expect(talk.getByText('«checkout» ya no está en el tablero.')).toBeVisible();
    await expect(talk.getByText('«tests» ya no está')).toHaveCount(0);
  });

  test('keeps what it shows when the cards leave the board', async ({ panel, page }) => {
    const fleet = await opened(panel, page, (shown) => [said(shown, 1, 'checkout', 'tests', 'Del carro'), said(shown, 2, 'docs', 'tests', 'De la guía')]);
    const talk = conversation(page);
    await expect(others(talk).nth(1)).toHaveAttribute('aria-pressed', 'true');

    const without = (...ids: string[]) => ({ ...fleet, tasks: fleet.tasks.filter((t) => !ids.includes(t.id)) });
    panel.show(without('checkout'));
    await expect(talk.getByText('«checkout» ya no está en el tablero.')).toBeVisible();
    await expect(rows(talk)).toContainText(['Del carro']);
    await expect(rows(talk)).toHaveCount(1);

    panel.show(without('checkout', 'tests'));
    await expect(talk.getByText('«tests» ya no está en el tablero.')).toBeVisible();
    await expect(rows(talk)).toContainText(['Del carro']);
    await expect(talk.getByRole('button', { name: 'Reintentar' })).toHaveCount(0);
  });

  test('says that the messages could not be read, and reads them with «Reintentar»', async ({ panel, page }) => {
    const fleet = shop();
    panel.talks.tests = null;
    await openBoard(panel, page, carrying(fleet, mail(fleet, 4, 'checkout', 'tests')));
    await received(page, 'tests').click();
    const talk = conversation(page);

    await expect(talk.getByRole('alert')).toContainText('No se pudieron leer los mensajes.');
    panel.talks.tests = four(fleet);
    await talk.getByRole('button', { name: 'Reintentar' }).click();
    await expect(rows(talk)).toHaveCount(4);
    await expect(talk.getByRole('alert')).toHaveCount(0);
  });
});

test.describe('the conversation over the board', () => {
  /** The conversation opened from the detail of «tests». */
  async function fromDetail(panel: Panel, page: Page): Promise<void> {
    const fleet = shop();
    panel.talks.tests = four(fleet);
    await openBoard(panel, page, carrying(fleet, mail(fleet, 4, 'checkout', 'tests')));
    await toRest(page);
    await hit(page, 'tests').click();
    await page.locator('.tb-detail').getByRole('button', { name: /^De checkout/ }).click();
    await expect(conversation(page)).toBeVisible();
  }

  for (const [device, viewport] of [
    ['a computer', { width: 1400, height: 800 }],
    ['a phone', { width: 390, height: 700 }],
  ] as const) {
    for (const [by, leave] of [
      ['Escape', (page: Page) => page.keyboard.press('Escape')],
      ['the back button', (page: Page) => page.goBack()],
    ] as const) {
      test(`closes before the detail with ${by} on ${device}`, async ({ panel, page }) => {
        await page.setViewportSize(viewport);
        await fromDetail(panel, page);

        await leave(page);
        await expect(conversation(page)).toHaveCount(0);
        await expect(page.locator('.tb-detail')).toBeVisible();
        await leave(page);
        await expect(page.locator('.tb-detail')).toHaveCount(0);
      });
    }
  }

  /** Whether the keyboard can get there. */
  const takesFocus = (target: Locator) => target.evaluate((el: HTMLElement) => (el.focus(), document.activeElement === el));

  for (const [device, viewport, board] of [
    ['a computer', { width: 1400, height: 800 }, true],
    ['a phone', { width: 390, height: 700 }, false],
  ] as const) {
    test(`keeps the keyboard out of what it covers on ${device}`, async ({ panel, page }) => {
      await page.setViewportSize(viewport);
      await fromDetail(panel, page);

      expect(await takesFocus(page.locator('.tb-detail .tb-detail-close'))).toBe(false);
      expect(await takesFocus(hit(page, 'tests'))).toBe(board);
    });
  }

  test('moves no mascot across the board it covers on a phone', async ({ panel, page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await opened(panel, page, four);
    await expect(rows(conversation(page))).toHaveCount(4);
    // The board moves nothing just after it appears.
    await page.waitForTimeout(1_100);
    await page.evaluate(() => {
      new MutationObserver((changes) => {
        for (const change of changes) for (const added of change.addedNodes) if (added instanceof Element && added.matches('.tb-flyer')) document.body.dataset.flew = '';
      }).observe(document.querySelector('.tb')!, { subtree: true, childList: true });
    });

    const next = shop({ tests: 'question' });
    panel.show(carrying(next, mail(next, 4, 'checkout', 'tests')));

    await expect(page.locator('.tb-card[data-task="tests"]').and(page.locator('#tb-panel-needsOwner .tb-card'))).toHaveCount(1);
    await expect(page.locator('body[data-flew]')).toHaveCount(0);
  });

  for (const [pressed, detail, open, press] of [
    ['a card', 'checkout', (panel: Panel, page: Page) => opened(panel, page, four), (page: Page) => hit(page, 'checkout').click()],
    ['the card whose detail is under it', 'tests', fromDetail, (page: Page) => hit(page, 'tests').click()],
    ['«Te esperan»', 'tests', (panel: Panel, page: Page) => opened(panel, page, four, shop({ tests: 'question' })), (page: Page) => page.getByRole('button', { name: /ver la más urgente$/ }).click()],
  ] as const) {
    test(`gives way to the detail that ${pressed} opens beside it, which takes the focus`, async ({ panel, page }) => {
      await page.setViewportSize({ width: 1400, height: 800 });
      await open(panel, page);
      await expect(close(conversation(page))).toBeFocused();

      await press(page);

      await expect(conversation(page)).toHaveCount(0);
      await expect(page.locator('.tb-detail')).toHaveAccessibleName(detail);
      const detailClose = page.locator('.tb-detail .tb-detail-close');
      await expect(detailClose).toBeFocused();
      // The conversation gives the focus back a frame after it goes: not to what is outside the detail.
      await page.waitForTimeout(200);
      await expect(detailClose).toBeFocused();
      // One step back closes the detail, and the board stays.
      await page.goBack();
      await expect(page.locator('.tb-detail')).toHaveCount(0);
      await expect(page.locator('.tb')).toBeVisible();
    });
  }

  test('takes the whole screen on a phone', async ({ panel, page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await opened(panel, page, four);

    await expect(conversation(page)).toBeVisible();
    expect(await conversation(page).boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 700 });
  });

  test('is a panel at the right on a computer, under the header', async ({ panel, page }) => {
    await page.setViewportSize({ width: 1400, height: 800 });
    await opened(panel, page, four);
    await expect(conversation(page)).toBeVisible();

    const box = (await conversation(page).boundingBox())!;
    const body = (await page.locator('.tb-body').boundingBox())!;
    expect(box.width).toBe(600);
    expect(box.x + box.width).toBe(1400);
    expect(box.y).toBe(body.y);
    // The board stays in use beside it: the card of «checkout» opens.
    await hit(page, 'checkout').click();
    await expect(page.locator('.tb-detail')).toHaveCount(1);
  });

  test('takes the focus, and gives it back to the message it was opened from', async ({ panel, page }) => {
    const fleet = await opened(panel, page, four);
    await expect(close(conversation(page))).toBeFocused();
    await close(conversation(page)).click();
    await expect(conversation(page)).toHaveCount(0);
    await expect(received(page, 'tests')).toBeFocused();

    // The card changes column while it is open: the message is drawn again.
    await received(page, 'tests').click();
    await expect(close(conversation(page))).toBeFocused();
    panel.show(carrying(shop({ tests: 'question' }), mail(fleet, 4, 'checkout', 'tests')));
    await expect(page.locator('#tb-panel-needsOwner .tb-card[data-task="tests"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(received(page, 'tests')).toBeFocused();
  });

  test('gives the focus to the card when the message has gone from it', async ({ panel, page }) => {
    const fleet = shop();
    const sent = message(fleet, 7, 'checkout', 'tests');
    panel.talks.checkout = [sent];
    await openBoard(panel, page, writing(fleet, sent));
    await cardOf(page, 'checkout').locator('.tb-msg-open').click();
    await expect(close(conversation(page, 'checkout'))).toBeFocused();

    panel.show(carrying(writing(fleet), accepted(fleet, 7, 'checkout', 'tests')));
    await expect(cardOf(page, 'checkout').locator('.tb-msg-ask')).toHaveCount(0);
    await close(conversation(page, 'checkout')).click();
    await expect(hit(page, 'checkout')).toBeFocused();
  });

  test('closes with the board', async ({ panel, page }) => {
    await opened(panel, page, four);
    await expect(conversation(page)).toBeVisible();

    await page.evaluate(() => (location.hash = '#/'));
    await expect(page.locator('.tb-columns')).toHaveCount(0);
    await page.evaluate(() => (location.hash = '#/tasks'));
    await expect(page.locator('.tb-columns')).toBeVisible();
    await expect(conversation(page)).toHaveCount(0);
  });

  test('holds the reload of a new build, as any panel over the page', async ({ panel, page }) => {
    await opened(panel, page, four);
    await expect(rows(conversation(page))).toHaveCount(4);
    // The hub now serves another build, which the panel finds when it connects again.
    let asked = 0;
    await page.route(
      (url) => url.pathname === '/',
      (route) => {
        asked++;
        return route.fulfill({ contentType: 'text/html', body: '<script type="module" src="/assets/index-AAAAAAAA.js"></script>' });
      },
    );
    await page.evaluate(() => {
      (window as unknown as { stayed: boolean }).stayed = true;
      Object.defineProperty(document, 'visibilityState', { get: () => 'hidden' });
    });
    panel.drop();
    await expect.poll(() => asked).toBe(1);
    await page.waitForTimeout(500);

    expect(await page.evaluate(() => (window as unknown as { stayed?: boolean }).stayed)).toBe(true);
    await expect(conversation(page)).toBeVisible();
  });
});
