import { type Locator, type Page, expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});

const rectOf = (element: Locator) =>
  element.evaluate((el) => {
    const { top, bottom, left, right, height } = el.getBoundingClientRect();
    return { top, bottom, left, right, height };
  });

// The keyboard in iOS covers the window and does not make it smaller. Only
// the visual viewport tells.
async function openKeyboard(page: Page, keyboard: number, scale = 1) {
  await page.evaluate(
    (viewport) => {
      for (const [key, value] of Object.entries(viewport)) {
        Object.defineProperty(window.visualViewport!, key, {
          configurable: true,
          value,
        });
      }
      window.visualViewport!.dispatchEvent(new Event('resize'));
    },
    { height: 844 - keyboard, offsetTop: 0, scale },
  );
}

async function drag(page: Page, from: number, to: number, hold = 150) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y = 0) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: 195, y, id: 1 }],
    });

  await touch('touchStart', from);
  for (let i = 1; i <= 10; i++) {
    await touch('touchMove', from + ((to - from) * i) / 10);
    await page.waitForTimeout(16);
  }
  // Still before it lifts, so a scroll does not fling on.
  await page.waitForTimeout(hold);
  return () => touch('touchEnd');
}

test.describe('a page that scrolls with the window', () => {
  test.beforeEach(async ({ page }) => {
    await expectCleanHydration(page, '/mobile-page');
  });

  test('the large title moves to the bar, and a tap on it goes to the top', async ({
    page,
  }) => {
    const bar = page.locator('header');
    const small = bar.getByText('Messages');
    const line = () =>
      bar.evaluate((el) => getComputedStyle(el).borderBottomColor);

    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(small.locator('..')).toHaveCSS('opacity', '0');
    const noLine = await line();

    // Under the bar, but the large title still shows.
    await page.evaluate(() => window.scrollTo(0, 10));
    await expect.poll(line).not.toBe(noLine);
    await expect(small.locator('..')).toHaveCSS('opacity', '0');

    await page.evaluate(() => window.scrollTo(0, 400));
    await expect(small.locator('..')).toHaveCSS('opacity', '1');
    expect((await rectOf(bar)).top).toBe(0);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);

    await bar.tap();

    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(small.locator('..')).toHaveCSS('opacity', '0');
    await expect.poll(line).toBe(noLine);
  });

  test('the toolbar never hides the end, also over the keyboard', async ({
    page,
  }) => {
    const toolbar = page.getByTestId('page').locator('> div').last();
    const last = page.getByText('Row 40');
    const toEnd = () =>
      page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

    expect((await rectOf(toolbar)).bottom).toBe(844);
    await toEnd();
    expect((await rectOf(last)).bottom).toBeLessThanOrEqual(
      (await rectOf(toolbar)).top,
    );

    await openKeyboard(page, 336);
    await toEnd();
    expect((await rectOf(toolbar)).bottom).toBeCloseTo(508, 0);
    expect((await rectOf(last)).bottom).toBeLessThanOrEqual(
      (await rectOf(toolbar)).top,
    );
    await page.evaluate(() => window.scrollTo(0, 0));
    expect((await rectOf(toolbar)).bottom).toBeCloseTo(508, 0);

    // Pinch zoom is no keyboard.
    await openKeyboard(page, 336, 2);
    expect((await rectOf(toolbar)).bottom).toBe(844);
  });

  test('a short page fills the screen, and a pull under it refreshes', async ({
    page,
    browserName,
  }) => {
    await page.getByRole('button', { name: 'Shorter' }).tap();
    await expect(page.getByText('Row 3', { exact: true })).toBeHidden();

    expect((await rectOf(page.getByTestId('page'))).height).toBe(844);
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight),
    ).toBe(844);

    test.skip(browserName !== 'chromium', 'Touch through Chrome');
    const lift = await drag(page, 600, 740);
    await lift();

    await expect(
      page.locator('main, section').getByText('Refreshed 1 times').last(),
    ).toBeVisible();
  });

  test('a link that gets focus is not behind the bars', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Safari does not Tab to links');
    const bar = page.locator('header');
    const toolbar = page.getByTestId('page').locator('> div').last();
    const focused = page.locator('a:focus');
    await page.getByRole('link', { name: 'Row 1', exact: true }).focus();

    // Far enough to go past both bars. The page can scroll smoothly.
    for (let i = 0; i < 32; i++) {
      await page.keyboard.press('Tab');
      const { top } = await rectOf(toolbar);
      await expect
        .poll(async () => (await rectOf(focused)).bottom)
        .toBeLessThanOrEqual(top);
    }
    for (let i = 0; i < 32; i++) {
      await page.keyboard.press('Shift+Tab');
      const { bottom } = await rectOf(bar);
      await expect
        .poll(async () => (await rectOf(focused)).top)
        .toBeGreaterThanOrEqual(bottom);
    }
  });

  test('the content can be selected, and the bars can not', async ({
    page,
  }) => {
    const selected = async (element: Locator) => {
      await element.dblclick();
      return page.evaluate(() => {
        const text = String(window.getSelection());
        window.getSelection()?.empty();
        return text.trim();
      });
    };

    expect(await selected(page.getByRole('heading', { level: 1 }))).toBe('');
    expect(await selected(page.getByText('Refreshed 0 times').last())).toBe('');
    expect(await selected(page.getByText('A note'))).toBe('note');

    const field = page.getByRole('textbox', { name: 'Reply' });
    await field.tap();
    await page.keyboard.type('Hello');
    await expect(field).toHaveValue('Hello');
  });
});

test('the bar is see-through with a blur, and can be solid', async ({
  page,
}) => {
  const look = () =>
    page
      .locator('header')
      .first()
      .evaluate((el) => {
        const { backgroundColor, backdropFilter } = getComputedStyle(el);
        return { backgroundColor, backdropFilter };
      });

  await expectCleanHydration(page, '/mobile-page');
  const blurred = await look();
  expect(blurred.backdropFilter).toContain('blur(22px)');
  expect(blurred.backgroundColor).toContain('0.86');

  await expectCleanHydration(page, '/mobile-page/sheet');
  expect(await look()).toEqual({
    backgroundColor: 'rgb(255, 255, 255)',
    backdropFilter: 'none',
  });
});

test('a tap on the status bar leaves the page under a sheet alone', async ({
  page,
}) => {
  await expectCleanHydration(page, '/mobile-page/sheet');
  // The sheet locks the page, which can also change `scrollY`.
  const top = async () => (await rectOf(page.getByText('File 60'))).top;
  const tapStatusBar = () =>
    page.evaluate(() => window.dispatchEvent(new Event('status-bar-tap')));
  await page.evaluate(() => window.scrollTo(0, 300));

  for (const [open, close] of [
    ['Sheet', 'Close'],
    ['Dialog', 'Done'],
  ]) {
    await page.getByRole('button', { name: open }).tap();
    const button = page.getByRole('dialog').getByRole('button', {
      name: close,
    });
    await expect(button).toBeVisible();
    const before = await top();

    await tapStatusBar();
    // Longer than a smooth scroll needs to start.
    await page.waitForTimeout(300);
    expect(await top()).toBe(before);

    await button.tap();
    await expect(page.getByRole('dialog')).toBeHidden();
  }

  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(300);
  await tapStatusBar();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test.describe('content that scrolls itself', () => {
  test.beforeEach(async ({ page }) => {
    await expectCleanHydration(page, '/mobile-page/chat');
  });

  const fromEnd = (page: Page) =>
    page
      .getByRole('log')
      .evaluate((el) =>
        Math.round(el.scrollHeight - el.scrollTop - el.clientHeight),
      );

  test('the page is as tall as the screen, and stays at the end', async ({
    page,
  }) => {
    const root = page.getByTestId('page');
    const latest = page.getByRole('button', { name: 'Latest' });

    expect((await rectOf(root)).height).toBe(844);
    expect(await fromEnd(page)).toBe(0);

    await page.getByRole('button', { name: 'Send' }).tap();
    await expect(page.getByText('Message 61')).toBeInViewport();
    expect(await fromEnd(page)).toBe(0);

    await page.getByRole('button', { name: 'Picture' }).tap();
    await expect(page.getByAltText('The beach')).toHaveJSProperty(
      'complete',
      true,
    );
    await expect.poll(() => fromEnd(page)).toBe(0);

    await openKeyboard(page, 336);
    await expect.poll(() => fromEnd(page)).toBe(0);
    expect((await rectOf(page.getByRole('log'))).bottom).toBeLessThan(508);
    await expect(latest).toBeHidden();
  });

  test('it stays where the user reads, until they go back to the end', async ({
    page,
  }) => {
    const log = page.getByRole('log');
    const latest = page.getByRole('button', { name: 'Latest' });
    const top = () => log.evaluate((el) => el.scrollTop);

    await log.evaluate((el) => el.scrollBy(0, -200));
    await expect(latest).toBeVisible();
    const before = await top();
    await page.getByRole('button', { name: 'Send' }).tap();
    await expect(page.getByText('Message 61')).toBeAttached();
    expect(await top()).toBe(before);

    await latest.tap();
    await expect(latest).toBeHidden();
    await expect.poll(() => fromEnd(page)).toBe(0);
    await page.getByRole('button', { name: 'Send' }).tap();
    await expect(page.getByText('Message 62')).toBeInViewport();

    await page.getByRole('button', { name: 'Top' }).tap();
    await expect.poll(top).toBe(0);
    await expect(latest).toBeVisible();
  });

  test('what the user unfolds stays in place', async ({ page }) => {
    const summary = page.getByText('Older');
    const { top } = await rectOf(summary);

    await summary.tap();

    await expect(page.getByText('From last year')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Latest' })).toBeVisible();
    expect((await rectOf(summary)).top).toBe(top);
  });

  test('new content does not move the list under a finger', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Touch through Chrome');
    const lift = await drag(page, 400, 425);
    const distance = await fromEnd(page);
    expect(distance).toBeGreaterThan(0);
    expect(distance).toBeLessThan(40);

    await page.evaluate(() => {
      document.querySelector('[role="log"]')!.append('One more line');
    });
    await expect.poll(() => fromEnd(page)).toBeGreaterThan(distance);

    // Still near the end, so it follows again.
    await lift();
    await expect.poll(() => fromEnd(page)).toBe(0);
  });
});
