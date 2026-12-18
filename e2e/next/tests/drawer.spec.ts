import { type Locator, type Page, expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

// A phone on its side: wide enough for a drawer, with little height.
test.use({
  viewport: { width: 844, height: 390 },
  isMobile: true,
  hasTouch: true,
});

test.beforeEach(async ({ page }) => {
  await expectCleanHydration(page, '/drawer');
});

interface Point {
  x: number;
  y: number;
}

async function drag(page: Page, from: Point, to: Point) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', p?: Point) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: p ? [{ ...p, id: 1 }] : [],
    });
  await touch('touchStart', from);
  for (let i = 1; i <= 10; i++) {
    await touch('touchMove', {
      x: from.x + ((to.x - from.x) * i) / 10,
      y: from.y + ((to.y - from.y) * i) / 10,
    });
    await page.waitForTimeout(16);
  }
  // The finger stops before it lifts, so a scroll does not fling on.
  await page.waitForTimeout(150);
  await touch('touchEnd');
}

async function centerOf(locator: Locator) {
  const box = (await locator.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

// Waits until it has slid in, so a finger lands on it.
async function slidIn(drawer: Locator) {
  await expect(drawer).toHaveAttribute('data-enter');
  await expect
    .poll(() => drawer.evaluate((el) => el.getBoundingClientRect().x))
    .toBe(844 - 400);
}

async function openDrawer(page: Page, name: string, title: string | RegExp) {
  await page.getByRole('button', { name }).tap();
  const drawer = page.getByRole('dialog', { name: title });
  await slidIn(drawer);
  return drawer;
}

test('a swipe in a drawer opened from a drawer closes only that one', async ({
  page,
}) => {
  const drawer = await openDrawer(page, 'Edit Kari', 'Kari');
  const name = drawer.getByRole('textbox', { name: 'Name' });
  await name.fill('Unsaved');
  await drawer.getByRole('button', { name: 'Choose team' }).tap();
  const team = page.getByRole('dialog', { name: 'Team' });
  await slidIn(team);

  // Points off the screen are dropped, so it starts near the drawer's edge.
  const start = { x: 500, y: (await centerOf(page.getByTestId('team'))).y };
  await drag(page, start, { x: start.x + 230, y: start.y });
  await expect(team).toBeHidden();
  await expect(drawer).toBeVisible();
  await expect(drawer).toHaveJSProperty('style.transform', '');
  expect((await drawer.boundingBox())!.x).toBe(844 - 400);
  await expect(name).toHaveValue('Unsaved');
});

test('the focused field stays clear of the header and footer above a keyboard', async ({
  page,
}) => {
  const drawer = await openDrawer(page, 'Edit Kari', 'Kari');
  const notes = drawer.getByRole('textbox', { name: 'Notes' });
  await notes.tap();
  await expect(notes).toBeFocused();
  // A keyboard leaves 180px. The layout viewport stays, as on iOS.
  await page.evaluate(() => {
    const viewport = window.visualViewport!;
    Object.defineProperty(viewport, 'height', {
      configurable: true,
      value: 180,
    });
    Object.defineProperty(viewport, 'offsetTop', {
      configurable: true,
      value: 0,
    });
    viewport.dispatchEvent(new Event('resize'));
  });
  await expect
    .poll(() =>
      drawer.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        const field = el.querySelector('input:focus')!.getBoundingClientRect();
        const header = el.querySelector('header')!.getBoundingClientRect();
        const footer = el.querySelector('footer')!.getBoundingClientRect();
        const save = el.querySelector('footer button')!.getBoundingClientRect();
        return {
          top: rect.top,
          bottom: rect.bottom,
          fieldVisible:
            field.top >= header.bottom && field.bottom <= footer.top,
          saveVisible: save.top >= 0 && save.bottom <= 180,
        };
      }),
    )
    .toEqual({ top: 0, bottom: 180, fieldVisible: true, saveVisible: true });
});

test('touch scrolls wide content sideways, and swipes close only at its edge', async ({
  page,
}) => {
  const drawer = await openDrawer(page, 'Edit Kari', 'Kari');
  const body = drawer.locator('section').first();
  // The middle of the wide box is off the screen.
  const start = { x: 600, y: (await centerOf(page.getByTestId('wide'))).y };
  await drag(page, start, { x: start.x - 200, y: start.y });
  await expect
    .poll(() => body.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(100);
  await expect(drawer).toBeVisible();

  // Scrolled back to the start, a swipe toward the edge closes it.
  await body.evaluate((el) => (el.scrollLeft = 0));
  await drag(page, start, { x: start.x + 200, y: start.y });
  await expect(drawer).toBeHidden();
});

test('a long title leaves the form, the footer and the close button in reach', async ({
  page,
}) => {
  const drawer = await openDrawer(page, 'Edit long', /^A very long row name/);
  const title = drawer.getByRole('heading');
  expect((await title.boundingBox())!.height).toBeLessThanOrEqual(390 * 0.3);
  // The whole title can still be read.
  await expect
    .poll(() => title.evaluate((el) => el.scrollHeight > el.clientHeight))
    .toBe(true);

  const close = drawer.getByRole('button', { name: 'Close' });
  await expect(close).toBeInViewport();
  const name = drawer.getByRole('textbox', { name: 'Name' });
  await name.scrollIntoViewIfNeeded();
  await name.tap();
  await expect(name).toBeFocused();
  await expect(name).toBeInViewport();
  const save = drawer.getByRole('button', { name: 'Save' });
  await save.scrollIntoViewIfNeeded();
  await expect(save).toBeInViewport();
  await save.tap();
  await expect(drawer).toBeHidden();
});
