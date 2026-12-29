import { expect, type Page, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.use({ viewport: { width: 390, height: 844 } });

async function expectPages(page: Page, ...paths: string[]) {
  await expect
    .poll(async () => JSON.parse((await page.locator('output').textContent())!))
    .toEqual({ path: paths.at(-1) ?? '', entries: paths });
  await expect(page).toHaveURL(`/stack-history${paths.at(-1) ?? ''}`);
}

const open = (page: Page, path: string, options = {}) =>
  page.evaluate(([to, how]) => window.stackHistory!.open(to, how), [
    path,
    options,
  ] as const);

const taps = (page: Page, path: string) =>
  page.getByTestId(`page ${path}`).getByRole('button', { name: 'Taps' });

test('Back, Forward and a reload keep the pages and their state', async ({
  page,
}) => {
  await expectCleanHydration(page, '/stack-history');
  await expectPages(page);

  await open(page, '#item/a');
  await expectPages(page, '#item/a');

  await taps(page, '#item/a').click();
  await open(page, '#item/b');
  await expectPages(page, '#item/a', '#item/b');

  await page.goBack();
  await expectPages(page, '#item/a');

  await expect(taps(page, '#item/a')).toHaveText('Taps 1');

  await page.goForward();
  await expectPages(page, '#item/a', '#item/b');

  await page.reload();
  await expectPages(page, '#item/a', '#item/b');

  await page.getByRole('button', { name: 'Back from #item/b' }).click();
  await expectPages(page, '#item/a');

  await page.getByRole('button', { name: 'Back from #item/a' }).click();
  await expectPages(page);
});

test('a link has the pages above it, and Back goes through them', async ({
  page,
}) => {
  await expectCleanHydration(page, '/stack-history#item/a/b/c');
  await expectPages(page, '#item/a', '#item/a/b', '#item/a/b/c');

  const length = await page.evaluate(() => window.history.length);
  const under = page.getByTestId('page #item/a/b');
  await under.evaluate((el) => (el.dataset.same = 'yes'));

  await page.evaluate(async () => {
    const { back } = window.stackHistory!;
    // Two fast taps.
    await Promise.all([back(), back()]);
  });
  await expectPages(page, '#item/a', '#item/a/b');

  // The page that was under it, and not a new one.
  await expect(under).toHaveAttribute('data-same', 'yes');

  await page.reload();
  await expectPages(page, '#item/a', '#item/a/b');

  await page.evaluate(() => window.stackHistory!.back());
  await page.evaluate(() => window.stackHistory!.back());
  await expectPages(page);

  expect(await page.evaluate(() => window.history.length)).toBe(length);
});

test('replace changes the top page, and reset starts a new trail', async ({
  page,
}) => {
  await expectCleanHydration(page, '/stack-history');
  await open(page, '#item/a');
  await open(page, '#item/b');
  await open(page, '#item/c', { replace: true });
  await expectPages(page, '#item/a', '#item/c');

  await open(page, '#item/d', { reset: true });
  await expectPages(page, '#item/d');

  await page.goBack();
  await expectPages(page, '#item/a', '#item/c');

  await page.evaluate(() => window.stackHistory!.back());
  await expectPages(page, '#item/a');
});

test('a quick Back turned around by Forward slides back in', async ({
  page,
}) => {
  await expectCleanHydration(page, '/stack-history');
  await open(page, '#item/a');
  await taps(page, '#item/a').click();
  const top = page.getByTestId('stack').locator(':scope > :last-child');

  await expect(top).not.toHaveAttribute('data-slide');

  // Slow slides, so the test does not depend on speed.
  await page.addStyleTag({
    content:
      '[data-slide], [data-along] { transition-duration: 60s !important }',
  });
  await page.evaluate(() => window.history.back());

  await expect(top).toHaveAttribute('data-slide', 'pop');

  // Turned around at once, it would only have a moment left.
  await page.getByTestId('stack').evaluate((el) => {
    for (const slide of el.getAnimations({ subtree: true })) {
      slide.currentTime = 10_000;
    }
  });
  await page.evaluate(() => window.history.forward());

  await expect(top).toHaveAttribute('data-slide', 'push');
  await expect(taps(page, '#item/a')).toHaveText('Taps 1');
});

test('the URL stays when the Next.js router renders again', async ({
  page,
}) => {
  // Next.js writes the URL it knows on each update of the router.
  const refresh = async () => {
    const done = page.waitForResponse(
      (response) => response.request().headers().rsc === '1',
    );
    await page.getByText('Refresh', { exact: true }).dispatchEvent('click');
    await (await done).finished();
    await page.waitForTimeout(300);
  };

  await expectCleanHydration(page, '/stack-history#item/a/b');
  await expectPages(page, '#item/a', '#item/a/b');

  await open(page, '#item/c', { replace: true });
  await expectPages(page, '#item/a', '#item/c');

  await refresh();
  await expectPages(page, '#item/a', '#item/c');

  await page.evaluate(() => window.stackHistory!.back());
  await expectPages(page, '#item/a');

  await refresh();
  await expectPages(page, '#item/a');
});

const back = (page: Page) => page.evaluate(() => window.stackHistory!.back());

test('Forward shows the page that Back goes to, when it was replaced', async ({
  page,
}) => {
  await expectCleanHydration(page, '/stack-history');
  await open(page, '#item/a');
  await open(page, '#item/b');
  await back(page);
  await expectPages(page, '#item/a');

  await open(page, '#item/x', { replace: true });
  await expectPages(page, '#item/x');

  await page.reload();
  await expectPages(page, '#item/x');

  await page.goForward();
  await expectPages(page, '#item/x', '#item/b');
  const under = page.getByTestId('page #item/x');
  await under.evaluate((el) => (el.dataset.same = 'yes'));

  await back(page);
  await expectPages(page, '#item/x');

  await expect(under).toHaveAttribute('data-same', 'yes');
});

test('Forward shows the page that Back goes to, after two Backs from a link', async ({
  page,
}) => {
  await expectCleanHydration(page, '/stack-history#item/a/b/c');
  await open(page, '#item/d');
  await expectPages(page, '#item/a', '#item/a/b', '#item/a/b/c', '#item/d');

  await back(page);
  await back(page);
  await expectPages(page, '#item/a', '#item/a/b');

  await page.goForward();
  await expectPages(page, '#item/a', '#item/a/b', '#item/d');

  await back(page);
  await expectPages(page, '#item/a', '#item/a/b');
});

test('Back works at the oldest entry the browser has kept', async ({
  page,
  browserName,
}) => {
  // WebKit throws at 100 new entries in 10 seconds, before it drops any.
  test.skip(browserName !== 'chromium', 'Others keep more entries.');

  await expectCleanHydration(page, '/stack-history');
  const kept = await page.evaluate(() => {
    for (let i = 1; i <= 52; i++) {
      window.stackHistory!.open(`#item/${i}`);
    }
    return window.history.length;
  });

  expect(kept).toBe(50);

  await page.evaluate(() => window.history.go(1 - window.history.length));
  await expectPages(page, '#item/1', '#item/2', '#item/3');

  await back(page);
  await expectPages(page, '#item/1', '#item/2');

  await back(page);
  await back(page);
  await expectPages(page);
});

test('an app on the home screen of an iPhone has all pages in one entry', async ({
  page,
  context,
  baseURL,
}) => {
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { value: true });
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 5 });
  });

  // A new window has no entry before the app. The first page of a test has.
  const opened = page.waitForEvent('popup');
  await page.evaluate(
    (url) => void window.open(url),
    `${baseURL}/stack-history`,
  );
  const app = await opened;

  const swipeBack = app.locator('output');
  const entriesInBrowser = () => app.evaluate(() => window.history.length);

  await expectPages(app);

  await expect(swipeBack).toHaveAttribute('data-swipe-back', 'true');

  await open(app, '#item/a');
  await open(app, '#item/b/c', { reset: true });
  await open(app, '#item/d');
  await expectPages(app, '#item/b', '#item/b/c', '#item/d');

  await app.reload();
  await expectPages(app, '#item/b', '#item/b/c', '#item/d');

  await back(app);
  await expectPages(app, '#item/b', '#item/b/c');

  expect(await entriesInBrowser()).toBe(1);
  await expect(swipeBack).toHaveAttribute('data-swipe-back', 'true');

  // The browser makes an entry for this one, so iOS has its swipe again.
  const openPlainLink = () =>
    app.evaluate(() => {
      window.location.hash = '#item/link';
    });
  await openPlainLink();
  await expectPages(app, '#item/link');

  await expect(swipeBack).toHaveAttribute('data-swipe-back', 'false');

  // Not `goBack`: Firefox skips the entries that no click made.
  await app.evaluate(() => window.history.back());
  await expectPages(app, '#item/b', '#item/b/c');

  await expect(swipeBack).toHaveAttribute('data-swipe-back', 'true');

  // A page over a plain link gets its own entry, as in a tab. The test does not
  // go back from it: Next.js loads the page again at the entry of the link.
  await openPlainLink();
  await expectPages(app, '#item/link');
  await open(app, '#item/e');
  await expectPages(app, '#item/link', '#item/e');

  expect(await entriesInBrowser()).toBe(3);
});
