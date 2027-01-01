// The messages between agents on the «Agentes» board (specs board-agent-messages and task-board): the
// card of the one that writes waits for the owner, and decides the message, and the last one each agent
// received stays where the agent is.

import type { Locator, Page } from '@playwright/test';
import type { AgentMail, AgentRef, BoardTask } from '../../shared/types';
import { LONG, openBoard, teamBoard } from './board-fleet';
import { expect, test, type Fleet, type Panel } from './panel';
import { accepted, carrying, end, mail, message, shop, writing } from './shop-fleet';

const cardOf = (page: Page, id: string) => page.locator(`.tb-card[data-task="${id}"]`);
const column = (page: Page, id: 'resting' | 'working' | 'needsOwner' | 'done') => page.locator(`#tb-panel-${id}`);
const asked = (of: Locator | Page, to: string) => of.getByRole('group', { name: `Quiere escribir a ${to}` });
const decisions = (of: Locator) => of.locator('.agent-btns .btn');
const needButton = (page: Page, waiting: number) => page.getByRole('button', { name: `${waiting === 1 ? 'Te espera' : 'Te esperan'} ${waiting}: ver la más urgente` });

/** A receiver twb would open: no window yet. */
const unopened = (fleet: Fleet, from: string, windowName: string): AgentRef => ({ ...end(fleet, from), window: null, pane: null, windowName });

/** The message a card shows as the last one received: its own, not one of the agents of its team. */
const received = (of: Locator) => of.locator(':scope > button.tb-msg');
/** The message under the row of an agent in a team. */
const inRow = (of: Page | Locator, agent: string) => of.locator(`li:has(> .tb-team-row[data-task="${agent}"]) > button.tb-msg`);
/** The style of the four sides of its border. */
const border = (of: Locator) => of.evaluate((el) => getComputedStyle(el).borderTopStyle);
/** The lines the excerpt of a message shows and whether it cuts its text, against a copy without the clamp: WebKit gives a clamped box no more to scroll than it shows. */
const excerpt = (of: Locator) =>
  of.locator('.tb-msg-text').evaluate((el) => {
    const whole = el.cloneNode(true) as HTMLElement;
    whole.style.display = 'block';
    whole.style.setProperty('-webkit-line-clamp', 'none');
    el.after(whole);
    const cut = whole.clientHeight > el.clientHeight;
    whole.remove();
    return { lines: Math.round(el.clientHeight / parseFloat(getComputedStyle(el).lineHeight)), cut };
  });

/** The colours of the theme that tint the card, as a card that waits is tinted with one of them. */
const tintOf = (of: Locator) =>
  of.evaluate((el) => {
    const own = getComputedStyle(el).backgroundColor;
    return ['--blue', '--mauve', '--peach', '--green', '--yellow', '--red'].find((name) => {
      const probe = document.createElement('i');
      probe.style.background = `color-mix(in srgb, var(${name}) 9%, var(--mantle))`;
      el.append(probe);
      const colour = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return colour === own;
    });
  });

/** The colour of a text of the board that says in the colour `name` why an agent waits. */
const saidIn = (of: Locator, name: string) =>
  of.evaluate((el, name) => {
    const probe = document.createElement('i');
    probe.style.color = `color-mix(in srgb, var(${name}) 60%, var(--text))`;
    el.append(probe);
    const colour = getComputedStyle(probe).color;
    probe.remove();
    return getComputedStyle(el).color === colour;
  }, name);

const LONG_TEXT = ['## Resumen del cambio', '**Listo** para revisar:', '- el carro', '- el pago', '- los avisos', '- el correo', '- las pruebas', '- el informe', 'Dime si sigo.', 'Gracias.'].join('\n');

test.describe('the card of an agent that writes', () => {
  test('takes an agent at work to «Te esperan», with its text in three lines and its decisions, and back once decided', async ({ panel, page }) => {
    const fleet = shop();
    await openBoard(panel, page, fleet);
    await expect(column(page, 'working').locator('.tb-card[data-task="checkout"]')).toBeVisible();

    panel.show(writing(fleet, message(fleet, 7, 'checkout', 'tests', { text: LONG_TEXT })));

    const own = column(page, 'needsOwner').locator('.tb-card[data-task="checkout"]');
    await expect(own.locator('.tb-card-state')).toHaveText('Trabajando');
    expect(await tintOf(own)).toBe('--blue');
    expect(await saidIn(own.locator('.tb-card-state'), '--yellow')).toBe(true);
    await expect(needButton(page, 1)).toBeVisible();
    await expect(cardOf(page, 'tests')).not.toContainText('Quiere escribir');

    const block = asked(own, 'tests');
    const text = block.locator('.tb-msg-text');
    await expect(text).toContainText('Resumen del cambio');
    await expect(text).toContainText('Listo para revisar:');
    await expect(text).not.toContainText('##');
    await expect(text).not.toContainText('**');
    expect(await excerpt(block)).toEqual({ lines: 3, cut: true });
    await expect(decisions(block)).toHaveText(['Aceptar', 'Rechazar', 'Permitir siempre']);

    await block.getByRole('button', { name: 'Aceptar' }).click();
    await expect.poll(() => panel.messages('agentDecide')).toEqual([{ t: 'agentDecide', id: 7, decision: 'accept' }]);
    await expect(page.locator('.tb-detail')).toHaveCount(0);

    panel.show(fleet);
    await expect(column(page, 'working').locator('.tb-card[data-task="checkout"]')).toBeVisible();
    await expect(cardOf(page, 'checkout')).not.toContainText('Quiere escribir');
    await expect(page.getByRole('button', { name: /ver la más urgente/ })).toHaveCount(0);
  });

  test('keeps the card in «Te esperan» for the second of two messages, the oldest first', async ({ panel, page }) => {
    const fleet = shop();
    const first = message(fleet, 7, 'checkout', 'tests', { at: Date.now() - 120_000 });
    const second = message(fleet, 8, 'checkout', 'docs');
    await openBoard(panel, page, writing(fleet, second, first));
    const own = column(page, 'needsOwner').locator('.tb-card[data-task="checkout"]');
    await expect(own.getByRole('group')).toHaveText([/Quiere escribir a tests/, /Quiere escribir a docs/]);

    await asked(own, 'tests').getByRole('button', { name: 'Aceptar' }).click();
    panel.show(writing(fleet, second));
    await expect(own.getByRole('group')).toHaveText([/Quiere escribir a docs/]);
    await expect(needButton(page, 1)).toBeVisible();

    await asked(own, 'docs').getByRole('button', { name: 'Rechazar' }).click();
    expect(panel.messages('agentDecide').map((m) => [m.id, m.decision])).toEqual([[7, 'accept'], [8, 'reject']]);
    panel.show(fleet);
    await expect(column(page, 'working').locator('.tb-card[data-task="checkout"]')).toBeVisible();
  });

  test('keeps the card of one that also asks in «Te esperan», tinted as its question, once the message is decided', async ({ panel, page }) => {
    const fleet = shop({ checkout: 'question' });
    await openBoard(panel, page, writing(fleet, message(fleet, 7, 'checkout', 'tests')));
    const own = column(page, 'needsOwner').locator('.tb-card[data-task="checkout"]');
    await expect(own.locator('.tb-card-state')).toHaveText('Te pregunta');
    await expect(asked(own, 'tests')).toBeVisible();
    expect(await tintOf(own)).toBe('--mauve');
    await expect(needButton(page, 1)).toBeVisible();

    panel.show(fleet);
    await expect(asked(own, 'tests')).toHaveCount(0);
    await expect(own.locator('.tb-card-state')).toHaveText('Te pregunta');
  });

  test('says that accepting a message to a window not open yet opens it, and what «Permitir a su equipo» allows', async ({ panel, page }) => {
    const fleet = shop();
    await openBoard(panel, page, writing(fleet, message(fleet, 7, 'checkout', 'tests', { to: unopened(fleet, 'checkout', 'api'), opens: 'new' })));

    const block = asked(cardOf(page, 'checkout'), 'api');
    await expect(block).toContainText('Agente nuevo: se abrirá al aceptar');
    await expect(decisions(block)).toHaveText(['Aceptar', 'Rechazar', 'Permitir a su equipo']);
    const team = block.getByRole('button', { name: 'Permitir a su equipo' });
    await expect(team).toHaveAccessibleDescription(/«checkout» podrá abrir agentes y escribirse con ellos sin preguntarte/);
    await team.click();
    await expect.poll(() => panel.messages('agentDecide')).toEqual([{ t: 'agentDecide', id: 7, decision: 'team' }]);
  });

  test('offers what «Pendientes» offers for the message, which stays there', async ({ panel, page }) => {
    const fleet = shop();
    await openBoard(panel, page, writing(fleet, message(fleet, 7, 'checkout', 'tests', { to: unopened(fleet, 'checkout', 'api'), opens: 'again' })));
    const own = asked(cardOf(page, 'checkout'), 'api');
    await expect(own).toContainText('Se cerró: se volverá a abrir al aceptar');
    const onBoard = await own.locator('.agent-decisions').innerText();

    await page.evaluate(() => (location.hash = ''));
    const pending = page.locator('.agent-card');
    await expect(pending).toContainText('Un recado para tests');
    await expect.poll(() => pending.locator('.agent-decisions').innerText()).toBe(onBoard);
    await pending.getByRole('button', { name: 'Rechazar' }).click();
    await expect.poll(() => panel.messages('agentDecide')).toEqual([{ t: 'agentDecide', id: 7, decision: 'reject' }]);
  });

  test('takes the decisions away when the message expires in view', async ({ panel, page }) => {
    const fleet = shop();
    const sent = message(fleet, 7, 'checkout', 'tests');
    await openBoard(panel, page, writing(fleet, sent));
    await expect(decisions(cardOf(page, 'checkout'))).toHaveCount(3);
    await needButton(page, 1).click();
    await expect(decisions(page.locator('.tb-detail'))).toHaveCount(3);

    panel.show(writing(fleet, { ...sent, status: 'expired' }));
    await expect(page.locator('.agent-btns')).toHaveCount(0);
    await expect(column(page, 'working').locator('.tb-card[data-task="checkout"]')).toBeVisible();
  });

  test('shows it on a card in «Hechas», which stays there and does not wait', async ({ panel, page }) => {
    const fleet = shop();
    const sent = message(fleet, 7, 'checkout', 'tests');
    fleet.tasks[0] = { ...fleet.tasks[0]!, column: 'done', doneAt: Date.now() - 60_000 };
    await openBoard(panel, page, writing(fleet, sent));

    const own = column(page, 'done').locator('.tb-card[data-task="checkout"]');
    await expect(decisions(asked(own, 'tests'))).toHaveCount(3);
    await expect(page.getByRole('button', { name: /ver la más urgente/ })).toHaveCount(0);
  });

  test('shows no card for the message of an agent with none', async ({ panel, page }) => {
    const fleet = shop({}, ['checkout']);
    await openBoard(panel, page, writing(fleet, message(fleet, 7, 'checkout', 'tests')));
    await expect(cardOf(page, 'tests')).toBeVisible();
    await expect(page.locator('.tb-msg-ask')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /ver la más urgente/ })).toHaveCount(0);
  });

  test('keeps the message of a machine that does not answer on its dimmed card, which waits there once decided', async ({ panel, page }) => {
    const fleet = shop();
    const sent = message(fleet, 7, 'checkout', 'tests');
    await openBoard(panel, page, writing(fleet, sent));
    await expect(asked(column(page, 'needsOwner'), 'tests')).toBeVisible();

    const gone: Fleet = { ...fleet, hosts: [{ ...fleet.hosts[0]!, status: 'error' }] };
    panel.show(writing(gone, sent));
    const own = column(page, 'needsOwner').locator('.tb-card[data-task="checkout"]');
    await expect(own).toHaveClass(/\baway\b/);
    await expect(needButton(page, 1)).toBeVisible();
    await asked(own, 'tests').getByRole('button', { name: 'Aceptar' }).click();
    await expect.poll(() => panel.messages('agentDecide')).toEqual([{ t: 'agentDecide', id: 7, decision: 'accept' }]);

    panel.show(gone);
    await expect(asked(own, 'tests')).toHaveCount(0);
    // Past the second a card waits before it changes place: what it would do, it has done.
    await page.waitForTimeout(1_500);
    await expect(own).toBeVisible();
    await expect(page.getByRole('button', { name: /ver la más urgente/ })).toHaveCount(0);
  });
});

test.describe('a team with an agent that writes', () => {
  /** The board of «plan» with «tests» and «lint» at work in its team. */
  const team = () => teamBoard({ endpoints: undefined, review: undefined, lint: 'busy' });
  const sum = (page: Page) => cardOf(page, 'plan').locator('.tb-team-sum');

  test('gives it a card of its own in «Te esperan», and its team a gap that says why', async ({ panel, page }) => {
    const fleet = team();
    await openBoard(panel, page, fleet);
    await expect(sum(page)).toHaveText('2 agentes: 2 trabajando');

    panel.show(writing(fleet, message(fleet, 7, 'tests', 'plan')));

    await expect(column(page, 'needsOwner').locator('.tb-card[data-task="tests"]')).toBeVisible();
    await expect(asked(cardOf(page, 'tests'), 'plan')).toBeVisible();
    await expect(sum(page)).toHaveText('2 agentes: 1 te espera, 1 trabajando');
    const gap = cardOf(page, 'plan').locator('.tb-team-gap[data-gap="tests"]');
    await expect(gap.locator('.tb-team-state')).toHaveText('Está en «Te esperan»: quiere enviar un mensaje');
    expect(await saidIn(gap.locator('b'), '--blue')).toBe(true);
  });

  test('takes an orchestrator that writes to «Te esperan», with the one at rest inside and a gap for the one at work', async ({ panel, page }) => {
    const fleet = teamBoard({ endpoints: undefined, review: undefined, lint: 'idle' });
    await openBoard(panel, page, fleet);

    panel.show(writing(fleet, message(fleet, 7, 'plan', 'tests')));

    const own = column(page, 'needsOwner').locator('.tb-card[data-task="plan"]');
    await expect(asked(own, 'tests')).toBeVisible();
    await expect(own.locator('.tb-team-row[data-task="lint"]')).toBeVisible();
    await expect(own.locator('.tb-team-gap[data-gap="tests"] .tb-team-state')).toHaveText('Está en «Trabajando»');
    await expect(column(page, 'working').locator('.tb-card[data-task="tests"]')).toBeVisible();
  });
});

test.describe('the header, the detail and its arrows', () => {
  test('opens from the header the detail of the one that writes, with the message and its decisions', async ({ panel, page }) => {
    const fleet = shop();
    await openBoard(panel, page, writing(fleet, message(fleet, 7, 'checkout', 'tests')));

    await needButton(page, 1).click();

    const detail = page.locator('.tb-detail');
    await expect(detail).toHaveAccessibleName('checkout');
    const block = asked(detail, 'tests');
    await expect(block).toContainText('Un recado para tests');
    await expect(decisions(block)).toHaveText(['Aceptar', 'Rechazar', 'Permitir siempre']);
    await block.getByRole('button', { name: 'Rechazar' }).click();
    await expect.poll(() => panel.messages('agentDecide')).toEqual([{ t: 'agentDecide', id: 7, decision: 'reject' }]);
    panel.show(fleet);
    await expect(block).toHaveCount(0);
    await expect(detail).toHaveAccessibleName('checkout');
  });

  test('goes through who waits with a message after the questions and before the finished turns', async ({ panel, page }) => {
    const fleet = shop({ tests: 'done', docs: 'question' });
    const windows = fleet.hosts[0]!.sessions[0]!.windows;
    windows[1]!.panes[0]!.since = Date.now() - 3_600_000;
    await openBoard(panel, page, writing(fleet, message(fleet, 7, 'checkout', 'tests')));
    const detail = page.locator('.tb-detail');

    await needButton(page, 3).click();
    await expect(detail).toHaveAccessibleName('docs');
    await page.getByRole('button', { name: 'Siguiente que te espera' }).click();
    await expect(detail).toHaveAccessibleName('checkout');
    await page.getByRole('button', { name: 'Siguiente que te espera' }).click();
    await expect(detail).toHaveAccessibleName('tests');
  });
});

// Spec agent-messaging: the three in one row, each label on one line under its icon.
test.describe('the decisions on a card as narrow as a small phone', () => {
  for (const width of [320, 390]) {
    test(`are in one row at ${width} px, none cut off`, async ({ panel, page }) => {
      await page.setViewportSize({ width, height: 700 });
      const fleet = shop();
      await openBoard(panel, page, writing(fleet, message(fleet, 7, 'checkout', 'tests'), message(fleet, 8, 'checkout', 'docs', { to: unopened(fleet, 'checkout', 'api'), opens: 'new' })));
      await page.getByRole('tab', { name: /^Te esperan/ }).click();
      await expect(decisions(cardOf(page, 'checkout'))).toHaveCount(6);

      const rows = await cardOf(page, 'checkout').locator('.agent-btns').evaluateAll((all) =>
        all.map((row) => {
          const card = row.closest('.tb-card')!.getBoundingClientRect();
          const buttons = [...row.querySelectorAll('.btn')].map((button) => {
            const box = button.getBoundingClientRect();
            const label = [...button.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim())!;
            const range = document.createRange();
            range.selectNodeContents(label);
            return { top: Math.round(box.top), tall: box.height >= 44, inside: box.left >= card.left && box.right <= card.right, whole: button.scrollWidth <= button.clientWidth, lines: range.getClientRects().length };
          });
          return { rows: new Set(buttons.map((b) => b.top)).size, tall: buttons.every((b) => b.tall), inside: buttons.every((b) => b.inside && b.whole), lines: buttons.map((b) => b.lines) };
        }),
      );
      expect(rows[0]).toEqual({ rows: 1, tall: true, inside: true, lines: [1, 1, 1] });
      expect(rows[1]).toMatchObject({ rows: 1, tall: true, inside: true });
      expect(rows[1]!.lines.slice(0, 2)).toEqual([1, 1]);
      expect(rows[1]!.lines[2]).toBeLessThanOrEqual(2);
    });
  }
});

test.describe('the last message an agent received', () => {
  test('stays on its card with its sender and when it got there, until the next one replaces it', async ({ panel, page }) => {
    const fleet = shop();
    await openBoard(panel, page, carrying(fleet, mail(fleet, 7, 'checkout', 'tests')));

    const own = received(cardOf(page, 'tests'));
    await expect(own).toHaveAccessibleName(/^De checkout hace 3 min Un recado para tests$/);
    expect(await border(own)).toBe('solid');
    await expect(received(cardOf(page, 'checkout'))).toHaveCount(0);
    // It neither takes the card to «Te esperan» nor opens its detail.
    await expect(column(page, 'resting').locator('.tb-card[data-task="tests"]')).toBeVisible();
    await own.click();
    await expect(page.locator('.tb-detail')).toHaveCount(0);

    panel.show(carrying(fleet, mail(fleet, 9, 'docs', 'tests', { text: 'Otro recado' })));
    await expect(own).toHaveCount(1);
    await expect(own).toHaveAccessibleName(/^De docs hace 3 min Otro recado$/);
  });

  test('shows its text as text, in two lines at most', async ({ panel, page }) => {
    const fleet = shop();
    const text = ['<img src=x> y <b>negrita</b>', 'segunda', 'tercera', 'cuarta'].join('\n');
    await openBoard(panel, page, carrying(fleet, mail(fleet, 7, 'checkout', 'tests', { text })));

    const own = received(cardOf(page, 'tests'));
    await expect(own).toContainText('<img src=x> y <b>negrita</b>');
    await expect(own.locator('img, .tb-msg-text b')).toHaveCount(0);
    expect(await excerpt(own)).toEqual({ lines: 2, cut: true });
  });

  test('stays on a card in «Hechas»', async ({ panel, page }) => {
    const fleet = shop();
    const delivered = mail(fleet, 7, 'checkout', 'tests');
    fleet.tasks[1] = { ...fleet.tasks[1]!, column: 'done', doneAt: Date.now() - 60_000 };
    await openBoard(panel, page, carrying(fleet, delivered));

    await expect(received(column(page, 'done').locator('.tb-card[data-task="tests"]'))).toContainText('Un recado para tests');
  });

  test('shows in the detail', async ({ panel, page }) => {
    const fleet = shop();
    await openBoard(panel, page, carrying(fleet, mail(fleet, 7, 'checkout', 'tests')));
    await cardOf(page, 'tests').locator(':scope > .tb-card-hit').click();

    const own = page.locator('.tb-detail').getByRole('button', { name: /^De checkout/ });
    await expect(own).toContainText('Un recado para tests');
    await own.click();
    await expect(page.locator('.tb-detail')).toHaveAccessibleName('tests');
  });

  test('is the one delivered last of two that fall on one card, and before it the last accepted', async ({ panel, page }) => {
    const fleet = shop();
    // tmux started again: the older one names a window of the server before, and finds the card by names.
    const before = mail(fleet, 7, 'checkout', 'tests', { to: { ...end(fleet, 'tests'), window: '@9', pane: '%9', serverPid: 999 }, endedAt: Date.now() - 3_600_000, text: 'El de antes' });
    const after = mail(fleet, 8, 'docs', 'tests', { text: 'El de ahora' });
    await openBoard(panel, page, carrying(fleet, after, before));

    const own = received(cardOf(page, 'tests'));
    await expect(own).toHaveCount(1);
    await expect(own).toContainText('El de ahora');

    panel.show(carrying(fleet, after, before, accepted(fleet, 9, 'checkout', 'tests', { decidedAt: Date.now() - 120_000, text: 'Aceptado primero' }), accepted(fleet, 10, 'docs', 'tests', { decidedAt: Date.now() - 1_000, text: 'Aceptado después' })));
    await expect(own).toHaveCount(1);
    await expect(own).toContainText('Aceptado después');
  });

  test('shows under the row of an agent in its team, and not in a folded team', async ({ panel, page }) => {
    const fleet = teamBoard();
    await openBoard(panel, page, carrying(fleet, mail(fleet, 7, LONG, 'tests'), mail(fleet, 8, 'tests', 'review', { text: 'Para el que abrió otro' })));

    const own = cardOf(page, 'plan');
    await expect(inRow(own, 'tests')).toHaveAccessibleName(new RegExp(`^De ${LONG} hace 3 min Un recado para tests$`));
    await expect(inRow(own, 'review')).toContainText('Para el que abrió otro');
    await expect(received(own)).toHaveCount(0);
    // Under the words of the row, clear of the lines of the tree.
    const row = (await own.locator('.tb-team-row[data-task="tests"] .tb-team-body').boundingBox())!;
    const box = (await inRow(own, 'tests').boundingBox())!;
    expect(Math.abs(box.x - row.x)).toBeLessThanOrEqual(1);
    // Its press opens the conversation, and not the detail of the agent.
    await inRow(own, 'tests').click();
    const talk = page.getByRole('dialog', { name: /^Conversaci(ón|ones) de tests$/ });
    await expect(talk).toBeVisible();
    await expect(page.locator('.tb-detail')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(talk).toHaveCount(0);

    await own.locator('.tb-team-fold').click();
    await expect(own.getByRole('button', { name: /^De / })).toHaveCount(0);
  });

  test('shows on the row of one that is done the message it left, with its decisions', async ({ panel, page }) => {
    const fleet = teamBoard({ tests: 'done' });
    await openBoard(panel, page, writing(fleet, message(fleet, 7, 'tests', 'plan')));
    const own = cardOf(page, 'plan');
    await expect(own.locator('.tb-msg-ask')).toHaveCount(0);
    await own.locator('.tb-team-old').click();

    const left = asked(own.locator('li:has(> .tb-team-row[data-task="tests"])'), 'plan');
    await expect(left).toContainText('Un recado para plan');
    await expect(decisions(left)).toHaveText(['Aceptar', 'Rechazar', 'Permitir siempre']);
    await expect(own.locator('.tb-msg-ask')).toHaveCount(1);
    // Under the words of its row, as a message received.
    const row = (await own.locator('.tb-team-row[data-task="tests"] .tb-team-body').boundingBox())!;
    expect(Math.abs((await left.boundingBox())!.x - row.x)).toBeLessThanOrEqual(1);

    await left.getByRole('button', { name: 'Aceptar' }).click();
    await expect.poll(() => panel.messages('agentDecide')).toEqual([{ t: 'agentDecide', id: 7, decision: 'accept' }]);
    await expect(page.locator('.tb-detail')).toHaveCount(0);
  });

  test('holds the row it is under while it is pressed, so that it does not leave from under the finger', async ({ panel, page }) => {
    const fleet = teamBoard();
    const sent = mail(fleet, 7, LONG, 'tests');
    await openBoard(panel, page, carrying(fleet, sent));
    const own = inRow(cardOf(page, 'plan'), 'tests');
    await own.hover();
    await page.mouse.down();

    panel.show(carrying(teamBoard({ tests: 'question' }), sent));
    // Past the second a card waits before it changes place.
    await page.waitForTimeout(1_500);
    await expect(own).toBeVisible();
    await page.mouse.up();
    await expect(cardOf(page, 'plan').locator('.tb-team-gap[data-gap="tests"]')).toBeVisible();
    await expect(received(cardOf(page, 'tests'))).toContainText('Un recado para tests');
  });
});

test.describe('a card left behind when tmux starts again', () => {
  /** The end of a message at the window `name` had before: @9, of the tmux server 999. */
  const earlier = (fleet: Fleet, name: string): AgentRef => ({ ...end(fleet, name), window: '@9', pane: '%9', serverPid: 999 });

  /** `fleet` with the card `old` the board had for that window: in «Hechas», as a session's, unless `over` says otherwise. */
  function left(fleet: ReturnType<typeof shop>, name: string, over: Partial<BoardTask> = {}): ReturnType<typeof shop> {
    const now = fleet.tasks.find((t) => t.id === name)!;
    const old: BoardTask = { ...now, id: 'old', column: 'done', doneAt: Date.now() - 60_000, window: { ...now.window!, window: '@9', pane: '%9', serverPid: 999 }, ...over };
    return { ...fleet, tasks: [...fleet.tasks, old] };
  }

  test('gives the messages its agent received to the new card, which shows the last one', async ({ panel, page }) => {
    const fleet = left(shop(), 'tests');
    const first = mail(fleet, 6, 'checkout', 'tests', { to: earlier(fleet, 'tests'), text: 'El de antes' });
    await openBoard(panel, page, carrying(fleet, first));
    await expect(received(cardOf(page, 'tests'))).toContainText('El de antes');
    await expect(cardOf(page, 'old')).toBeVisible();
    await expect(received(cardOf(page, 'old'))).toHaveCount(0);

    panel.show(carrying(fleet, first, mail(fleet, 7, 'checkout', 'tests', { endedAt: Date.now() - 1_000, text: 'El de después' })));
    await expect(received(cardOf(page, 'tests'))).toContainText('El de después');
    await expect(received(cardOf(page, 'old'))).toHaveCount(0);
  });

  test('gives the message of its agent that waits to the new card, which goes to «Te esperan» with it', async ({ panel, page }) => {
    const fleet = left(shop(), 'checkout');
    await openBoard(panel, page, writing(fleet, message(fleet, 7, 'checkout', 'tests', { from: earlier(fleet, 'checkout') })));

    await expect(decisions(asked(column(page, 'needsOwner').locator('.tb-card[data-task="checkout"]'), 'tests'))).toHaveCount(3);
    await expect(column(page, 'done').locator('.tb-card[data-task="old"]')).toBeVisible();
    await expect(cardOf(page, 'old').getByRole('group')).toHaveCount(0);
    await expect(needButton(page, 1)).toBeVisible();
  });

  test('gives it to the card of the restored window when the one of a launched task lost its own', async ({ panel, page }) => {
    const fleet = left(shop(), 'checkout', { column: 'doing', doneAt: undefined, windowLost: true, origin: { kind: 'agent', title: 'checkout' } });
    await openBoard(panel, page, writing(fleet, message(fleet, 7, 'checkout', 'tests', { from: earlier(fleet, 'checkout') })));

    await expect(decisions(asked(cardOf(page, 'checkout'), 'tests'))).toHaveCount(3);
    await expect(cardOf(page, 'old')).toBeVisible();
    await expect(cardOf(page, 'old').getByRole('group')).toHaveCount(0);
  });

  test('gives nothing to another window of the same name opened in the same tmux server', async ({ panel, page }) => {
    const now = shop();
    // The window @9 of the server still running: it closed, and «tests» is another one.
    const fleet = left(now, 'tests', { window: { ...now.tasks.find((t) => t.id === 'tests')!.window!, window: '@9', pane: '%9' } });
    await openBoard(panel, page, carrying(fleet, mail(fleet, 6, 'checkout', 'tests', { to: { ...earlier(fleet, 'tests'), serverPid: 1111 } })));

    await expect(received(cardOf(page, 'old'))).toContainText('Un recado para tests');
    await expect(cardOf(page, 'tests')).toBeVisible();
    await expect(received(cardOf(page, 'tests'))).toHaveCount(0);
  });
});

/** The shop with «checkout» as a task twb launched `ago` ms ago, whose agent shows no state yet. */
function starting(ago: number): ReturnType<typeof shop> {
  const fleet = shop();
  const window = fleet.hosts[0]!.sessions[0]!.windows[0]!;
  window.state = null;
  window.icon = '';
  window.panes[0]!.state = null;
  Object.assign(fleet.tasks[0]!, { origin: { kind: 'agent', title: 'checkout' }, doingAt: Date.now() - ago });
  return fleet;
}

test.describe('the turn and the launch of one that writes', () => {
  /** The last pane the panel told the hub it is looking at. */
  const viewed = (panel: Panel) => panel.messages('view').at(-1)?.view?.pane ?? null;

  test('takes a task just launched to «Te esperan»', async ({ panel, page }) => {
    const fleet = starting(10_000);
    await openBoard(panel, page, fleet);
    await expect(column(page, 'working').locator('.tb-card[data-task="checkout"] .tb-card-state')).toHaveText('Lanzando');

    panel.show(writing(fleet, message(fleet, 7, 'checkout', 'tests')));
    await expect(decisions(asked(column(page, 'needsOwner'), 'tests'))).toHaveCount(3);
    await expect(needButton(page, 1)).toBeVisible();
  });

  test('keeps it waiting, with no «Marcar como leída», once its finished turn is marked as read', async ({ panel, page }) => {
    const fleet = shop({ checkout: 'done' });
    const sent = message(fleet, 7, 'checkout', 'tests');
    await openBoard(panel, page, writing(fleet, sent));
    const own = column(page, 'needsOwner').locator('.tb-card[data-task="checkout"]');
    await own.getByRole('button', { name: 'Marcar como leída' }).click();
    await expect.poll(() => panel.posted.map((p) => p.path)).toEqual(['/api/tasks/checkout/seen']);

    panel.show(writing(shop({ checkout: 'idle' }), sent));
    await expect(own.getByRole('button', { name: 'Marcar como leída' })).toHaveCount(0);
    // Past the second a card waits before it changes place.
    await page.waitForTimeout(1_500);
    await expect(decisions(asked(own, 'tests'))).toHaveCount(3);
    await expect(needButton(page, 1)).toBeVisible();
  });

  test('counts its finished turn as seen in its detail, and keeps it waiting for the message', async ({ panel, page }) => {
    const fleet = shop({ checkout: 'done' });
    const sent = message(fleet, 7, 'checkout', 'tests');
    await openBoard(panel, page, writing(fleet, sent));
    await needButton(page, 1).click();
    await expect.poll(() => viewed(panel)).toBe(end(fleet, 'checkout').pane);

    // As the hub does once the panel says it looks at it.
    panel.show(writing(shop({ checkout: 'idle' }), sent));
    await page.waitForTimeout(1_500);
    await expect(column(page, 'needsOwner').locator('.tb-card[data-task="checkout"]')).toBeVisible();
    await expect(decisions(page.locator('.tb-detail'))).toHaveCount(3);
    await expect(needButton(page, 1)).toBeVisible();
  });

  test('keeps counting it after a text sent to its finished turn', async ({ panel, page }) => {
    const fleet = shop({ checkout: 'done' });
    await openBoard(panel, page, writing(fleet, message(fleet, 7, 'checkout', 'tests')));
    await needButton(page, 1).click();
    const text = page.locator('.tb-detail').getByPlaceholder('Escríbele algo');
    await text.fill('Sigue con el carro');
    await text.press('Enter');
    await expect.poll(() => panel.posted.map((p) => p.path)).toEqual(['/api/tasks/checkout/message']);

    // Taken: its turn is no longer what it waits with, here and once the hub says it works.
    const own = column(page, 'needsOwner').locator('.tb-card[data-task="checkout"]');
    await expect(own.locator('.tb-card-state')).toHaveText(/Trabajando/);
    await expect(needButton(page, 1)).toBeVisible();

    panel.show(writing(shop(), message(fleet, 7, 'checkout', 'tests')));
    // Past the second a card waits before it changes place.
    await page.waitForTimeout(1_500);
    await expect(own).toBeVisible();
    await expect(needButton(page, 1)).toBeVisible();
  });
});

test.describe('a message accepted and not delivered', () => {
  const dashed = async (of: Locator, why: string) => {
    await expect(of).toHaveAccessibleName(new RegExp(`^De checkout ${why} Un recado para tests$`));
    await expect(of).not.toContainText('hace');
    expect(await border(of)).toBe('dashed');
  };

  test('says that it gets there once its receiver is answered, and shows the time once delivered', async ({ panel, page }) => {
    const fleet = shop({ tests: 'question' });
    await openBoard(panel, page, carrying(fleet, mail(fleet, 6, 'docs', 'tests'), accepted(fleet, 7, 'checkout', 'tests')));

    const own = received(cardOf(page, 'tests'));
    await dashed(own, 'Le llegará cuando le contestes');

    panel.show(carrying(shop(), mail(fleet, 7, 'checkout', 'tests')));
    await expect(own).toHaveAccessibleName(/^De checkout hace 3 min Un recado para tests$/);
    expect(await border(own)).toBe('solid');
  });

  test('says that the terminal of its receiver is in copy mode', async ({ panel, page }) => {
    const fleet = shop();
    const windows = fleet.hosts[0]!.sessions[0]!.windows;
    windows[1]!.panes[0]!.inMode = true;
    await openBoard(panel, page, carrying(fleet, accepted(fleet, 7, 'checkout', 'tests')));
    await dashed(received(cardOf(page, 'tests')), 'Le llegará cuando salgas del modo copia de su terminal');
  });

  test('says on the dimmed card which machine it waits for', async ({ panel, page }) => {
    const fleet = shop();
    const sent = accepted(fleet, 7, 'checkout', 'tests');
    await openBoard(panel, page, carrying({ ...fleet, hosts: [{ ...fleet.hosts[0]!, status: 'error' }] }, sent));
    await expect(cardOf(page, 'tests')).toHaveClass(/\baway\b/);
    await dashed(received(cardOf(page, 'tests')), 'Le llegará cuando linux-box se conecte');
  });

  test('says that it waits for the agent of the window opened for it, and why that does not open', async ({ panel, page }) => {
    const fleet = shop();
    await openBoard(panel, page, carrying(fleet, accepted(fleet, 7, 'checkout', 'tests', { opens: 'again' })));
    const own = received(cardOf(page, 'tests'));
    await dashed(own, 'Le llegará cuando arranque su agente');

    panel.show(carrying(fleet, accepted(fleet, 7, 'checkout', 'tests', { opens: 'new', waiting: 'hay 4 agentes en curso' })));
    await dashed(own, 'Le llegará cuando arranque su agente: hay 4 agentes en curso');
  });

  test('says that it gets there at once when nothing holds it', async ({ panel, page }) => {
    const fleet = shop();
    await openBoard(panel, page, carrying(fleet, accepted(fleet, 7, 'checkout', 'tests', { status: 'delivering' })));
    await dashed(received(cardOf(page, 'tests')), 'Le llegará enseguida');
  });
});

test.describe('«Leer entero»', () => {
  const more = (of: Locator) => of.getByText('Leer entero ›');
  /** One line on a wide card, more than two on a narrow one. */
  const MIDDLING = 'El filtro por país ya está en la rama y las pruebas pasan, así que empiezo con el de la edad en cuanto lo mires.';

  test('shows on a message received only when there is more than what shows', async ({ panel, page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
    const fleet = shop();
    await openBoard(panel, page, carrying(fleet, mail(fleet, 7, 'checkout', 'tests'), mail(fleet, 8, 'checkout', 'docs', { text: ['uno', 'dos', 'tres'].join('\n') })));
    await expect(more(received(cardOf(page, 'docs')))).toBeVisible();
    await expect(more(received(cardOf(page, 'tests')))).toHaveCount(0);

    // What the hub cut has more, though what it sent fits.
    panel.show(carrying(fleet, mail(fleet, 7, 'checkout', 'tests', { cut: true })));
    await expect(more(received(cardOf(page, 'tests')))).toBeVisible();
  });

  test('follows the width of the card', async ({ panel, page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
    const fleet = shop();
    await openBoard(panel, page, carrying(fleet, mail(fleet, 7, 'checkout', 'tests', { text: MIDDLING })), { prefs: { mascots: true } });
    const own = received(cardOf(page, 'tests'));
    await expect(own).toBeVisible();
    // Against the excerpt itself, whatever the fonts of the machine make of the text.
    const agrees = async () => expect(await more(own).count()).toBe((await excerpt(own)).cut ? 1 : 0);
    await agrees();
    const wide = (await excerpt(own)).cut;

    await page.setViewportSize({ width: 320, height: 700 });
    await page.getByRole('tab', { name: /^En reposo/ }).click();
    await expect(more(own)).toBeVisible();
    await agrees();

    await page.setViewportSize({ width: 1400, height: 900 });
    await expect(more(own)).toHaveCount(wide ? 1 : 0);
    await agrees();
  });

  test('shows on a message that waits of ten lines, whose press does not open the detail', async ({ panel, page }) => {
    const fleet = shop();
    await openBoard(panel, page, writing(fleet, message(fleet, 7, 'checkout', 'tests', { text: LONG_TEXT }), message(fleet, 8, 'checkout', 'docs')));
    const own = cardOf(page, 'checkout');
    await expect(more(asked(own, 'tests'))).toBeVisible();
    await expect(asked(own, 'docs')).toBeVisible();
    await expect(more(asked(own, 'docs'))).toHaveCount(0);

    // Its press opens the conversation, which is closed to press the next one.
    const talk = page.getByRole('dialog', { name: /^Conversaci/ });
    for (const words of [asked(own, 'tests').getByText('Resumen del cambio'), asked(own, 'docs').getByText('Un recado para docs')]) {
      await words.click();
      await expect(talk).toBeVisible();
      await expect(page.locator('.tb-detail')).toHaveCount(0);
      await page.keyboard.press('Escape');
      await expect(talk).toHaveCount(0);
    }
    await expect(asked(own, 'docs').getByRole('button', { name: /^Quiere escribir a docs Un recado para docs$/ })).toBeVisible();
  });

  test('shows on a message that waits whose text goes past what is read of it, though what shows fits', async ({ panel, page }) => {
    const fleet = shop();
    await openBoard(panel, page, writing(fleet, message(fleet, 7, 'checkout', 'tests', { text: `hola${'\n'.repeat(1600)}adiós` })));
    const own = asked(cardOf(page, 'checkout'), 'tests');
    await expect(own.locator('.tb-msg-text')).toHaveText('hola');
    await expect(more(own)).toBeVisible();
  });
});

test('the questions an agent asks at once are not drawn as a message: a press on their words opens the detail', async ({ panel, page }) => {
  const fleet = shop({ tests: 'question' });
  await openBoard(panel, page, fleet);
  const pane = fleet.hosts[0]!.sessions[0]!.windows[1]!.panes[0]!.id;
  const asks = (text: string) => ({ text, options: [{ key: '1', label: 'Sí' }], multiple: false, freeText: false });
  const question = { ...asks('¿Seguimos?'), fingerprint: 'q', pane, kind: 'question', pages: { fingerprint: 'p', at: 0, message: 'Dos cosas antes de seguir', pages: [asks('¿Seguimos?'), asks('¿Con los datos de ayer?')] } };
  await page.route('**/api/tasks/questions', (route) => route.fulfill({ json: { questions: { [`tests ${pane}`]: question } } }));

  const words = cardOf(page, 'tests').getByText('Dos cosas antes de seguir');
  await expect(words).toBeVisible({ timeout: 10_000 });
  const box = (await words.boundingBox())!;
  await page.mouse.click(box.x + 5, box.y + box.height / 2);
  await expect(page.locator('.tb-detail')).toHaveAccessibleName('tests');
});

/** An envelope as it took off: where it starts and ends, how the card of «checkout» was, and whether a mascot was in the air. */
interface Envelope {
  from: { x: number; y: number };
  to: { x: number; y: number };
  at: number;
  sender?: string;
  jumping: boolean;
}

declare global {
  interface Window {
    envelopes?: Envelope[];
  }
}

/** Notes every envelope from now on, as it takes off; `stopping`: and holds it where it starts. */
async function watchMail(page: Page, { stopping = false } = {}): Promise<void> {
  await page.evaluate((stopping) => {
    const seen: Envelope[] = (window.envelopes = []);
    new MutationObserver((changes) => {
      for (const change of changes)
        for (const el of change.addedNodes) {
          if (!(el instanceof Element) || !el.matches('.tb-envelope')) continue;
          const run = el.getAnimations()[0]!;
          const middle = (time: number) => {
            run.currentTime = time;
            const { x, y, width, height } = el.getBoundingClientRect();
            return { x: x + width / 2, y: y + height / 2 };
          };
          run.pause();
          const to = middle(Number(run.effect!.getTiming().duration) - 0.01);
          const from = middle(0);
          if (!stopping) run.play();
          const sender = document.querySelector('.tb-card[data-task="checkout"]')?.closest('.tb-column')?.id;
          seen.push({ from, to, at: Date.now(), sender, jumping: !!document.querySelector('.tb-flyer') });
        }
    }).observe(document.querySelector('.tb')!, { subtree: true, childList: true });
  }, stopping);
}
const envelopes = (page: Page) => page.evaluate(() => window.envelopes!);
/** Waits for this many envelopes to have taken off. */
const flown = (page: Page, count: number) => expect.poll(async () => (await envelopes(page)).length).toBe(count);
/** Lets the grace the board gives itself as it appears pass: what arrives within it only counts as seen. */
const pastGrace = (page: Page) => page.waitForTimeout(1_100);
/** Longer than an envelope waits before it flies, when nothing holds it. */
const whileOneWouldLeave = (page: Page) => page.waitForTimeout(600);
const middle = async (of: Locator) => {
  const { x, y, width, height } = (await of.boundingBox())!;
  return { x: x + width / 2, y: y + height / 2 };
};
const mascot = (page: Page, id: string) => cardOf(page, id).locator(':scope > .tb-card-top > .mascot');
/** Within a few pixels of each other. */
function expectAt(point: { x: number; y: number }, there: { x: number; y: number }): void {
  expect(Math.abs(point.x - there.x)).toBeLessThan(4);
  expect(Math.abs(point.y - there.y)).toBeLessThan(4);
}
/** The mark of a message just arrived, drawn beside the mascot of what carries it. */
const marked = (of: Locator) =>
  of.evaluate((el) => {
    const on = el.querySelector(':scope > .tb-team-mascot') ?? el;
    return el.hasAttribute('data-mailed') && getComputedStyle(on, '::after').content !== 'none';
  });

/** The board on the shop's fleet, past its grace, watched. */
async function watched(panel: Panel, page: Page, fleet = shop(), options?: Parameters<Panel['open']>[1], watch?: Parameters<typeof watchMail>[1]) {
  await openBoard(panel, page, fleet, options);
  await pastGrace(page);
  await watchMail(page, watch);
  return fleet;
}

test.describe('the envelope of a message', () => {
  test('flies once from the mascot of its sender to that of its receiver when a rule lets it through, and leaves a mark there', async ({ panel, page }) => {
    const fleet = await watched(panel, page);
    const from = await middle(mascot(page, 'checkout'));
    const to = await middle(mascot(page, 'tests'));

    panel.show(carrying(fleet, accepted(fleet, 4, 'checkout', 'tests')));
    await flown(page, 1);
    const [envelope] = await envelopes(page);
    expectAt(envelope!.from, from);
    expectAt(envelope!.to, to);
    expect(envelope!.sender).toBe('tb-panel-working');
    await expect.poll(() => marked(cardOf(page, 'tests'))).toBe(true);
    expect(await marked(cardOf(page, 'checkout'))).toBe(false);
    await expect(page.locator('.tb-jumps')).toHaveCount(0);

    // The same message in the next lists, as it is pasted and once delivered.
    panel.show(carrying(fleet, accepted(fleet, 4, 'checkout', 'tests', { status: 'delivering' })));
    panel.show(carrying(fleet, mail(fleet, 4, 'checkout', 'tests', { endedAt: Date.now() })));
    await whileOneWouldLeave(page);
    expect(await envelopes(page)).toHaveLength(1);
    await expect(cardOf(page, 'tests')).not.toHaveAttribute('data-mailed', { timeout: 6_000 });
  });

  test('leaves once the card of its sender is back in its column, when the owner accepts it', async ({ panel, page }) => {
    const before = shop();
    const fleet = await watched(panel, page, writing(before, message(before, 7, 'checkout', 'tests')));
    await expect(column(page, 'needsOwner').locator('.tb-card[data-task="checkout"]')).toBeVisible();

    panel.show(carrying(writing(fleet), accepted(fleet, 7, 'checkout', 'tests')));
    await flown(page, 1);

    const [envelope] = await envelopes(page);
    expect(envelope).toMatchObject({ sender: 'tb-panel-working', jumping: false });
    expectAt(envelope!.from, await middle(mascot(page, 'checkout')));
    expectAt(envelope!.to, await middle(mascot(page, 'tests')));
  });

  test('flies after 3 s from where the card of its sender stays, while the owner has it in use', async ({ panel, page }) => {
    const before = shop();
    const fleet = await watched(panel, page, writing(before, message(before, 7, 'checkout', 'tests')));
    await cardOf(page, 'checkout').locator('.tb-more').click();
    await expect(page.locator('.menu')).toBeVisible();

    const accepts = Date.now();
    panel.show(carrying(writing(fleet), accepted(fleet, 7, 'checkout', 'tests')));
    await expect.poll(async () => (await envelopes(page)).length, { timeout: 8_000 }).toBe(1);

    const [envelope] = await envelopes(page);
    expect(envelope!.at - accepts).toBeGreaterThan(2_700);
    expect(envelope!.sender).toBe('tb-panel-needsOwner');
    expectAt(envelope!.from, await middle(mascot(page, 'checkout')));
  });

  test('lands on the small mascot of a folded team', async ({ panel, page }) => {
    const fleet = await watched(panel, page, teamBoard(), { prefs: { foldedBoardTeams: ['plan'] } });
    const mini = cardOf(page, 'plan').locator('.tb-team-mini > [data-mini="tests"]');

    panel.show(carrying(fleet, accepted(fleet, 4, 'plan', 'tests')));
    await flown(page, 1);

    expectAt((await envelopes(page))[0]!.to, await middle(mini));
    await expect(mini).toHaveAttribute('data-mailed');
    expect(await mini.evaluate((el) => getComputedStyle(el, '::after').content)).not.toBe('none');
  });

  test('lands on the row of an agent in its team, and on the head of the team for one behind «Ver 1 hecho»', async ({ panel, page }) => {
    const fleet = await watched(panel, page, teamBoard({ docs: 'done' }));
    const row = cardOf(page, 'plan').locator('.tb-team-row[data-task="tests"]');

    panel.show(carrying(fleet, accepted(fleet, 4, 'plan', 'tests')));
    await flown(page, 1);
    expectAt((await envelopes(page))[0]!.to, await middle(row.locator('.tb-team-mascot > .mascot')));
    await expect.poll(() => marked(row)).toBe(true);

    // `docs` is done and behind the button: its window is a shell, so the message names it.
    const docs: AgentRef = { ...end(fleet, 'tests'), window: '@3', pane: '%3', windowName: 'docs' };
    await expect(cardOf(page, 'plan').locator('.tb-team-old')).toHaveText('Ver 1 hecho');
    panel.show(carrying(fleet, accepted(fleet, 4, 'plan', 'tests'), accepted(fleet, 5, 'plan', 'tests', { to: docs })));
    await flown(page, 2);
    const head = (await cardOf(page, 'plan').locator('.tb-team-head').boundingBox())!;
    const { to } = (await envelopes(page))[1]!;
    expect(to.y).toBeGreaterThan(head.y);
    expect(to.y).toBeLessThan(head.y + head.height);
    expect(to.x).toBeGreaterThanOrEqual(head.x);
    expect(to.x).toBeLessThan(head.x + 60);
  });

  test('lands on the tab of a column a phone does not show, and does not fly between two of those', async ({ panel, page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    const fleet = shop();
    await openBoard(panel, page, fleet);
    await page.locator('#tb-tab-working').click();
    await expect(mascot(page, 'checkout')).toBeInViewport();
    await pastGrace(page);
    await watchMail(page);

    panel.show(carrying(fleet, accepted(fleet, 4, 'docs', 'tests')));
    await whileOneWouldLeave(page);
    expect(await envelopes(page)).toEqual([]);

    panel.show(carrying(fleet, accepted(fleet, 4, 'docs', 'tests'), accepted(fleet, 5, 'checkout', 'tests')));
    await flown(page, 1);
    const [envelope] = await envelopes(page);
    expectAt(envelope!.from, await middle(mascot(page, 'checkout')));
    const tab = (await page.locator('#tb-tab-resting').boundingBox())!;
    expectAt(envelope!.to, { x: tab.x + tab.width / 2, y: tab.y + tab.height - 12 });
  });

  test('flies to a receiver with no card yet when the message is delivered', async ({ panel, page }) => {
    const fleet = await watched(panel, page, shop({}, ['tests']));
    const opening = accepted(fleet, 4, 'checkout', 'tests', { to: unopened(fleet, 'tests', 'tests'), opens: 'new' });

    panel.show(carrying(fleet, opening));
    await whileOneWouldLeave(page);
    expect(await envelopes(page)).toEqual([]);

    const there = shop();
    panel.show(carrying(there, mail(there, 4, 'checkout', 'tests', { endedAt: Date.now() })));
    await flown(page, 1);
    expectAt((await envelopes(page))[0]!.to, await middle(mascot(page, 'tests')));
  });

  test('never flies to a receiver that still has no card when the message is delivered', async ({ panel, page }) => {
    const fleet = await watched(panel, page, shop({}, ['tests']));
    panel.show(carrying(fleet, accepted(fleet, 4, 'checkout', 'tests')));
    await whileOneWouldLeave(page);
    panel.show(carrying(fleet, mail(fleet, 4, 'checkout', 'tests')));
    await whileOneWouldLeave(page);

    const there = shop();
    panel.show(carrying(there, mail(there, 4, 'checkout', 'tests')));
    await expect(received(cardOf(page, 'tests'))).toBeVisible();
    await whileOneWouldLeave(page);
    expect(await envelopes(page)).toEqual([]);
    // The one that comes next does fly.
    panel.show(carrying(there, mail(there, 4, 'checkout', 'tests'), accepted(there, 5, 'docs', 'tests')));
    await flown(page, 1);
  });

  test('does not fly with reduced motion, and the message shows at its receiver', async ({ panel, page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const fleet = await watched(panel, page);

    panel.show(carrying(fleet, accepted(fleet, 4, 'checkout', 'tests')));
    await expect(received(cardOf(page, 'tests'))).toContainText('Un recado para tests');
    await whileOneWouldLeave(page);
    expect(await envelopes(page)).toEqual([]);
    await expect(cardOf(page, 'tests')).not.toHaveAttribute('data-mailed');

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    panel.show(carrying(fleet, accepted(fleet, 4, 'checkout', 'tests'), accepted(fleet, 5, 'docs', 'tests')));
    await flown(page, 1);
  });

  for (const [what, prefs] of [
    ['the mascots off', { mascots: false }],
    ['«Mascotas que saltan a la vez» at 0', { mascotJumps: 0 }],
  ] as const) {
    test(`does not fly with ${what}`, async ({ panel, page }) => {
      const fleet = await watched(panel, page, shop(), { prefs });

      panel.show(carrying(fleet, accepted(fleet, 4, 'checkout', 'tests')));
      await expect(received(cardOf(page, 'tests'))).toContainText('Un recado para tests');
      await whileOneWouldLeave(page);

      expect(await envelopes(page)).toEqual([]);
    });
  }

  test('flies with no more at once than «Mascotas que saltan a la vez», and every message shows', async ({ panel, page }) => {
    const fleet = await watched(panel, page, shop(), { prefs: { mascotJumps: 2 } });

    panel.show(carrying(fleet, accepted(fleet, 4, 'checkout', 'tests'), accepted(fleet, 5, 'tests', 'docs'), accepted(fleet, 6, 'docs', 'checkout')));
    for (const id of ['tests', 'docs', 'checkout']) await expect(received(cardOf(page, id))).toBeVisible();
    await whileOneWouldLeave(page);

    expect(await envelopes(page)).toHaveLength(2);
  });

  test('does not fly between two agents of one card', async ({ panel, page }) => {
    const fleet = await watched(panel, page);
    const within = accepted(fleet, 4, 'checkout', 'checkout', { to: { ...end(fleet, 'checkout'), pane: '%9' } });

    panel.show(carrying(fleet, within));
    await whileOneWouldLeave(page);
    expect(await envelopes(page)).toEqual([]);

    panel.show(carrying(fleet, within, accepted(fleet, 5, 'docs', 'tests')));
    await flown(page, 1);
  });

  test('does not fly for what arrived with the board closed, nor as it appears', async ({ panel, page }) => {
    const fleet = shop();
    await panel.open(fleet);
    panel.show(carrying(fleet, accepted(fleet, 4, 'checkout', 'tests')));
    await page.evaluate(() => (location.hash = '#/tasks'));
    await page.locator('.tb-columns').waitFor();
    await watchMail(page);
    // Within the grace the board gives itself.
    panel.show(carrying(fleet, accepted(fleet, 4, 'checkout', 'tests'), accepted(fleet, 5, 'docs', 'tests')));
    await expect(received(cardOf(page, 'tests'))).toContainText('Un recado para tests');
    await pastGrace(page);
    await whileOneWouldLeave(page);
    expect(await envelopes(page)).toEqual([]);

    panel.show(carrying(fleet, accepted(fleet, 6, 'tests', 'docs')));
    await flown(page, 1);
  });

  test('does not fly for what was accepted while the hub was out of reach', async ({ panel, page }) => {
    const fleet = shop();
    carrying(fleet);
    await watched(panel, page, fleet);
    // The hub has it by the time the panel connects again.
    fleet.agentMail = [accepted(fleet, 4, 'checkout', 'tests')];
    panel.drop();
    await expect(received(cardOf(page, 'tests'))).toBeVisible({ timeout: 10_000 });
    await pastGrace(page);

    expect(await envelopes(page)).toEqual([]);
  });

  test('does not fly once the board has closed while it waited for its sender', async ({ panel, page }) => {
    const before = shop();
    const fleet = await watched(panel, page, writing(before, message(before, 7, 'checkout', 'tests')));
    await cardOf(page, 'checkout').locator('.tb-more').click();
    panel.show(carrying(writing(fleet), accepted(fleet, 7, 'checkout', 'tests')));
    await whileOneWouldLeave(page);
    await page.evaluate(() => (location.hash = '#/'));
    await expect(page.locator('.tb-columns')).toHaveCount(0);
    await page.evaluate(() => (location.hash = '#/tasks'));
    await page.locator('.tb-columns').waitFor();
    await watchMail(page);
    await page.waitForTimeout(3_500);

    expect(await envelopes(page)).toEqual([]);
  });

  for (const [what, leave] of [
    ['the board closes', (page: Page) => page.evaluate(() => (location.hash = '#/'))],
    ['the board changes width', (page: Page) => page.setViewportSize({ width: 1100, height: 720 })],
  ] as const) {
    test(`leaves nothing behind when ${what} in the middle of its flight`, async ({ panel, page }) => {
      const fleet = await watched(panel, page, shop(), undefined, { stopping: true });
      panel.show(carrying(fleet, accepted(fleet, 4, 'checkout', 'tests')));
      await flown(page, 1);
      await expect(page.locator('.tb-jumps > .tb-envelope')).toHaveCount(1);

      await leave(page);

      await expect(page.locator('.tb-jumps, .tb-envelope')).toHaveCount(0);
      await expect(page.locator('[data-mailed]')).toHaveCount(0);
    });
  }
});
