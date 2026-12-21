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

// Touch goes through the Chrome DevTools Protocol. WebKit runs only the
// keyboard tests (see playwright.config.ts).
const touchTest = (
  name: string,
  body: (args: { page: Page }) => Promise<void>,
) =>
  test(name, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Touch through Chrome');

    await body({ page });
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

touchTest(
  'a swipe in a drawer opened from a drawer closes only that one',
  async ({ page }) => {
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
  },
);

for (const [button, title, height] of [
  ['Edit Kari', 'Kari', 180],
  // A title of many lines leaves room for the field even at 150px.
  ['Edit long', /^A very long row name/, 150],
] as const) {
  touchTest(
    `the focused field stays clear of the header and footer above a keyboard, ${button}`,
    async ({ page }) => {
      const drawer = await openDrawer(page, button, title);
      const notes = drawer.getByRole('textbox', { name: 'Notes' });
      await notes.scrollIntoViewIfNeeded();
      await notes.tap();

      await expect(notes).toBeFocused();

      // A keyboard leaves little room. The layout viewport stays, as on iOS.
      await page.evaluate((visible) => {
        const viewport = window.visualViewport!;
        Object.defineProperty(viewport, 'height', {
          configurable: true,
          value: visible,
        });
        Object.defineProperty(viewport, 'offsetTop', {
          configurable: true,
          value: 0,
        });
        viewport.dispatchEvent(new Event('resize'));
      }, height);

      await expect
        .poll(() =>
          drawer.evaluate((el, visible) => {
            const rect = el.getBoundingClientRect();
            const input = el.querySelector('input:focus')!;
            const field = input.getBoundingClientRect();
            const header = el.querySelector('header')!.getBoundingClientRect();
            const footer = el.querySelector('footer')!.getBoundingClientRect();
            const save = el
              .querySelector('footer button')!
              .getBoundingClientRect();
            const x = field.left + field.width / 2;
            return {
              top: rect.top,
              bottom: rect.bottom,
              fieldVisible:
                field.top >= header.bottom && field.bottom <= footer.top,
              // A tap at its top or bottom edge goes to the field.
              fieldTapped:
                el.ownerDocument.elementFromPoint(x, field.top + 2) === input &&
                el.ownerDocument.elementFromPoint(x, field.bottom - 2) ===
                  input,
              saveVisible: save.top >= 0 && save.bottom <= visible,
            };
          }, height),
        )
        .toEqual({
          top: 0,
          bottom: height,
          fieldVisible: true,
          fieldTapped: true,
          saveVisible: true,
        });
    },
  );
}

test('a keyboard can scroll a long title and go on to the form', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Edit long' }).click();
  const drawer = page.getByRole('dialog', { name: /^A very long row name/ });
  await slidIn(drawer);
  const title = drawer.getByRole('heading');
  const isFocused = (locator: Locator) =>
    locator.evaluate((el) => el === document.activeElement);

  // Focus stays in the drawer, so Tab comes round to the title.
  for (let i = 0; i < 6 && !(await isFocused(title)); i++) {
    await page.keyboard.press('Tab');
  }

  await expect(title).toBeFocused();
  await expect(title).toHaveCSS('outline-style', 'solid');

  await page.keyboard.press('End');

  await expect
    .poll(() =>
      title.evaluate(
        (el) => el.scrollTop + el.clientHeight >= el.scrollHeight - 1,
      ),
    )
    .toBe(true);

  const name = drawer.getByRole('textbox', { name: 'Name' });

  for (let i = 0; i < 3 && !(await isFocused(name)); i++) {
    await page.keyboard.press('Tab');
  }

  await expect(name).toBeFocused();
});

test('a short title is not in the tab order', async ({ page }) => {
  const drawer = await openDrawer(page, 'Edit Kari', 'Kari');

  await expect(drawer.getByRole('heading')).not.toHaveAttribute('tabindex');
});

touchTest(
  'touch scrolls wide content sideways, and swipes close only at its edge',
  async ({ page }) => {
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
  },
);

touchTest(
  'a long title leaves the form, the footer and the close button in reach',
  async ({ page }) => {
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
  },
);
