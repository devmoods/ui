// The rows of ListGroup with a finger, a mouse and a keyboard. Touches go
// through Chrome's own input, so it scrolls and clicks like on a phone.
import {
  expect,
  type Locator,
  type Page,
  type TestInfo,
  test,
} from '@playwright/test';

import { canaryThemes } from './helpers';

interface Point {
  x: number;
  y: number;
}

async function openStory(page: Page) {
  await canaryThemes[0].use(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/components/ListGroup');

  return page.getByRole('list', { name: 'Messages' });
}

const rowOf = (list: Locator, name: string) =>
  list.getByRole('listitem').filter({ hasText: name });

async function finger(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (
    type: 'touchStart' | 'touchMove' | 'touchEnd',
    points: Point[],
  ) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(({ x, y }) => ({ x, y, id: 1 })),
    });

  const down = (point: Point) => touch('touchStart', [point]);
  const up = () => touch('touchEnd', []);

  const move = async (from: Point, dx: number, dy = 0) => {
    for (let step = 1; step <= 10; step++) {
      await touch('touchMove', [
        { x: from.x + (dx * step) / 10, y: from.y + (dy * step) / 10 },
      ]);
      await page.waitForTimeout(16);
    }
  };

  return {
    down,
    move,
    up,
    tap: ({ x, y }: Point) =>
      cdp.send('Input.synthesizeTapGesture', { x, y, duration: 50 }),
    swipe: async (from: Point, dx: number, dy = 0) => {
      await down(from);
      await move(from, dx, dy);
      // Held still, so it is not a flick.
      await page.waitForTimeout(150);
      await up();
    },
  };
}

/** A point in the row, `fromEnd` px from its right edge. */
async function pointIn(row: Locator, fromEnd = 60) {
  await row.scrollIntoViewIfNeeded();
  const box = (await row.boundingBox())!;

  return { x: box.x + box.width - fromEnd, y: box.y + box.height / 2 };
}

const isProject =
  (project: string) =>
  // Playwright needs the fixtures here, also when none is used.
  // eslint-disable-next-line no-empty-pattern
  ({}: object, testInfo: TestInfo) => {
    test.skip(testInfo.project.name !== project, `Only on a ${project}`);
  };

test.describe('with a finger', () => {
  test.beforeEach(isProject('phone'));

  test('a swipe shows the actions, and a tap or a swipe back closes them', async ({
    page,
  }) => {
    const list = await openStory(page);
    const touch = await finger(page);
    const row = rowOf(list, 'Kari');
    const archive = row.getByRole('button', { name: 'Archive', exact: true });
    const start = await pointIn(row);

    await touch.swipe(start, -130);

    await expect(row).toHaveAttribute('data-swipe-row', 'open');
    await expect(archive).toBeVisible();

    // The labels are not cut, and the last button ends where the list does.
    const labels = await row
      .locator('button[data-intent]:not([hidden]) > span:last-child')
      .evaluateAll((spans) =>
        spans.map((span) => span.scrollWidth <= span.clientWidth),
      );

    expect(labels).toEqual([true, true, true]);

    const listBox = (await list.boundingBox())!;

    await expect
      .poll(async () => {
        const box = (await archive.boundingBox())!;
        return Math.round(box.x + box.width - listBox.x - listBox.width);
      })
      .toBeCloseTo(0, -1);

    // The first swipe right only closes.
    await touch.swipe({ x: listBox.x + 20, y: start.y }, 150);

    await expect(row).toHaveAttribute('data-swipe-row', '');
    await expect(archive).toHaveCount(0);

    await touch.swipe(start, -130);

    await expect(row).toHaveAttribute('data-swipe-row', 'open');

    // A tap on another row closes, and does not open that row.
    await touch.tap(await pointIn(rowOf(list, 'Ola'), 150));

    await expect(row).toHaveAttribute('data-swipe-row', '');
    expect(new URL(page.url()).hash).toBe('');

    await expect(archive).toHaveCount(0);

    await page.waitForTimeout(300);
    await touch.tap(await pointIn(rowOf(list, 'Ola'), 150));

    await expect(page).toHaveURL(/#message-2$/);
  });

  test('only one row is open, and a scroll closes it', async ({ page }) => {
    const list = await openStory(page);
    const touch = await finger(page);
    const kari = rowOf(list, 'Kari');
    const nora = rowOf(list, 'Nora');

    await touch.swipe(await pointIn(kari), -130);

    await expect(kari).toHaveAttribute('data-swipe-row', 'open');

    await touch.swipe(await pointIn(nora), -130);

    await expect(nora).toHaveAttribute('data-swipe-row', 'open');
    await expect(kari).toHaveAttribute('data-swipe-row', '');

    const before = await page.evaluate(() => window.scrollY);
    await touch.swipe(await pointIn(rowOf(list, 'Ola'), 200), 0, -120);

    await expect(nora).toHaveAttribute('data-swipe-row', '');
    // The browser scrolls, also when the finger lands on a row.
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(before);
  });

  test('a long swipe runs its action', async ({ page }) => {
    const list = await openStory(page);
    const touch = await finger(page);
    const row = rowOf(list, 'Kari');
    const start = await pointIn(row, 30);

    await touch.down(start);
    await touch.move(start, -310);

    await expect(row.locator('[data-full]')).toBeVisible();
    await expect(row).toHaveCount(1);

    await touch.up();

    await expect(row).toHaveCount(0);
    await expect(list.getByRole('listitem')).toHaveCount(3);
  });

  test('a long press opens the menu, and not the link', async ({ page }) => {
    const list = await openStory(page);
    const touch = await finger(page);
    const row = rowOf(list, 'Ola');
    const menu = page.getByRole('menu', { name: 'Actions Ola Hansen' });

    await touch.down(await pointIn(row, 200));

    await expect(menu).toBeVisible();

    await page.waitForTimeout(300);
    await touch.up();
    await page.waitForTimeout(500);

    await expect(menu).toBeVisible();
    expect(new URL(page.url()).hash).toBe('');

    await touch.tap((await centerOf(menu.getByText('Unread')))!);

    await expect(menu).toBeHidden();
    await expect(row).toContainText('New');
  });

  test('a row that opened a page stays lit, and fades on the way back', async ({
    page,
  }) => {
    await openStory(page);
    const touch = await finger(page);
    const row = page
      .getByRole('list', { name: 'Trips' })
      .getByRole('listitem')
      .filter({ hasText: 'Kyoto' });
    const background = () =>
      row.evaluate((element) => getComputedStyle(element).backgroundColor);
    const atRest = await background();

    await touch.tap(await pointIn(row, 150));
    const back = page.getByRole('button', { name: 'Back to the trips' });

    await expect(back).toBeVisible();

    // Inert, so it is not found by role.
    const lit = page.locator('li[data-lit]');

    await expect(lit).toContainText('Kyoto');
    expect(
      await lit.evaluate(
        (element) => getComputedStyle(element).backgroundColor,
      ),
    ).not.toBe(atRest);

    await back.click();

    await expect(lit).toHaveCount(0);
    expect(await background()).toBe(atRest);
  });
});

async function centerOf(locator: Locator) {
  const box = (await locator.boundingBox())!;

  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test.describe('with a mouse and a keyboard', () => {
  test.beforeEach(isProject('desktop'));

  test('a flush list with a header reaches the edges of its panel', async ({
    page,
  }) => {
    await openStory(page);
    const list = page.getByRole('list', { name: 'With a header' });
    const heading = page.getByRole('heading', { name: 'With a header' });

    const edges = await list.evaluate((element) => {
      const panel = element.closest('[data-list-group-bleed]')!;
      const { left, right } = element.getBoundingClientRect();
      const outer = panel.getBoundingClientRect();
      const border = parseFloat(getComputedStyle(panel).borderLeftWidth);

      return [left - outer.left - border, outer.right - border - right];
    });

    expect(edges[0]).toBeCloseTo(0, 0);
    expect(edges[1]).toBeCloseTo(0, 0);

    // The heading, the text of a row and the note start at the same place.
    const starts = await Promise.all(
      [
        heading,
        list.getByText('Refunds'),
        page.getByText('The header lines'),
      ].map(async (part) => (await part.first().boundingBox())!.x),
    );

    expect(Math.max(...starts) - Math.min(...starts)).toBeLessThan(1);
  });

  test('a right click opens the menu where the mouse is', async ({ page }) => {
    const list = await openStory(page);
    const row = rowOf(list, 'Kari');
    const point = await pointIn(row, 200);

    await page.mouse.click(point.x, point.y, { button: 'right' });
    const menu = page.getByRole('menu', { name: 'Actions Kari Nordmann' });

    await expect(menu).toBeVisible();

    const box = (await menu.boundingBox())!;

    expect(Math.abs(box.x - point.x)).toBeLessThan(12);
    expect(Math.abs(box.y - point.y)).toBeLessThan(12);

    // A click outside only closes it.
    const other = await pointIn(rowOf(list, 'Emil'), 40);
    await page.mouse.click(other.x, other.y);

    await expect(menu).toBeHidden();
    expect(new URL(page.url()).hash).toBe('');
  });

  test('the menu button shows with focus, and gets focus back', async ({
    page,
  }) => {
    const list = await openStory(page);
    const row = rowOf(list, 'Kari');
    const button = row.getByRole('button', { name: 'Actions Kari Nordmann' });
    const menu = page.getByRole('menu', { name: 'Actions Kari Nordmann' });
    await row.getByRole('link').focus();

    expect((await button.boundingBox())!.width).toBeLessThan(2);

    await page.keyboard.press('Tab');

    await expect(button).toBeFocused();
    expect((await button.boundingBox())!.width).toBe(44);

    await page.keyboard.press('Enter');

    await expect(menu).toBeVisible();

    await page.keyboard.press('Escape');

    await expect(menu).toBeHidden();
    await expect(button).toBeFocused();
  });

  test('arrow keys and Enter choose in the menu', async ({ page }) => {
    const list = await openStory(page);
    const row = rowOf(list, 'Kari');
    const menu = page.getByRole('menu', { name: 'Actions Kari Nordmann' });
    await row.getByRole('button', { name: 'Actions Kari Nordmann' }).focus();
    await page.keyboard.press('Enter');

    await expect(menu.getByText('Read')).toBeFocused();

    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');

    await expect(menu.getByText('Archive')).toBeFocused();

    await page.keyboard.press('Enter');

    await expect(row).toHaveCount(0);
  });

  test('the menu opens at its button in right to left too', async ({
    page,
  }) => {
    const list = await openStory(page);
    await page.evaluate(() => {
      document.dir = 'rtl';
    });
    const row = rowOf(list, 'Kari');
    const button = row.getByRole('button', { name: 'Actions Kari Nordmann' });
    await row.getByRole('link').focus();
    await page.keyboard.press('Tab');

    await expect(button).toBeFocused();

    const { x: left, width } = (await button.boundingBox())!;

    expect(left - (await row.boundingBox())!.x).toBeLessThan(12);

    await page.keyboard.press('Enter');
    const menu = page.getByRole('menu', { name: 'Actions Kari Nordmann' });

    await expect(menu).toBeVisible();

    const box = (await menu.boundingBox())!;

    // One of its sides is at the same side of the button.
    expect(
      Math.min(
        Math.abs(box.x - left),
        Math.abs(box.x + box.width - left - width),
      ),
    ).toBeLessThan(2);
  });
});
