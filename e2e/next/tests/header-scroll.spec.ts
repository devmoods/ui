import { expect, type Page, test } from '@playwright/test';

import { waitForHydration } from './helpers';

// On a phone the header of the sidebar layout slides away while the page
// scrolls down, and comes back when it scrolls up. It stays while it has
// keyboard focus or an open popup. On larger screens it stays.

const header = '.test-header';

async function load(page: Page) {
  await page.goto('/header-scroll');
  await waitForHydration(page);
}

async function scrollTo(page: Page, top: number) {
  await page.evaluate((y) => window.scrollTo(0, y), top);
}

// The bottom edge of the header: 0 when it is out of view. Polled, as the
// header slides.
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
    await expect(page.locator('[data-header-hidden]')).toHaveCount(1);
    await headerBottom(page).toBeGreaterThan(0);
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
      // TEMP: log for the CI failure in Linux WebKit.
      const w = window as unknown as { __log: string[] };
      w.__log = [];
      const log = (m: string) =>
        w.__log.push(`${Math.round(performance.now())} ${m}`);
      addEventListener('scroll', () =>
        log(
          `scroll ${scrollY} body=${getComputedStyle(document.body).position} h=${document.documentElement.scrollHeight}`,
        ),
      );
      addEventListener('focusin', (e) =>
        log(
          `focus ${(e.target as Element).tagName} ${(e.target as Element).textContent?.slice(0, 20)}`,
        ),
      );
      new MutationObserver((records) =>
        records.forEach((r) =>
          log(
            `attr hidden=${(r.target as Element).hasAttribute('data-header-hidden')} y=${scrollY}`,
          ),
        ),
      ).observe(document, {
        subtree: true,
        attributeFilter: ['data-header-hidden'],
      });
      const scrollTo = window.scrollTo.bind(window);
      window.scrollTo = ((...args: [ScrollToOptions]) => {
        log(`scrollTo ${JSON.stringify(args)}`);
        scrollTo(...args);
      }) as typeof window.scrollTo;
    });
  });

  test('a Modal leaves the header as it was', async ({ page }) => {
    await load(page);
    const height = (await page.locator(header).boundingBox())!.height;
    await scrollTo(page, 1000);
    await scrollTo(page, 900);

    await headerBottom(page).toBe(Math.round(height));

    await page.getByRole('button', { name: 'Open dialog' }).tap();

    await expect(page.getByRole('dialog', { name: 'Details' })).toBeVisible();
    await expect(page.locator('body')).toHaveCSS('position', 'fixed');

    await page.keyboard.press('Escape');

    await expect(page.getByRole('dialog', { name: 'Details' })).toBeHidden();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(900);
    await page.waitForTimeout(1000);
    const log = await page.evaluate(
      () => (window as unknown as { __log: string[] }).__log,
    );
    console.log(`HEADER-LOG\n${log.join('\n')}`);
    await headerBottom(page).toBe(Math.round(height));
  });
});

test('the header stays on larger screens', async ({ page }) => {
  await page.setViewportSize({ width: 1300, height: 800 });
  await load(page);

  await scrollTo(page, 1000);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(resolve)),
  );

  await expect(page.locator('[data-header-hidden]')).toHaveCount(0);
  await headerBottom(page).toBeGreaterThan(0);
});
