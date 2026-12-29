import { expect, type Page, test } from '@playwright/test';

import { waitForHydration } from './helpers';

// On a phone the header of the sidebar layout slides away while the page
// scrolls down, and comes back when it scrolls up. It stays while it has
// keyboard focus or an open popup. On larger screens it stays.

const header = '.test-header';

async function load(page: Page, path = '/header-scroll') {
  await page.goto(path);
  await waitForHydration(page);
}

async function scrollTo(page: Page, top: number) {
  await page.evaluate((y) => window.scrollTo(0, y), top);
}

// The bottom edge of the header: 0 when it is out of view. Polled, as the
// header moves on the next frame after a scroll. The page turns off the
// slide, so each value is where the header ends up.
function headerBottom(page: Page) {
  return expect.poll(async () => {
    const box = (await page.locator(header).boundingBox())!;
    return Math.round(box.y + box.height);
  });
}

test.describe('on a phone', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });

  test('the header slides away on scroll down and comes back on scroll up', async ({
    page,
  }) => {
    await load(page);
    const height = (await page.locator(header).boundingBox())!.height;

    await scrollTo(page, 1000);

    await headerBottom(page).toBe(0);

    await scrollTo(page, 900);

    await headerBottom(page).toBe(Math.round(height));
  });

  // In a <header>, after a hidden element. The header is measured, not the
  // hidden element, and moves.
  test('a wrapped header stays near the top and slides away further down', async ({
    page,
  }) => {
    await load(page, '/header-scroll/wrapped');
    const height = (await page.locator(header).boundingBox())!.height;

    await scrollTo(page, 20);
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(resolve)),
    );

    await expect(page.locator(header)).not.toHaveAttribute(
      'data-scrolled-away',
    );

    await headerBottom(page).toBe(Math.round(height));

    await scrollTo(page, 1000);

    await headerBottom(page).toBe(0);
  });

  test('Tab to the hidden header shows it', async ({ page, browserName }) => {
    await load(page);
    await scrollTo(page, 1000);

    await headerBottom(page).toBe(0);

    await page.locator('body').focus();
    // Safari skips buttons on Tab, unless Option is held.
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');

    await expect(page.locator(`${header} button`).first()).toBeFocused();

    await headerBottom(page).toBeGreaterThan(0);
  });

  test('the header stays while a popup from it is open', async ({ page }) => {
    await load(page);
    await page.locator('#account').tap();

    await expect(page.getByRole('menuitem', { name: 'Log out' })).toBeVisible();

    await scrollTo(page, 1000);

    await expect(page.locator('#account')).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    await expect(page.locator(header)).toHaveAttribute('data-scrolled-away');

    await headerBottom(page).toBeGreaterThan(0);
  });
});

// Two frames, so the layout has seen the last scroll.
async function nextFrames(page: Page) {
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
}

// A page locked like Ariakit does on iOS. Scrolled back smoothly, as a
// browser may do, the header must not change on the way back. Not scrolled
// back at all, the page is at the top, so the header must show.
test.describe('on a phone, after a page lock', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });

  test('a smooth scroll back leaves the header as it was', async ({ page }) => {
    await load(page);
    const height = (await page.locator(header).boundingBox())!.height;
    await scrollTo(page, 1000);

    await headerBottom(page).toBe(0);

    await scrollTo(page, 900);

    await headerBottom(page).toBe(Math.round(height));

    await page.evaluate(() => {
      Object.assign(document.body.style, {
        position: 'fixed',
        top: '-900px',
        left: '0',
        right: '0',
      });
    });

    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

    await nextFrames(page);
    // Records each change of the header, and lets the page go in the same
    // task, like Ariakit.
    await page.evaluate(() => {
      const element = document.querySelector('.test-header')!;
      const changes: boolean[] = [];
      (window as unknown as { changes: boolean[] }).changes = changes;
      new MutationObserver(() =>
        changes.push(element.hasAttribute('data-scrolled-away')),
      ).observe(element, { attributeFilter: ['data-scrolled-away'] });
      Object.assign(document.body.style, {
        position: '',
        top: '',
        left: '',
        right: '',
      });
      window.scrollTo({ top: 900, behavior: 'smooth' });
    });

    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(900);

    await nextFrames(page);

    expect(
      await page.evaluate(
        () => (window as unknown as { changes: boolean[] }).changes,
      ),
    ).toEqual([]);

    await headerBottom(page).toBe(Math.round(height));
  });

  test('the header comes back when nothing scrolls the page back', async ({
    page,
  }) => {
    await load(page);
    const height = (await page.locator(header).boundingBox())!.height;
    await scrollTo(page, 1000);

    await headerBottom(page).toBe(0);

    await page.evaluate(() => {
      Object.assign(document.body.style, {
        position: 'fixed',
        top: '-1000px',
        left: '0',
        right: '0',
      });
    });

    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

    await nextFrames(page);
    await page.evaluate(() => {
      Object.assign(document.body.style, {
        position: '',
        top: '',
        left: '',
        right: '',
      });
    });

    await headerBottom(page).toBe(Math.round(height));

    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
});

test.describe('on an iPhone', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });

  // Ariakit locks the page with a fixed body on iOS, so the page jumps to
  // the top while a Modal is open, and back when it closes.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'platform', { get: () => 'iPhone' });
      Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 });
    });
  });

  test('a Modal leaves the header as it was', async ({ page }) => {
    await load(page);
    const height = (await page.locator(header).boundingBox())!.height;
    await scrollTo(page, 1000);

    // Wait for each step. Two quick scrolls can come as one scroll event.
    await headerBottom(page).toBe(0);

    await scrollTo(page, 900);

    await headerBottom(page).toBe(Math.round(height));

    await page.getByRole('button', { name: 'Open dialog' }).tap();

    await expect(page.getByRole('dialog', { name: 'Details' })).toBeVisible();
    await expect(page.locator('body')).toHaveCSS('position', 'fixed');

    await page.keyboard.press('Escape');

    await expect(page.getByRole('dialog', { name: 'Details' })).toBeHidden();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(900);

    await headerBottom(page).toBe(Math.round(height));
  });

  test('the header comes back when a Modal makes the page fit the screen', async ({
    page,
  }) => {
    await load(page);
    const height = (await page.locator(header).boundingBox())!.height;
    await scrollTo(page, 1000);

    await headerBottom(page).toBe(0);

    await page.getByRole('button', { name: 'Open dialog' }).tap();
    await page.getByRole('button', { name: 'Remove the list' }).tap();
    await page.keyboard.press('Escape');

    await expect(page.getByRole('dialog', { name: 'Details' })).toBeHidden();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

    await headerBottom(page).toBe(Math.round(height));

    await page.getByRole('button', { name: 'Menu' }).first().tap();

    await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
  });
});

test('the header stays on larger screens', async ({ page }) => {
  await page.setViewportSize({ width: 1300, height: 800 });
  await load(page);

  await scrollTo(page, 1000);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(resolve)),
  );

  await expect(page.locator(header)).not.toHaveAttribute('data-scrolled-away');

  await headerBottom(page).toBeGreaterThan(0);
});
