import { type Page, expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});

test.beforeEach(async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Touch through Chrome');

  // Like an app opened from the home screen on iOS.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { value: true });
  });
});

async function pullDown(page: Page, x: number, y: number, step = 12) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', dy = 0) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y: y + dy, id: 1 }],
    });

  await touch('touchStart');
  for (let i = 1; i <= 10; i++) {
    await touch('touchMove', i * step);
    await page.waitForTimeout(16);
  }
  // The finger stops before it lifts, so a scroll does not fling on.
  await page.waitForTimeout(150);
  await touch('touchEnd');
}

const pageSizes = (page: Page) =>
  page.evaluate(() => ({
    scrollY: window.scrollY,
    overflow:
      document.documentElement.scrollHeight -
      document.documentElement.clientHeight,
  }));

test.describe('sidebar layout', () => {
  test.beforeEach(async ({ page }) => {
    await expectCleanHydration(page, '/pull-to-refresh');
  });

  test('a pull on the empty space under a short page refreshes', async ({
    page,
  }) => {
    const field = await page
      .getByRole('textbox', { name: 'Notes' })
      .boundingBox();
    const sizes = () => pageSizes(page);

    // Far under the content, but still in the page.
    expect(field!.y + field!.height).toBeLessThan(600);
    expect(await sizes()).toEqual({ scrollY: 0, overflow: 0 });

    await pullDown(page, 195, 600);

    await expect(page.getByText('Refreshed 1 times')).toBeVisible();
    expect(await sizes()).toEqual({ scrollY: 0, overflow: 0 });
  });

  test('a pull in a box that keeps its scrolling does not refresh', async ({
    page,
  }) => {
    const box = (await page.getByTestId('contained').boundingBox())!;

    await pullDown(page, box.x + box.width / 2, box.y + 10);

    // Wait longer than the spinner would show.
    await page.waitForTimeout(700);

    await expect(page.getByText('Refreshed 0 times')).toBeVisible();
  });

  test('a drag in a multiline field at its first line keeps the draft', async ({
    page,
  }) => {
    const field = page.getByRole('textbox', { name: 'Notes' });
    await field.fill(
      Array.from({ length: 30 }, (_, i) => `Line ${i + 1}`).join('\n'),
    );
    await field.evaluate((element) => {
      element.scrollTop = 0;
    });
    const box = (await field.boundingBox())!;

    await pullDown(page, box.x + box.width / 2, box.y + 10);

    await page.waitForTimeout(700);

    await expect(page.getByText('Refreshed 0 times')).toBeVisible();
    await expect(field).toHaveValue(/Line 30$/);
  });
});

test.describe('phone layout', () => {
  test('a pull on the empty space under a short page refreshes', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/pull-to-refresh/mobile');
    const text = (await page.getByText('Refreshed 0 times').boundingBox())!;
    // The phone layout scrolls a little on a short page, from its own
    // height and bottom padding. The pull must not change that.
    const before = await pageSizes(page);

    // Far under the content, but still in the page.
    expect(text.y + text.height).toBeLessThan(600);
    expect(before.scrollY).toBe(0);

    await pullDown(page, 195, 600);

    await expect(page.getByText('Refreshed 1 times')).toBeVisible();
    expect(await pageSizes(page)).toEqual(before);
  });
});

test.describe('long page', () => {
  // The touchmove listeners on `main` that are not passive. While one is
  // there, the browser waits for the page before a scroll starts.
  async function blockingListeners(page: Page) {
    const cdp = await page.context().newCDPSession(page);
    const { result } = await cdp.send('Runtime.evaluate', {
      expression: 'document.querySelector("main")',
    });
    const { listeners } = await cdp.send('DOMDebugger.getEventListeners', {
      objectId: result.objectId!,
    });
    return listeners.filter(
      (listener) => listener.type === 'touchmove' && !listener.passive,
    ).length;
  }

  test('only blocks scrolls at the top, and pulls again after a scroll back up', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/pull-to-refresh/long');

    expect(await blockingListeners(page)).toBe(1);

    // A drag up scrolls the page down.
    await pullDown(page, 195, 700, -40);

    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(0);

    await expect.poll(() => blockingListeners(page)).toBe(0);

    // A drag down scrolls back to the top. It is a scroll, not a pull.
    await pullDown(page, 195, 200, 60);

    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect.poll(() => blockingListeners(page)).toBe(1);
    await expect(page.getByText('Refreshed 0 times')).toBeVisible();

    await pullDown(page, 195, 300);

    await expect(page.getByText('Refreshed 1 times')).toBeVisible();
  });
});
